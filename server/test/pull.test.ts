import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pull, useRemote } from '../github/projects';

// Com git de verdade: um "GitHub" (repositório bare), o meu clone e o de outra pessoa.
let root: string, mine: string, other: string;
const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const save = (dir: string, file: string, text: string) => writeFileSync(join(dir, file), text);
const read = (file: string) => readFileSync(join(mine, file), 'utf8');
const commit = (dir: string, file: string, text: string) => {
  save(dir, file, text);
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', `${file} ${text}`);
};
const publish = (file: string, text: string) => {
  commit(other, file, text);
  git(other, 'push', '-q', 'origin', 'main');
};
const clone = (name: string) => {
  git(root, 'clone', '-q', 'origin.git', name);
  const dir = join(root, name);
  git(dir, 'config', 'user.name', 't');
  git(dir, 'config', 'user.email', 't@example.com');
  git(dir, 'config', 'commit.gpgsign', 'false');
  return dir;
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'devland-pull-'));
  git(root, 'init', '-q', '--bare', '-b', 'main', 'origin.git');
  other = clone('other');
  git(other, 'checkout', '-qb', 'main');
  publish('a.txt', 'um');
  mine = clone('mine');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('puxar', () => {
  it('avança e junta commits e alterações daqui', async () => {
    publish('a.txt', 'dois');
    commit(mine, 'meu.txt', 'x');
    save(mine, 'meu.txt', 'sem commit');
    expect(await pull(mine)).toBeNull();
    expect([read('a.txt'), read('meu.txt')]).toEqual(['dois', 'sem commit']);
  });
  it('sai de uma branch já mesclada para a main', async () => {
    git(mine, 'checkout', '-qb', 'velha');
    publish('a.txt', 'dois');
    expect(await pull(mine)).toBeNull();
    expect(git(mine, 'rev-parse', '--abbrev-ref', 'HEAD')).toBe('main');
    expect(read('a.txt')).toBe('dois');
  });
  it('o automático não troca de branch nem mexe em pasta ocupada', async () => {
    git(mine, 'checkout', '-qb', 'nova');
    publish('a.txt', 'dois');
    expect(await pull(mine, undefined, { auto: { isBusy: () => false } })).toBe('stay');
    expect(git(mine, 'rev-parse', '--abbrev-ref', 'HEAD')).toBe('nova');
    git(mine, 'checkout', '-q', 'main');
    expect(await pull(mine, undefined, { auto: { isBusy: () => true } })).toBe('busy');
    expect(read('a.txt')).toBe('um');
  });
  it('dois pedidos juntos não perdem o que está sem commit', async () => {
    commit(mine, 'meu.txt', 'x');
    publish('a.txt', 'dois');
    save(mine, 'meu.txt', 'sem commit');
    expect(await Promise.all([pull(mine), pull(mine)])).toEqual([null, null]);
    expect([read('a.txt'), read('meu.txt'), git(mine, 'stash', 'list')]).toEqual(['dois', 'sem commit', '']);
  });
  it('em conflito não muda nada, e usar a versão do GitHub guarda o que havia', async () => {
    publish('a.txt', 'dois');
    commit(mine, 'meu.txt', 'x');
    save(mine, 'a.txt', 'minha');
    const head = git(mine, 'rev-parse', 'HEAD');
    expect(await pull(mine)).toBe('conflict');
    expect([git(mine, 'rev-parse', 'HEAD'), read('a.txt'), git(mine, 'stash', 'list')]).toEqual([head, 'minha', '']);
    expect(await useRemote(mine)).toBeNull();
    expect(read('a.txt')).toBe('dois');
    expect(git(mine, 'stash', 'list')).toContain('devland-backup-');
    expect(git(mine, 'branch', '--list', 'devland-backup-*')).not.toBe('');
  });
});
