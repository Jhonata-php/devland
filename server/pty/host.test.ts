import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { PtyInfo } from '../../shared/types';
import { HOST_PROTOCOL, onLines, startPtyHost, type PtyHost } from './host';
import { connectPtyHost, type HostClient } from './host-client';
import { PtyManager, rawScreen, type PtyProcess, type SpawnPty } from './manager';

/** Processo de mentira: ecoa o que recebe e sai quando é morto. */
function fakeSpawn() {
  const procs: { killed: boolean; emit: (data: string) => void }[] = [];
  const spawn: SpawnPty = (file) => {
    if (file === 'nao-existe') throw new Error('ENOENT');
    let data: (d: string) => void = () => {};
    let exit: (e: { exitCode: number }) => void = () => {};
    const state = { killed: false, emit: (d: string) => data(d) };
    procs.push(state);
    const proc: PtyProcess = {
      pid: 1000 + procs.length,
      onData: (cb) => (data = cb),
      onExit: (cb) => (exit = cb),
      write: (d) => data(`eco:${d}`),
      resize: () => {},
      kill: () => {
        state.killed = true;
        exit({ exitCode: 0 });
      },
    };
    return proc;
  };
  return { spawn, procs };
}

const until = async (ok: () => boolean) => {
  for (let i = 0; i < 200 && !ok(); i++) await new Promise((r) => setTimeout(r, 10));
  expect(ok()).toBe(true);
};

describe.skipIf(process.platform === 'win32')('hospedeiro dos terminais', () => {
  let dir: string | undefined;
  let host: PtyHost | undefined;
  const clients: HostClient[] = [];

  const start = async () => {
    dir = mkdtempSync(join(tmpdir(), 'dl-'));
    const fake = fakeSpawn();
    const path = join(dir, 'p.sock');
    host = await startPtyHost({ path, spawn: fake.spawn, createScreen: () => rawScreen(), onExit: () => {} });
    const connect = async () => {
      const c = await connectPtyHost({ path, start: () => {} });
      clients.push(c);
      return c;
    };
    return { ...fake, connect };
  };
  const opts = { cwd: '/', cols: 80, rows: 24, env: {} };

  afterEach(() => {
    for (const c of clients.splice(0)) c.close();
    host?.close();
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it('o terminal segue vivo quando o servidor sai e volta com a tela e os dados', async () => {
    const t = await start();
    const first = await t.connect();
    const proc = first.spawn('claude', [], opts);
    let seen = '';
    proc.onData((d) => (seen += d));
    await proc.ready;
    expect(proc.pid).toBe(1001);
    const meta = { id: 'p1-x' } as PtyInfo;
    proc.meta!(meta);
    proc.write('oi');
    await until(() => seen.includes('eco:oi'));
    first.close();

    // Trabalhando sem servidor nenhum ligado.
    t.procs[0].emit(' sozinho');
    const second = await t.connect();
    expect(t.procs[0].killed).toBe(false);
    expect(second.restored).toHaveLength(1);
    const [term] = second.restored;
    expect(term.meta).toEqual({ id: 'p1-x' });
    expect(term.proc.pid).toBe(1001);
    expect(term.screen).toBe('eco:oi sozinho');
    let after = '';
    term.proc.onData((d) => (after += d));
    term.proc.write('de novo');
    await until(() => after === 'eco:de novo');
  });

  it('o PtyManager seguinte recebe o terminal de volta e não retoma a conversa de novo', async () => {
    const t = await start();
    const manager = (client: HostClient) =>
      new PtyManager({
        spawn: client.spawn,
        claudeBin: process.execPath,
        accounts: () => [{ id: 'c', dir: dir!, isDefault: false }],
        agent: () => undefined,
        onChange: () => {},
      });
    const first = await t.connect();
    const before = manager(first);
    const info = await before.settled(before.resume({ cwd: dir!, account: 'c', sessionId: 'sessao-123' }).id);
    expect(info.agentId).toBe('c:1001');
    before.stopAll();
    first.close();

    const second = await t.connect();
    const after = manager(second);
    expect(after.restore(second.restored)).toBe(1);
    expect(t.procs[0].killed).toBe(false);
    expect(after.list()).toEqual([info]);
    expect(after.holds('c', 'sessao-123')).toBe(true);
    expect(after.holds('c', 'outra-sessao')).toBe(false);
  });

  /** Hospedeiro de mentira: responde cada mensagem com o que o teste mandar. */
  const rawHost = async (reply: (msg: { t: string; key?: string }, say: (...m: object[]) => void, drop: () => void) => void) => {
    dir = mkdtempSync(join(tmpdir(), 'dl-'));
    const path = join(dir, 'p.sock');
    const server = createServer((s) => onLines(s, (m) => reply(m as { t: string }, (...out) => s.write(out.map((o) => `${JSON.stringify(o)}\n`).join('')), () => s.destroy())));
    await new Promise<void>((ok) => server.listen(path, ok));
    server.unref();
    return path;
  };
  const welcome = { t: 'welcome', v: HOST_PROTOCOL, terms: [{ key: 'k', pid: 7, cols: 80, rows: 24, screen: '' }] };

  it('saída e fim que chegam junto do welcome não se perdem', async () => {
    const path = await rawHost((m, say) => {
      if (m.t === 'hello') say(welcome, { t: 'data', key: 'k', data: 'na fila' }, { t: 'exit', key: 'k', code: 3 });
    });
    const c = await connectPtyHost({ path, start: () => {} });
    clients.push(c);
    let data = '';
    let code: number | undefined;
    c.restored[0].proc.onData((d) => (data += d));
    c.restored[0].proc.onExit((e) => (code = e.exitCode));
    expect(data).toBe('na fila');
    expect(code).toBe(3);
  });

  it('hospedeiro que cai antes de abrir o terminal rejeita quem espera', async () => {
    const path = await rawHost((m, say, drop) => {
      if (m.t === 'hello') say({ ...welcome, terms: [] });
      if (m.t === 'spawn') drop();
    });
    const c = await connectPtyHost({ path, start: () => {} });
    clients.push(c);
    await expect(c.spawn('claude', [], opts).ready).rejects.toThrow();
  });

  it('hospedeiro mudo não trava a subida do servidor', async () => {
    const path = await rawHost(() => {});
    await expect(connectPtyHost({ path, start: () => {}, welcomeMs: 50 })).rejects.toThrow();
  });

  it('falha ao abrir chega como erro e fim do terminal', async () => {
    const t = await start();
    const c = await t.connect();
    const proc = c.spawn('nao-existe', [], opts);
    let code: number | undefined;
    proc.onExit((e) => (code = e.exitCode));
    await expect(proc.ready).rejects.toThrow('ENOENT');
    await until(() => code === 1);
  });
});
