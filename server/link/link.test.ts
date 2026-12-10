import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { AgentInfo, OfficeSnapshot } from '../../shared/types';
import { LinkToken } from './receiver';
import { LinkDiff, LinkUplink, slug } from './uplink';

const act = (id: string, kind: string, text: string, detail?: string) => ({ id, kind, icon: '', text, at: 1, ...(detail ? { detail } : {}) }) as AgentInfo['recent'][number];

function agent(p: Partial<AgentInfo>): AgentInfo {
  return { id: 'a', kind: 'main', roomId: '/u/orion', name: 'Marina', look: 'f', role: '', sessionId: 's1', account: '.claude-conta2', status: 'working', recent: [], tasks: [], startedAt: 0, lastEventAt: 0, statusSince: 0, stats: { toolCalls: 0, tokensIn: 0, tokensOut: 0, subagents: 0 }, seed: 1, ...p } as AgentInfo;
}

function snap(agents: AgentInfo[]): OfficeSnapshot {
  return { rev: 1, serverTime: 0, rooms: [{ id: '/u/orion', name: 'orion', path: '/u/orion', slot: 0 }], agents, accounts: [{ id: '.claude-conta2', short: 'D', name: 'Conta D' }], meta: {} } as unknown as OfficeSnapshot;
}

describe('LinkDiff', () => {
  it('manda start, prompt e atividades novas, depois só o que mudou', () => {
    const d = new LinkDiff('Mac');
    const first = d.events(snap([agent({ recent: [act('1', 'prompt', 'Pediu', 'teste o login'), act('2', 'edit', 'Editando a.ts')] })]), 0);
    expect(first.map((e) => e.event)).toEqual(['start', 'prompt', 'activity']);
    expect(first[0]).toMatchObject({ tool: 'pc-mac-claude-conta2', toolLabel: 'Mac · Conta D', session: 's1', cwd: '/u/orion' });
    expect(first[1].text).toBe('teste o login');
    const second = d.events(snap([agent({ status: 'waiting', waitingFor: 'aprovar', recent: [act('1', 'prompt', 'x'), act('2', 'edit', 'y'), act('3', 'run', 'npm test')] })]), 1000);
    expect(second.map((e) => e.event)).toEqual(['activity', 'waiting']);
    expect(d.events(snap([agent({ status: 'idle', recent: [] })]), 2000).map((e) => e.event)).toEqual(['idle']);
    expect(d.events(snap([]), 3000).map((e) => e.event)).toEqual(['end']);
  });

  it('ignora subagentes, externos e encerrados; manda sinal de vida', () => {
    const d = new LinkDiff('Mac');
    expect(d.events(snap([agent({ kind: 'sub' }), agent({ provider: 'external', sessionId: 'x' }), agent({ status: 'offline', sessionId: 'y' })]), 0)).toEqual([]);
    d.events(snap([agent({ status: 'idle' })]), 0);
    expect(d.events(snap([agent({ status: 'idle' })]), 10_000)).toEqual([]);
    expect(d.events(snap([agent({ status: 'idle' })]), 200_000).map((e) => e.event)).toEqual(['start']);
  });

  it('slug sem acentos', () => expect(slug('Mac do João!')).toBe('mac-do-joao'));
});

describe('LinkUplink', () => {
  it('reenvia o lote que falhou', async () => {
    let fail = true;
    const sent: unknown[] = [];
    let now = 0;
    const up = new LinkUplink({
      url: 'https://nuvem.test/x',
      token: 't',
      machine: 'Mac',
      snapshot: () => snap([agent({})]),
      now: () => now,
      fetch: (async (_u: string, init: RequestInit) => {
        if (fail) return new Response('{}', { status: 500 });
        sent.push(JSON.parse(String(init.body)));
        return new Response('{}', { status: 200 });
      }) as unknown as typeof fetch,
    });
    await up.tick();
    expect(sent).toEqual([]);
    fail = false;
    now = 60_000;
    await up.tick();
    expect((sent[0] as { events: { event: string }[] }).events.map((e) => e.event)).toEqual(['start']);
  });
});

describe('LinkToken', () => {
  it('sorteia, guarda e troca', () => {
    const dir = mkdtempSync(join(tmpdir(), 'link-'));
    const t = new LinkToken(dir);
    expect(t.get()).toMatch(/^dl_/);
    expect(new LinkToken(dir).get()).toBe(t.get());
    const old = t.get();
    const next = t.rotate();
    expect(next).not.toBe(old);
    expect(readFileSync(join(dir, 'link-token'), 'utf8').trim()).toBe(next);
    expect(new LinkToken(dir, 'env-key').get()).toBe('env-key');
    expect(() => new LinkToken(dir, 'env-key').rotate()).toThrow();
  });
});

describe('createLinkReceiver', () => {
  it('exige a chave e aplica só ferramentas pc-', async () => {
    const { createServer } = await import('node:http');
    const { createLinkReceiver } = await import('./receiver');
    const got: string[] = [];
    const handle = createLinkReceiver({ token: () => 'segredo', live: { applyEvent: (ev) => (got.push(`${ev.tool}:${ev.event}`), { ok: true }) } });
    const srv = createServer((req, res) => {
      if (!handle(req, res, new URL(req.url ?? '/', 'http://x'))) res.end('nope');
    });
    await new Promise<void>((ok) => srv.listen(0, '127.0.0.1', ok));
    const port = (srv.address() as { port: number }).port;
    const post = (key: string, events: unknown[]) =>
      fetch(`http://127.0.0.1:${port}/api/link/events`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify({ events }) });
    expect((await post('errada', [])).status).toBe(401);
    const r = await post('segredo', [
      { tool: 'pc-mac-claude', session: 's', event: 'start', cwd: '/u/x' },
      { tool: 'grok', session: 's', event: 'start', cwd: '/u/x' },
    ]);
    const body = (await r.json()) as { applied: number; errors: unknown[] };
    srv.close();
    expect(r.status).toBe(200);
    expect(body.applied).toBe(1);
    expect(body.errors).toHaveLength(1);
    expect(got).toEqual(['pc-mac-claude:start']);
  });
});
