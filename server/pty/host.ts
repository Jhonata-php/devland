// Hospedeiro dos terminais: um processo à parte que é o dono dos pseudo-terminais (node-pty), para os agentes
// continuarem trabalhando quando o DevLand reinicia (atualização, queda, reinício do serviço). O servidor fala com
// ele por um socket local (uma mensagem JSON por linha); ao voltar, recebe de cada terminal os dados dele e a tela
// atual. Este processo fica pequeno de propósito: ele segue rodando o código antigo depois de uma atualização.
import { chmodSync, rmSync } from 'node:fs';
import { createServer, connect, type Server, type Socket } from 'node:net';
import { errMsg, log } from '../log';
import type { PtyProcess, PtyScreen, ScreenFactory, SpawnPty } from './manager';

/** Muda só quando as mensagens deixam de ser compatíveis. */
export const HOST_PROTOCOL = 1;
/** Sem terminal vivo e sem servidor ligado por este tempo, o hospedeiro sai. */
const IDLE_EXIT_MS = 10 * 60_000;

export type ToHost =
  | { t: 'hello'; v: number }
  | { t: 'spawn'; key: string; file: string; args: string[] | string; cwd: string; cols: number; rows: number; env: NodeJS.ProcessEnv }
  | { t: 'meta'; key: string; meta: unknown }
  | { t: 'input'; key: string; data: string }
  | { t: 'resize'; key: string; cols: number; rows: number }
  | { t: 'kill'; key: string }
  | { t: 'forget'; key: string }
  | { t: 'shutdown' };

export interface HostTerm {
  key: string;
  pid: number;
  cols: number;
  rows: number;
  meta?: unknown;
  screen: string;
  exitCode?: number;
}

export type FromHost =
  | { t: 'welcome'; v: number; terms: HostTerm[] }
  | { t: 'busy' }
  | { t: 'spawned'; key: string; pid: number }
  | { t: 'failed'; key: string; error: string }
  | { t: 'data'; key: string; data: string }
  | { t: 'exit'; key: string; code: number };

/** Lê mensagens JSON separadas por quebra de linha (o JSON nunca tem quebra de linha crua). */
export function onLines(socket: Socket, fn: (msg: unknown) => void): void {
  let buffer = '';
  socket.setEncoding('utf8');
  socket.on('data', (chunk: string) => {
    buffer += chunk;
    let end: number;
    while ((end = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, end);
      buffer = buffer.slice(end + 1);
      try {
        fn(JSON.parse(line));
      } catch (err) {
        log.warn(`pty-host: ${errMsg(err)}`);
      }
    }
  });
}

interface Term {
  proc: PtyProcess;
  screen: PtyScreen;
  cols: number;
  rows: number;
  meta?: unknown;
  exitCode?: number;
}

export interface PtyHost {
  close(): void;
}

export interface PtyHostOptions {
  path: string;
  spawn: SpawnPty;
  createScreen: ScreenFactory;
  /** Chamado quando o hospedeiro não tem mais o que fazer (ocioso, ou pediram para encerrar tudo). */
  onExit: () => void;
  idleMs?: number;
}

export async function startPtyHost(o: PtyHostOptions): Promise<PtyHost> {
  const terms = new Map<string, Term>();
  let client: Socket | undefined;
  /** Mensagens guardadas enquanto as telas ficam prontas para o "welcome". */
  let queue: FromHost[] | undefined;
  let idle: NodeJS.Timeout | undefined;

  const write = (s: Socket, m: FromHost): void => void s.write(`${JSON.stringify(m)}\n`);
  const send = (m: FromHost): void => {
    if (queue) queue.push(m);
    else if (client) write(client, m);
  };

  const checkIdle = (): void => {
    clearTimeout(idle);
    if (client || [...terms.values()].some((t) => t.exitCode === undefined)) return;
    idle = setTimeout(stop, o.idleMs ?? IDLE_EXIT_MS);
  };

  const stop = (): void => {
    clearTimeout(idle);
    for (const t of terms.values()) {
      if (t.exitCode === undefined) t.proc.kill();
      t.screen.dispose();
    }
    terms.clear();
    client?.destroy();
    server.close();
    o.onExit();
  };

  const welcome = (socket: Socket): void => {
    client = socket;
    queue = [];
    clearTimeout(idle);
    const list: HostTerm[] = [];
    let waiting = terms.size;
    const done = (): void => {
      if (client !== socket) return;
      write(socket, { t: 'welcome', v: HOST_PROTOCOL, terms: list });
      for (const m of queue ?? []) write(socket, m);
      queue = undefined;
    };
    if (!waiting) return done();
    for (const [key, t] of terms) {
      // Saída que chegar depois deste write('') não entra nesta foto da tela: vai na fila, logo atrás.
      const exitCode = t.exitCode;
      t.screen.write('', () => {
        list.push({ key, pid: t.proc.pid, cols: t.cols, rows: t.rows, meta: t.meta, screen: t.screen.serialize(), ...(exitCode === undefined ? {} : { exitCode }) });
        if (--waiting === 0) done();
      });
    }
  };

  const spawn = (m: Extract<ToHost, { t: 'spawn' }>): void => {
    try {
      const proc = o.spawn(m.file, m.args, { cwd: m.cwd, cols: m.cols, rows: m.rows, env: m.env });
      const term: Term = { proc, screen: o.createScreen(m.cols, m.rows), cols: m.cols, rows: m.rows };
      terms.set(m.key, term);
      send({ t: 'spawned', key: m.key, pid: proc.pid });
      proc.onData((data) => {
        term.screen.write(data);
        send({ t: 'data', key: m.key, data });
      });
      proc.onExit(({ exitCode }) => {
        term.exitCode = exitCode;
        send({ t: 'exit', key: m.key, code: exitCode });
        checkIdle();
      });
    } catch (err) {
      send({ t: 'failed', key: m.key, error: errMsg(err) });
    }
  };

  const handle = (socket: Socket, m: ToHost): void => {
    if (m.t === 'shutdown') return stop();
    if (m.t === 'hello') {
      if (client && client !== socket) return write(socket, { t: 'busy' });
      return welcome(socket);
    }
    if (socket !== client) return;
    if (m.t === 'spawn') return spawn(m);
    const t = terms.get(m.key);
    if (!t) return;
    if (m.t === 'meta') t.meta = m.meta;
    else if (m.t === 'forget') {
      if (t.exitCode === undefined) t.proc.kill();
      t.screen.dispose();
      terms.delete(m.key);
    } else if (t.exitCode === undefined) {
      if (m.t === 'input') t.proc.write(m.data);
      else if (m.t === 'kill') t.proc.kill();
      else if (m.t === 'resize') {
        t.cols = m.cols;
        t.rows = m.rows;
        t.proc.resize(m.cols, m.rows);
        t.screen.resize(m.cols, m.rows);
      }
    }
  };

  const server: Server = createServer((socket) => {
    onLines(socket, (m) => {
      try {
        handle(socket, m as ToHost);
      } catch (err) {
        log.warn(`pty-host: ${errMsg(err)}`);
      }
    });
    socket.on('error', () => socket.destroy());
    socket.on('close', () => {
      if (client !== socket) return;
      client = undefined;
      queue = undefined;
      checkIdle();
    });
  });

  await listen(server, o.path);
  checkIdle();
  return { close: stop };
}

/** Abre o socket só para o dono. Um arquivo que sobrou de um hospedeiro morto é apagado; um vivo fica com o lugar. */
async function listen(server: Server, path: string): Promise<void> {
  const tryListen = (): Promise<void> =>
    new Promise((ok, fail) => {
      server.once('error', fail);
      const umask = process.umask(0o177);
      server.listen(path, () => {
        server.off('error', fail);
        ok();
      });
      process.umask(umask);
    });
  try {
    await tryListen();
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw err;
    const alive = await new Promise<boolean>((ok) => {
      const probe = connect(path, () => {
        probe.destroy();
        ok(true);
      });
      probe.on('error', () => ok(false));
    });
    if (alive) throw err;
    rmSync(path, { force: true });
    await tryListen();
  }
  chmodSync(path, 0o600);
}
