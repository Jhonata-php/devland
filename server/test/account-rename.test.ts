import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { AccountsService } from '../accounts/service';
import { pull } from '../github/projects';

const home = mkdtempSync(join(tmpdir(), 'devland-rename-'));
afterEach(() => rmSync(home, { recursive: true, force: true }));

describe('renomear conta', () => {
  it('o nome escolhido vale, sobrevive ao reinício e vazio volta ao detectado', () => {
    const dir = join(home, '.claude');
    mkdirSync(join(dir, 'projects'), { recursive: true });
    const make = () => new AccountsService({ dirs: [dir], home, env: {}, stateFile: join(home, 'account-states.json'), onChange: () => {} });
    const detected = make().list(new Map())[0]!.name;
    make().rename(dir, '  Trabalho  ');
    expect(make().list(new Map())[0]).toMatchObject({ name: 'Trabalho', named: true });
    make().rename(dir, '');
    expect(make().list(new Map())[0]!.name).toBe(detected);
  });
});

describe('motivo do pull que falhou', () => {
  const git = (answers: Record<string, string | null>) => (_: string, args: string[]) => Promise.resolve(answers[args.join(' ')] ?? null);
  it('separa sem upstream, sem acesso, divergência e alterações locais', async () => {
    const up = { 'rev-parse --abbrev-ref @{upstream}': 'origin/main' };
    const ok = { ...up, 'fetch --quiet --no-tags': '' };
    expect(await pull('.', git({ 'pull --ff-only': '' }))).toBeNull();
    expect(await pull('.', git({}))).toBe('upstream');
    expect(await pull('.', git(up))).toBe('fetch');
    expect(await pull('.', git({ ...ok, 'rev-list --count @{upstream}..HEAD': '1', 'rev-list --count HEAD..@{upstream}': '2' }))).toBe('diverged');
    expect(await pull('.', git({ ...ok, 'status --porcelain': ' M a.txt' }))).toBe('dirty');
  });
});
