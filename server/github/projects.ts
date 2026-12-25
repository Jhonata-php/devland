// Página GitHub do modo Painel: os projetos git desta máquina (salas do escritório e, no Cloud, as pastas de /workspace),
// com branch, alterações pendentes, commits por dia e o link do repositório; e a conta do GitHub conectada (gh). Os
// comandos rodam como o usuário dos agentes (no Cloud, o dono das pastas), com prazo curto.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { runAsOptions } from '../spawn/runas';

export const ACTIVITY_DAYS = 14;

export interface ProjectInfo {
  name: string;
  path: string;
  branch: string;
  /** Arquivos mudados e ainda sem commit. */
  dirty: number;
  /** Commits ainda não enviados (à frente do upstream); null = sem upstream. */
  ahead: number | null;
  /** Commits no GitHub que ainda não foram puxados (conforme o último git fetch); null = sem upstream. */
  behind: number | null;
  lastCommitAt: number;
  lastCommit: string;
  /** Endereço do repositório no GitHub (https), quando o origin é do GitHub. */
  url?: string;
  /** Commits por dia nos últimos ACTIVITY_DAYS dias (do mais antigo para hoje). */
  commits: number[];
}

type Run = (file: string, args: string[], cwd: string) => Promise<string | null>;

const defaultRun: Run = (file, args, cwd) =>
  new Promise((ok) => {
    execFile(file, args, { cwd, timeout: 8000, encoding: 'utf8', maxBuffer: 2 * 1024 * 1024, ...runAsOptions(process.env) }, (err, stdout) => ok(err ? null : stdout));
  });

/** https://github.com/dono/repo a partir do origin (https ou ssh); outros servidores git ficam sem link. */
export function githubUrl(remote: string): string | undefined {
  const m = /github\.com[:/]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(remote.trim());
  return m ? `https://github.com/${m[1]}/${m[2]}` : undefined;
}

/** Índice do dia (0 = mais antigo, ACTIVITY_DAYS-1 = hoje) de cada commit, no fuso local do servidor. */
export function commitsPerDay(timestamps: readonly number[], now: number, days = ACTIVITY_DAYS): number[] {
  const out = new Array<number>(days).fill(0);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  for (const t of timestamps) {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    const back = Math.round((today.getTime() - d.getTime()) / 86_400_000);
    if (back >= 0 && back < days) out[days - 1 - back]! += 1;
  }
  return out;
}

export async function projectInfo(dir: string, now = Date.now(), run: Run = defaultRun): Promise<ProjectInfo | null> {
  if (!existsSync(join(dir, '.git'))) return null;
  const [branch, status, last, log, remote, ahead, behind] = await Promise.all([
    run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], dir),
    run('git', ['status', '--porcelain'], dir),
    run('git', ['log', '-1', '--format=%ct%x09%s'], dir),
    run('git', ['log', '--all', `--since=${ACTIVITY_DAYS} days ago`, '--format=%ct'], dir),
    run('git', ['remote', 'get-url', 'origin'], dir),
    run('git', ['rev-list', '--count', '@{upstream}..HEAD'], dir),
    run('git', ['rev-list', '--count', 'HEAD..@{upstream}'], dir),
  ]);
  if (branch === null) return null;
  const [at, ...subject] = (last ?? '').trim().split('\t');
  return {
    name: dir.split('/').filter(Boolean).pop() ?? dir,
    path: dir,
    branch: branch.trim(),
    dirty: (status ?? '').split('\n').filter((l) => l.trim()).length,
    ahead: ahead === null ? null : Number(ahead.trim()) || 0,
    behind: behind === null ? null : Number(behind.trim()) || 0,
    lastCommitAt: Number(at) * 1000 || 0,
    lastCommit: subject.join('\t').slice(0, 140),
    url: remote ? githubUrl(remote) : undefined,
    commits: commitsPerDay((log ?? '').split('\n').filter(Boolean).map((s) => Number(s) * 1000), now),
  };
}

/** Os projetos (no máximo 30), do mais recente para o mais antigo. */
export async function listProjects(dirs: readonly string[], now = Date.now(), run: Run = defaultRun): Promise<ProjectInfo[]> {
  const unique = [...new Set(dirs.map((d) => d.replace(/\/+$/, '')))].slice(0, 30);
  const all = await Promise.all(unique.map((d) => projectInfo(d, now, run).catch(() => null)));
  return all.filter((p): p is ProjectInfo => !!p).sort((a, b) => b.lastCommitAt - a.lastCommitAt);
}

/** Conta do GitHub conectada pelo gh (login e foto), ou null. */
export async function githubUser(ghBin: string | undefined, run: Run = defaultRun): Promise<{ login: string; name: string; avatar: string } | null> {
  if (!ghBin) return null;
  const out = await run(ghBin, ['api', 'user', '--jq', '[.login, (.name // ""), .avatar_url] | @tsv'], process.env.HOME ?? '/');
  const [login, name, avatar] = (out ?? '').trim().split('\t');
  return login ? { login, name: name || login, avatar: avatar ?? '' } : null;
}

const fetchedAt = new Map<string, number>();
const FETCH_EVERY_MS = 5 * 60_000;

/** git fetch em segundo plano (no máximo a cada 5 min por pasta): sem isso não se sabe o que há para baixar. */
export function refreshRemotes(dirs: readonly string[], now = Date.now(), run: Run = slowRun): void {
  for (const dir of dirs.slice(0, 30)) {
    if (now - (fetchedAt.get(dir) ?? 0) < FETCH_EVERY_MS || !existsSync(join(dir, '.git'))) continue;
    fetchedAt.set(dir, now);
    void locked(dir, () => run('git', ['fetch', '--quiet', '--no-tags'], dir));
  }
}

export type PullFail = 'fetch' | 'noremote' | 'branch' | 'conflict' | 'other' | 'stay' | 'busy';

// Uma operação de git por vez em cada pasta: dois pulls juntos (o automático e o botão) apagavam o que estava sem commit.
const queues = new Map<string, Promise<unknown>>();
function locked<T>(dir: string, task: () => Promise<T>): Promise<T> {
  const next = (queues.get(dir) ?? Promise.resolve()).then(task, task);
  const tail = next.catch(() => {});
  queues.set(dir, tail);
  void tail.then(() => {
    if (queues.get(dir) === tail) queues.delete(dir);
  });
  return next;
}

/** Resolve quando não houver git mexendo em nenhuma pasta (o encerramento espera por isto). */
export async function gitIdle(): Promise<void> {
  while (queues.size) await Promise.all(queues.values());
}

type Git = (...args: string[]) => Promise<string | null>;

/** Atualiza as referências do GitHub e diz a branch principal de lá. */
async function fetchBase(git: Git): Promise<{ base: string } | { why: PullFail }> {
  if ((await git('fetch', '--prune', 'origin')) === null) return { why: 'fetch' };
  const head = (await git('symbolic-ref', '--short', 'refs/remotes/origin/HEAD'))?.trim().replace(/^origin\//, '');
  for (const base of head ? [head] : ['main', 'master']) {
    if ((await git('rev-parse', '--verify', '--quiet', `origin/${base}`)) !== null) return { base };
  }
  return { why: 'noremote' };
}

/**
 * Traz a última versão da branch principal do GitHub para a pasta, sem perder nada: avança; se há commits só daqui,
 * eles vão para cima da versão nova; o que está sem commit é guardado e devolvido. Em conflito, volta como estava.
 * Numa outra branch, só troca para a principal se não houver nada só nela. Devolve o motivo (null = atualizou).
 * Com `auto` (o puxar automático), nunca troca de branch e desiste se um agente começou a trabalhar na pasta.
 */
export function pull(dir: string, run: Run = slowRun, opts: PullOptions = {}): Promise<PullFail | null> {
  return locked(dir, () => pullNow(dir, run, opts));
}

export interface PullOptions {
  auto?: { isBusy(): boolean };
}

async function pullNow(dir: string, run: Run, { auto }: PullOptions): Promise<PullFail | null> {
  const git: Git = (...args) => run('git', args, dir);
  const found = await fetchBase(git);
  if ('why' in found) return found.why;
  const { base } = found;
  const target = `origin/${base}`;
  // O fetch pode demorar: confere de novo antes de mexer nos arquivos.
  if (auto?.isBusy()) return 'busy';
  const dirty = async () => !!(await git('status', '--porcelain', '--untracked-files=no'))?.trim();
  if ((await git('rev-parse', '--abbrev-ref', 'HEAD'))?.trim() !== base) {
    if (auto) return 'stay';
    if ((await dirty()) || (await git('merge-base', '--is-ancestor', 'HEAD', target)) === null) {
      await git('fetch', 'origin', `${base}:${base}`); // ao menos a main local fica em dia
      return 'branch';
    }
    if ((await git('checkout', base)) === null) return 'other';
  }
  if ((await git('merge', '--ff-only', target)) !== null) return null;
  const before = (await git('rev-parse', 'HEAD'))?.trim();
  if (!before) return 'other';
  // Só se devolve o stash criado aqui: sem nada para guardar, o `stash push` sai com sucesso e o `pop` pegaria um antigo.
  const top = async () => (await git('rev-parse', '--verify', '--quiet', 'refs/stash'))?.trim() ?? '';
  const previous = await top();
  if ((await dirty()) && (await git('stash', 'push', '--quiet')) === null) return 'other';
  const stashed = (await top()) !== previous;
  const rebased = (await git('rebase', '--rebase-merges', target)) !== null;
  if (!rebased) await git('rebase', '--abort');
  if (stashed && (await git('stash', 'pop', '--quiet')) === null) {
    // A alteração sem commit não encaixa na versão nova: volta tudo ao que era (ela continua no stash até aqui).
    await git('reset', '--hard', before);
    await git('stash', 'pop', '--quiet');
    return 'conflict';
  }
  return rebased ? null : 'conflict';
}

/**
 * Deixa a pasta igual à branch principal do GitHub, a pedido da pessoa. O que havia só aqui continua guardado: o que
 * estava sem commit no `git stash` e os commits em branches `devland-backup-…`.
 */
export function useRemote(dir: string, run: Run = slowRun, now = Date.now()): Promise<PullFail | null> {
  return locked(dir, () => useRemoteNow(dir, run, now));
}

async function useRemoteNow(dir: string, run: Run, now: number): Promise<PullFail | null> {
  const git: Git = (...args) => run('git', args, dir);
  const found = await fetchBase(git);
  if ('why' in found) return found.why;
  const { base } = found;
  const target = `origin/${base}`;
  const name = `devland-backup-${new Date(now).toISOString().replace(/\D/g, '').slice(0, 14)}`;
  for (const [ref, backup] of [['HEAD', name], [base, `${name}-${base}`]] as const) {
    const exists = (await git('rev-parse', '--verify', '--quiet', ref)) !== null;
    if (exists && (await git('merge-base', '--is-ancestor', ref, target)) === null && (await git('branch', backup, ref)) === null) return 'other';
  }
  if ((await git('status', '--porcelain'))?.trim() && (await git('stash', 'push', '--include-untracked', '--quiet', '-m', name)) === null) return 'other';
  return (await git('checkout', '-B', base, target)) === null ? 'other' : null;
}

export interface ProjectDetail {
  files: { status: string; path: string }[];
  diff: string;
  truncated: boolean;
  prs: { number: number; title: string; branch: string; url: string; draft: boolean; checks: 'ok' | 'fail' | 'pending' | 'none' }[];
}

const DIFF_MAX = 150_000;

/** Estado de CI de um PR a partir do statusCheckRollup do gh. */
export function checksOf(rollup: readonly { conclusion?: string; state?: string; status?: string }[] | undefined): ProjectDetail['prs'][number]['checks'] {
  if (!rollup?.length) return 'none';
  const v = rollup.map((c) => (c.conclusion || c.state || c.status || '').toUpperCase());
  if (v.some((x) => ['FAILURE', 'ERROR', 'CANCELLED', 'TIMED_OUT', 'ACTION_REQUIRED'].includes(x))) return 'fail';
  if (v.some((x) => ['PENDING', 'IN_PROGRESS', 'QUEUED', 'EXPECTED', ''].includes(x))) return 'pending';
  return 'ok';
}

/** O que mudou (arquivos e diff contra o último commit, novos incluídos) e os PRs abertos do repositório. */
export async function projectDetail(dir: string, ghBin: string | undefined, run: Run = defaultRun): Promise<ProjectDetail> {
  const [status, diff, prs] = await Promise.all([
    run('git', ['status', '--porcelain'], dir),
    run('git', ['diff', 'HEAD', '--no-color', '--no-ext-diff'], dir),
    ghBin ? run(ghBin, ['pr', 'list', '--state', 'open', '--limit', '20', '--json', 'number,title,headRefName,url,isDraft,statusCheckRollup'], dir) : Promise.resolve(null),
  ]);
  const files = (status ?? '').split('\n').filter((l) => l.trim()).map((l) => ({ status: l.slice(0, 2).trim() || 'M', path: l.slice(3) }));
  let list: ProjectDetail['prs'] = [];
  try {
    list = (JSON.parse(prs ?? '[]') as { number: number; title: string; headRefName: string; url: string; isDraft: boolean; statusCheckRollup?: { conclusion?: string; state?: string; status?: string }[] }[])
      .map((p) => ({ number: p.number, title: p.title, branch: p.headRefName, url: p.url, draft: p.isDraft, checks: checksOf(p.statusCheckRollup) }));
  } catch {
    // gh sem login ou repositório fora do GitHub: sem PRs
  }
  const text = diff ?? '';
  return { files, diff: text.slice(0, DIFF_MAX), truncated: text.length > DIFF_MAX, prs: list };
}

/** `git push` pode levar mais que os 8 s dos outros comandos. */
const slowRun: Run = (file, args, cwd) =>
  new Promise((ok) => {
    execFile(file, args, { cwd, timeout: 90_000, encoding: 'utf8', maxBuffer: 2 * 1024 * 1024, ...runAsOptions(process.env) }, (err, stdout, stderr) => {
      // O motivo de verdade fica no log do servidor (o fetch em segundo plano e o pull).
      if (err && (args[0] === 'fetch' || args[0] === 'checkout' || args[0] === 'merge')) console.warn(`[devland] git ${args.join(' ')} em ${cwd}: ${String(stderr).trim().slice(-300)}`);
      ok(err ? null : stdout);
    });
  });

/**
 * Envia a branch atual ao GitHub (`git push -u origin HEAD`). Com alterações sem commit e uma mensagem, faz o commit
 * antes (`git add -A`, respeitando o .gitignore). Devolve a branch e quantos arquivos entraram no commit.
 */
export function pushBranch(dir: string, message: string | undefined, run: Run = slowRun): Promise<{ branch: string; committed: number }> {
  return locked(dir, () => pushNow(dir, message, run));
}

async function pushNow(dir: string, message: string | undefined, run: Run): Promise<{ branch: string; committed: number }> {
  const branch = (await run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], dir))?.trim();
  if (!branch || branch === 'HEAD') throw new Error('detached');
  let committed = 0;
  const msg = (message ?? '').trim().slice(0, 300);
  if (msg) {
    const dirty = ((await run('git', ['status', '--porcelain'], dir)) ?? '').split('\n').filter((l) => l.trim()).length;
    if (dirty) {
      if ((await run('git', ['add', '-A'], dir)) === null || (await run('git', ['commit', '-m', msg], dir)) === null) throw new Error('commit');
      committed = dirty;
    }
  }
  if ((await run('git', ['push', '-u', 'origin', 'HEAD'], dir)) === null) throw new Error('push');
  return { branch, committed };
}

/** Envia a branch atual e abre o PR com o título e a descrição dos commits. Nunca na branch principal. */
export async function createPr(dir: string, ghBin: string | undefined, run: Run = slowRun): Promise<string> {
  if (!ghBin) throw new Error('gh');
  const branch = (await run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], dir))?.trim();
  if (!branch || branch === 'HEAD' || branch === 'main' || branch === 'master') throw new Error('main');
  if ((await run('git', ['push', '-u', 'origin', 'HEAD'], dir)) === null) throw new Error('push');
  const url = await run(ghBin, ['pr', 'create', '--fill'], dir);
  if (url === null) throw new Error('pr');
  return url.trim().split('\n').pop() ?? '';
}

/** Mescla um PR aberto (merge commit), a pedido de quem clicou em "Mesclar". Não apaga a branch. Em erro, o motivo do gh vai na mensagem. */
export function mergePr(dir: string, ghBin: string | undefined, number: number): Promise<void> {
  if (!ghBin) return Promise.reject(new Error('gh'));
  if (!Number.isInteger(number) || number < 1) return Promise.reject(new Error('number'));
  return new Promise((ok, fail) => {
    execFile(ghBin, ['pr', 'merge', String(number), '--merge'], { cwd: dir, timeout: 90_000, encoding: 'utf8', maxBuffer: 1024 * 1024, ...runAsOptions(process.env) }, (err, _out, stderr) => (err ? fail(new Error(`merge:${String(stderr || err.message).trim().slice(0, 500)}`)) : ok()));
  });
}
