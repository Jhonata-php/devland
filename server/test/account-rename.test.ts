import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { AccountsService } from '../accounts/service';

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

