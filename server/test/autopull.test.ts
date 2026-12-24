import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { AutoPull } from '../github/autopull';

const root = mkdtempSync(join(tmpdir(), 'devland-autopull-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('puxar automático', () => {
  it('respeita o intervalo, pula pasta ocupada e sem GitHub, e lembra a escolha', async () => {
    let now = 10_000_000;
    const pulled: string[] = [];
    const deps = {
      file: join(root, 'autopull.json'),
      dirs: () => [],
      isBusy: (d: string) => d === '/b',
      now: () => now,
      list: async () => [{ name: 'a', path: '/a', url: 'u' }, { name: 'b', path: '/b', url: 'u' }, { name: 'c', path: '/c' }],
      pull: async (d: string) => (pulled.push(d), null),
    };
    const auto = new AutoPull(deps);
    await auto.tick();
    expect(pulled).toEqual([]); // desligado por padrão
    expect(auto.setMinutes(7)).toBe(false);
    auto.setMinutes(30);
    await auto.tick();
    now += 29 * 60_000;
    await auto.tick();
    expect(pulled).toEqual(['/a']);
    expect(new AutoPull(deps).view()).toMatchObject({ minutes: 30, busy: ['b'] });
    now += 60_000;
    await auto.tick();
    expect(pulled).toEqual(['/a', '/a']);
  });
});
