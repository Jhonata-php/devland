// Lado do servidor do hospedeiro dos terminais (host.ts): liga no socket (abrindo o processo se preciso) e entrega ao
// PtyManager "processos" com a mesma cara dos do node-pty, só que vivos noutro processo.
import { spawn as spawnProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { closeSync, mkdirSync, openSync } from 'node:fs';
import { connect, type Socket } from 'node:net';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { errMsg, log } from '../log';
import { tr } from '../../shared/i18n';
import { HOST_PROTOCOL, onLines, type FromHost, type HostTerm, type ToHost } from './host';
import type { PtyProcess, SpawnPty } from './manager';

/** Caminhos de socket maiores que isto não funcionam no macOS (limite de 104 bytes). */
const MAX_SOCKET_PATH = 100;
const CONNECT_TRIES = 50;
const CONNECT_EVERY_MS = 100;
/** Hospedeiro que aceita a ligação e não responde: o servidor não pode ficar sem subir por causa dele. */
const WELCOME_MS = 5_000;

class RemoteProc implements PtyProcess {
  readonly persistent = true;
  pid = 0;
  readonly ready: Promise<void>;
  private settle!: (error?: string) => void;
  private dataCb?: (data: string) => void;
  private exitCb?: (e: { exitCode: number }) => void;
  private early: string[] = [];
  private exitCode?: number;

  constructor(
    readonly key: string,
    private readonly send: (m: ToHost) => void,
  ) {
    this.ready = new Promise((ok, fail) => (this.settle = (error) => (error ? fail(new Error(error)) : ok())));
    // Quem não espera por `ready` não pode virar um erro solto.
    this.ready.catch(() => {});
  }

  onData(cb: (data: string) => void): void {
    this.dataCb = cb;
    for (const d of this.early.splice(0)) cb(d);
  }
  onExit(cb: (e: { exitCode: number }) => void): void {
    this.exitCb = cb;
    if (this.exitCode !== undefined) cb({ exitCode: this.exitCode });
  }
  write(data: string): void {
    this.send({ t: 'input', key: this.key, data });
  }
  resize(cols: number, rows: number): void {
    this.send({ t: 'resize', key: this.key, cols, rows });
  }
  kill(): void {
    this.send({ t: 'kill', key: this.key });
  }
  meta(meta: unknown): void {
    this.send({ t: 'meta', key: this.key, meta });
  }
  forget(): void {
    this.send({ t: 'forget', key: this.key });
  }

  spawned(pid: number): void {
    this.pid = pid;
    this.settle();
  }
  data(data: string): void {
    if (this.dataCb) this.dataCb(data);
    else this.early.push(data);
  }
  exited(code: number): void {
    if (this.exitCode !== undefined) return;
    this.exitCode = code;
    // Caiu antes de dizer o PID: quem espera abrir não pode ficar pendurado (sem efeito se já abriu).
    this.settle(tr('o processo dos terminais caiu antes de abrir o terminal'));
    this.exitCb?.({ exitCode: code });
  }
  failed(error: string): void {
    this.settle(error);
    this.data(`${error}\r\n`);
    this.exited(1);
  }
}

/** Terminal que já existia no hospedeiro quando o servidor ligou. */
export interface RestoredTerm extends Omit<HostTerm, 'key' | 'pid'> {
  proc: PtyProcess;
}

export interface HostClient {
  spawn: SpawnPty;
  restored: RestoredTerm[];
  /** Desliga do hospedeiro sem encerrar os terminais. */
  close(): void;
}

export interface HostClientOptions {
  /** Caminho do socket. */
  path: string;
  /** Abre o processo do hospedeiro (padrão: desligado do servidor, com o log em `<pasta do socket>/pty-host.log`). */
  start?: (path: string) => void;
  welcomeMs?: number;
}

/** Há um hospedeiro no ar neste socket? (Então esta subida não veio de um container novo.) */
export async function ptyHostAlive(path: string): Promise<boolean> {
  try {
    (await open(path)).destroy();
    return true;
  } catch {
    return false;
  }
}

function startHostProcess(path: string): void {
  const here = fileURLToPath(import.meta.url);
  // Desenvolvimento (tsx) roda o .ts; o build junta o servidor em index.js e o hospedeiro em pty-host.js, lado a lado.
  const dev = extname(here) === '.ts';
  const entry = join(dirname(here), dev ? 'host-main.ts' : 'pty-host.js');
  const fd = openSync(join(dirname(path), 'pty-host.log'), 'a', 0o600);
  try {
    const child = spawnProcess(process.execPath, [...(dev ? process.execArgv : []), entry, path], { detached: true, stdio: ['ignore', fd, fd], env: process.env });
    child.on('error', (err) => log.warn(`pty-host: ${errMsg(err)}`));
    child.unref();
  } finally {
    closeSync(fd);
  }
}

const open = (path: string): Promise<Socket> =>
  new Promise((ok, fail) => {
    const socket = connect(path);
    socket.once('error', fail);
    socket.once('connect', () => {
      socket.off('error', fail);
      socket.on('error', () => socket.destroy());
      ok(socket);
    });
  });

const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

export async function connectPtyHost(o: HostClientOptions): Promise<HostClient> {
  if (Buffer.byteLength(o.path) > MAX_SOCKET_PATH) throw new Error(tr('o caminho do socket é longo demais: {0}', [o.path]));
  mkdirSync(dirname(o.path), { recursive: true });
  const procs = new Map<string, RemoteProc>();
  let socket: Socket | undefined;
  let linking: Promise<HostTerm[]> | undefined;
  let closed = false;
  /** Os terminais que já existiam: registrados assim que o "welcome" chega, antes das mensagens logo atrás dele. */
  let restored: RestoredTerm[] | undefined;
  /** Pedidos feitos enquanto religa. */
  let waiting: ToHost[] = [];

  const write = (s: Socket, m: ToHost): void => void s.write(`${JSON.stringify(m)}\n`);
  const send = (m: ToHost): void => {
    if (closed) return;
    if (socket) return write(socket, m);
    // Sem ligação, só um terminal novo abre outro hospedeiro (o resto é sobre terminais que já morreram com ele).
    if (m.t !== 'spawn' && !linking) return;
    waiting.push(m);
    void link().catch((err) => {
      log.warn(`pty-host: ${errMsg(err)}`);
      waiting = [];
      for (const [key, p] of procs) {
        p.failed(tr('não consegui falar com o processo dos terminais'));
        procs.delete(key);
      }
    });
  };

  const receive = (m: FromHost): void => {
    if (m.t === 'welcome' || m.t === 'busy') return;
    const p = procs.get(m.key);
    if (!p) return;
    if (m.t === 'spawned') p.spawned(m.pid);
    else if (m.t === 'failed') p.failed(m.error);
    else if (m.t === 'data') p.data(m.data);
    else p.exited(m.code);
  };

  const register = (terms: HostTerm[]): RestoredTerm[] =>
    terms.map(({ key, pid, ...rest }) => {
      const proc = new RemoteProc(key, send);
      procs.set(key, proc);
      proc.spawned(pid);
      if (rest.exitCode !== undefined) proc.exited(rest.exitCode);
      return { ...rest, proc };
    });

  const attempt = async (): Promise<{ socket: Socket; terms: HostTerm[] }> => {
    let started = false;
    let last: unknown;
    for (let i = 0; i < CONNECT_TRIES; i++) {
      let s: Socket;
      try {
        s = await open(o.path);
      } catch (err) {
        last = err;
        if (!started) (o.start ?? startHostProcess)(o.path);
        started = true;
        await sleep(CONNECT_EVERY_MS);
        continue;
      }
      const first = await new Promise<FromHost | undefined>((ok, fail) => {
        const timer = setTimeout(() => {
          s.destroy();
          fail(new Error(tr('o processo dos terminais não respondeu')));
        }, o.welcomeMs ?? WELCOME_MS);
        const done = (m?: FromHost) => {
          clearTimeout(timer);
          ok(m);
        };
        onLines(s, (raw) => {
          const m = raw as FromHost;
          if (m.t === 'welcome' && m.v === HOST_PROTOCOL) restored ??= register(m.terms);
          if (m.t === 'welcome' || m.t === 'busy') done(m);
          else receive(m);
        });
        s.once('close', () => done(undefined));
        write(s, { t: 'hello', v: HOST_PROTOCOL });
      });
      if (first?.t === 'welcome' && first.v === HOST_PROTOCOL) return { socket: s, terms: first.terms };
      // Versão que não conversa com esta: encerra o antigo (a retomada de conversas traz os agentes de volta).
      if (first?.t === 'welcome') write(s, { t: 'shutdown' });
      s.destroy();
      // "busy": o servidor anterior ainda está saindo; espera um pouco.
      last = new Error(first?.t === 'busy' ? tr('outro DevLand já está usando o processo dos terminais') : tr('o processo dos terminais não respondeu'));
      started = first?.t === 'welcome' ? false : started;
      await sleep(CONNECT_EVERY_MS);
    }
    throw last instanceof Error ? last : new Error(errMsg(last));
  };

  function link(): Promise<HostTerm[]> {
    linking ??= attempt()
      .then(({ socket: s, terms }) => {
        socket = s;
        s.on('close', () => {
          if (socket !== s || closed) return;
          socket = undefined;
          // O hospedeiro caiu: os terminais que ele tinha morreram junto.
          for (const [key, p] of procs) {
            p.exited(1);
            procs.delete(key);
          }
        });
        for (const m of waiting.splice(0)) write(s, m);
        return terms;
      })
      .finally(() => (linking = undefined));
    return linking;
  }

  await link();

  return {
    restored: restored ?? [],
    spawn: (file, args, opts) => {
      const proc = new RemoteProc(randomUUID(), send);
      procs.set(proc.key, proc);
      send({ t: 'spawn', key: proc.key, file, args, ...opts });
      return proc;
    },
    close() {
      closed = true;
      socket?.end();
      socket = undefined;
    },
  };
}
