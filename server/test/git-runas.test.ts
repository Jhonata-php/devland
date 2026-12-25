import { afterEach, describe, expect, it, vi } from 'vitest';

const calls: { uid?: number; gid?: number }[] = [];

vi.mock('node:child_process', () => ({
  execFile: (_file: string, _args: string[], opts: { uid?: number; gid?: number }, cb: (err: Error | null, out: string) => void) => {
    calls.push(opts);
    cb(null, '1\n');
  },
  execFileSync: (_file: string, _args: string[], opts: { uid?: number; gid?: number }) => {
    calls.push(opts);
    return Buffer.from('a.ts\0');
  },
}));

describe('git no Cloud roda como o usuário dos agentes, nunca como o servidor', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    calls.length = 0;
  });

  it('tamanho dos projetos e lista de arquivos do @', async () => {
    vi.stubEnv('DEVLAND_AGENT_UID', '1234');
    vi.stubEnv('DEVLAND_AGENT_GID', '1234');
    const { createProjectSizes } = await import('../projects/sizes');
    const { listProjectFiles } = await import('../deliveries/project-files');
    await createProjectSizes()([process.cwd()]);
    listProjectFiles(process.cwd());
    expect(calls.length).toBeGreaterThanOrEqual(3);
    for (const c of calls) expect(c).toMatchObject({ uid: 1234, gid: 1234 });
  });
});
