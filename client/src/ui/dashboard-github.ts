// Página GitHub do modo Painel e os gráficos da Visão geral: projetos git (branch, alterações, commits a enviar, link do
// repositório), a conta do GitHub conectada, clonar repositórios (Cloud) e as barras de tokens e commits por dia.
// Dados de GET /api/dash/activity (server/http/app.ts), lidos a cada minuto enquanto o painel está aberto.
import { access } from '../net/access';
import { tr } from '../../../shared/i18n';
import { h } from './dom';
import { formatTokens, relativeTime } from './format';

export interface Project { name: string; path: string; branch: string; dirty: number; ahead: number | null; behind: number | null; lastCommitAt: number; lastCommit: string; url?: string; commits: number[] }
export interface Activity { days: { day: string; tokens: number; workMs: number; sessions: number }[]; projects: Project[]; github: { login: string; name: string; avatar: string } | null; ghAvailable: boolean; tokensByProject?: { name: string; tokens: number }[]; autoPull?: { minutes: number; lastRunAt: number; busy: string[]; failed: { name: string; why: string }[] } }
interface Detail { files: { status: string; path: string }[]; diff: string; truncated: boolean; prs: { number: number; title: string; branch: string; url: string; draft: boolean; checks: 'ok' | 'fail' | 'pending' | 'none' }[] }

/** Barras horizontais (uma série): nome, barra e valor em texto ao lado. */
export function hBars(rows: { name: string; value: number }[], color: string, fmt: (n: number) => string): HTMLElement {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return h('div', { class: 'dash-hbars' }, ...rows.map((r) => h('div', { class: 'dash-hbar', title: `${r.name}: ${fmt(r.value)}` },
    h('span', { class: 'dash-hbar__name', text: r.name }),
    h('span', { class: 'dash-hbar__track' }, h('i', { style: `width:${Math.max(2, (r.value / max) * 100)}%;background:${color}` })),
    h('b', { class: 'dash-hbar__val', text: fmt(r.value) }))));
}

/** Diff unificado com as linhas coloridas (adição, remoção, cabeçalho do trecho). */
function diffView(text: string): HTMLElement {
  const pre = h('pre', { class: 'dash-diff' });
  for (const line of text.split('\n').slice(0, 4000)) {
    const cls = line.startsWith('+++') || line.startsWith('---') || line.startsWith('diff ') || line.startsWith('index ') ? 'is-meta' : line.startsWith('+') ? 'is-add' : line.startsWith('-') ? 'is-del' : line.startsWith('@@') ? 'is-hunk' : '';
    pre.append(h('span', { class: cls, text: `${line}\n` }));
  }
  return pre;
}

const SVG = 'http://www.w3.org/2000/svg';
const svg = (tag: string, attrs: Record<string, string | number>) => {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};

/** Rótulo curto do dia (ex.: "09/11"). */
const dayLabel = (key: string) => `${key.slice(8, 10)}/${key.slice(5, 7)}`;

/**
 * Barras verticais de uma série (uma cor, sem legenda: o título do cartão diz o que é). Cada barra tem uma área de toque
 * da altura toda e a dica com o dia e o valor; o maior valor e o de hoje ganham rótulo direto.
 */
export function barChart(values: number[], labels: string[], color: string, fmt: (n: number) => string, unit: string): HTMLElement {
  const W = 560, H = 160, top = 18, bottom = 22, n = values.length;
  const max = Math.max(1, ...values);
  const step = W / n, bw = Math.max(6, Math.min(26, step - 8));
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'dash-chart__svg', role: 'img', 'aria-label': `${unit}: ${values.map((v, i) => `${labels[i]} ${fmt(v)}`).join(', ')}` });
  for (const f of [0.5, 1]) root.append(svg('line', { x1: 0, x2: W, y1: top + (H - top - bottom) * (1 - f), y2: top + (H - top - bottom) * (1 - f), class: 'dash-chart__grid' }));
  root.append(svg('line', { x1: 0, x2: W, y1: H - bottom, y2: H - bottom, class: 'dash-chart__base' }));
  const tip = h('div', { class: 'dash-chart__tip', hidden: true });
  const best = values.indexOf(max);
  values.forEach((v, i) => {
    const x = i * step + (step - bw) / 2;
    const bh = v ? Math.max(3, (H - top - bottom) * (v / max)) : 0;
    const y = H - bottom - bh;
    const g = svg('g', { class: 'dash-chart__col' });
    if (bh) g.append(svg('path', { d: `M${x},${H - bottom} V${y + 4} Q${x},${y} ${x + 4},${y} H${x + bw - 4} Q${x + bw},${y} ${x + bw},${y + 4} V${H - bottom} Z`, fill: color, class: 'dash-chart__bar' }));
    const hit = svg('rect', { x: i * step, y: 0, width: step, height: H, fill: 'transparent' });
    g.append(hit);
    if (i % 2 === (n - 1) % 2) {
      const t = svg('text', { x: x + bw / 2, y: H - 6, class: 'dash-chart__x', 'text-anchor': 'middle' });
      t.textContent = labels[i]!;
      g.append(t);
    }
    if (v && (i === best || i === n - 1)) {
      const t = svg('text', { x: x + bw / 2, y: y - 5, class: 'dash-chart__val', 'text-anchor': 'middle' });
      t.textContent = fmt(v);
      g.append(t);
    }
    g.addEventListener('pointerenter', () => {
      tip.replaceChildren(h('b', { text: fmt(v) }), h('span', { text: ` ${unit} · ${labels[i]}` }));
      tip.hidden = false;
      // A dica desliza junto da posição: na última barra ela saía da tela e a página passava a rolar para o lado.
      const at = ((i + 0.5) / n) * 100;
      tip.style.left = `${at}%`;
      tip.style.transform = `translate(-${at}%, -100%)`;
      g.classList.add('is-hover');
    });
    g.addEventListener('pointerleave', () => {
      tip.hidden = true;
      g.classList.remove('is-hover');
    });
    root.append(g);
  });
  return h('div', { class: 'dash-chart' }, root, tip);
}

export class GithubData {
  data: Activity | null = null;
  err = '';
  private timer: ReturnType<typeof setInterval> | null = null;
  private loading = false;
  msg = '';
  remote: { name: string; private: boolean; cloned: boolean }[] | null = null;
  /** Projeto aberto (alterações e PRs) e o que já foi lido dele. */
  private open: string | null = null;
  private details = new Map<string, Detail | string>();

  constructor(private invalidate: () => void) {}

  key(): string {
    const d = this.data;
    return d ? `${d.projects.map((p) => `${p.path}:${p.dirty}:${p.ahead}:${p.behind}:${p.lastCommitAt}`).join(',')}|${d.days.map((x) => x.tokens).join(',')}|${d.github?.login}|${this.msg}|${d.autoPull?.minutes}|${d.autoPull?.lastRunAt}|${this.failed.map((x) => x.path)}|${this.remote?.length}|${this.open}|${[...this.details.keys()].join(',')}` : `-${this.err}`;
  }

  active(on: boolean): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (!on) return;
    void this.load();
    this.timer = setInterval(() => void this.load(), 60_000);
  }

  async load(): Promise<void> {
    if (this.loading) return;
    this.loading = true;
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const r = await fetch(`/api/dash/activity?tz=${encodeURIComponent(tz)}`, { credentials: 'same-origin', cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      this.data = j;
      this.err = '';
    } catch (e) {
      this.err = (e as Error).message || tr('Não deu certo.');
    }
    this.loading = false;
    this.invalidate();
  }

  private async post(url: string, body: unknown): Promise<unknown> {
    const r = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error((j as { error?: string }).error || tr('Não deu certo.')), { canForce: (j as { canForce?: boolean }).canForce });
    return j;
  }

  private pulling = false;
  /** Repositórios que o último pull não atualizou, com o motivo de cada um. */
  private failed: { name: string; path: string; why: string; canForce?: boolean }[] = [];

  /** git pull --ff-only em todos os projetos do GitHub, um de cada vez; diz quais não deu. */
  private async pullAll(): Promise<void> {
    if (this.pulling) return;
    this.pulling = true;
    const list = (this.data?.projects ?? []).filter((p) => p.url);
    this.failed = [];
    for (const [i, p] of list.entries()) {
      this.msg = tr('Puxando {0} de {1}: {2}…', [i + 1, list.length, p.name]);
      this.invalidate();
      await this.post('/api/dash/pull', { path: p.path }).catch((e: Error & { canForce?: boolean }) => this.failed.push({ name: p.name, path: p.path, why: e.message, canForce: e.canForce }));
    }
    this.pulling = false;
    this.msg = this.failed.length ? '' : tr('✓ Todos os repositórios atualizados.');
    this.invalidate();
    await this.load();
  }

  /** Deixa a pasta igual à principal do GitHub; o que havia só aqui fica guardado (stash e branch de backup). */
  private async force(x: { name: string; path: string }): Promise<void> {
    if (!window.confirm(tr('Deixar {0} igual à branch principal do GitHub? O que você alterou sai da pasta, mas fica guardado: sem commit no git stash e os commits numa branch devland-backup.', [x.name]))) return;
    this.msg = tr('Atualizando {0}…', [x.name]);
    this.invalidate();
    try {
      await this.post('/api/dash/pull', { path: x.path, force: true });
      this.failed = this.failed.filter((f) => f.path !== x.path);
      this.msg = tr('{0} atualizado.', [x.name]);
    } catch (e) {
      this.msg = (e as Error).message;
    }
    await this.load();
  }

  /** "Puxar automático": o intervalo e o resultado da última volta. */
  private autoCard(a: NonNullable<Activity['autoPull']>): HTMLElement {
    const options: [number, string][] = [[0, tr('Desligado')], [15, tr('A cada 15 minutos')], [30, tr('A cada 30 minutos')], [60, tr('A cada hora')], [360, tr('A cada 6 horas')], [1440, tr('Uma vez por dia')]];
    const select = h('select', { attrs: { 'aria-label': tr('Puxar automático') }, on: { change: (e: Event) => {
      const el = e.target as HTMLSelectElement;
      el.blur();
      void this.post('/api/dash/autopull', { minutes: Number(el.value) }).catch((err: Error) => (this.msg = err.message)).finally(() => void this.load());
    } } }, ...options.map(([v, text]) => h('option', { attrs: { value: v, selected: v === a.minutes }, text })));
    const status = !a.minutes ? tr('Traz a última versão da branch principal sozinho. Pasta com agente trabalhando fica para a volta seguinte.')
      : !a.lastRunAt ? tr('A primeira volta começa em instantes.')
      : tr('Última vez {0}.', [relativeTime(a.lastRunAt, Date.now())]);
    return h('section', { class: 'dash-card dash-autopull' },
      h('div', { class: 'dash-autopull__head' }, h('div', {}, h('b', { text: tr('Puxar automático') }), h('small', { class: 'dash-muted', text: status })), select),
      a.busy.length ? h('p', { class: 'dash-muted', text: tr('Com agente trabalhando, ficaram para depois: {0}.', [a.busy.join(', ')]) }) : null,
      a.failed.length ? h('p', { class: 'dash-bad', text: a.failed.map((f) => `${f.name}: ${f.why}`).join(' · ') }) : null);
  }

  /** Os dois gráficos da Visão geral. */
  charts(): HTMLElement | null {
    const d = this.data;
    if (!d) return null;
    const labels = d.days.map((x) => dayLabel(x.day));
    const commits = d.days.map((_, i) => d.projects.reduce((n, p) => n + (p.commits[i] ?? 0), 0));
    const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
    // Gráfico só de zeros ocupa a tela e não diz nada.
    if (!sum(commits) && !sum(d.days.map((x) => x.tokens)) && !d.tokensByProject?.length) return null;
    const card = (title: string, total: string, sub: string, chart: HTMLElement) =>
      h('section', { class: 'dash-card dash-chartcard' }, h('div', { class: 'dash-card__head' }, h('h2', { text: title }), h('small', { class: 'dash-muted', text: sub })), h('b', { class: 'dash-chartcard__total', text: total }), chart);
    return h('div', { class: 'dash-cols dash-cols--even' },
      d.days.length ? card(tr('Uso de tokens'), formatTokens(sum(d.days.map((x) => x.tokens))), tr('últimos {0} dias', [d.days.length]), barChart(d.days.map((x) => x.tokens), labels, 'var(--d-s1)', formatTokens, tr('tokens'))) : null,
      card(tr('Commits'), String(sum(commits)), tr('{0} projetos · últimos {1} dias', [d.projects.length, labels.length]), barChart(commits, labels, 'var(--d-s3)', (n) => String(n), tr('commits'))),
      d.tokensByProject?.length ? h('section', { class: 'dash-card dash-span2' }, h('div', { class: 'dash-card__head' }, h('h2', { text: tr('Tokens por projeto') }), h('small', { class: 'dash-muted', text: tr('onde o plano foi gasto · últimos {0} dias', [labels.length]) })),
        hBars(d.tokensByProject.map((x) => ({ name: x.name, value: x.tokens })), 'var(--d-s1)', formatTokens)) : null);
  }

  page(header: (title: string, sub: string, ...right: (HTMLElement | null)[]) => HTMLElement, openCloud: () => void, newSession?: (path: string) => void): HTMLElement {
    const d = this.data;
    const canPull = !!d && (access().admin || (access().local && !access().remote)) && d.projects.some((p) => p.url);
    const head = header(tr('GitHub'), tr('Seus projetos, o que mudou e o que falta enviar.'),
      canPull ? h('button', { class: 'dash-btn dash-btn--primary', type: 'button', text: tr('Puxar todos'), title: tr('Traz a última versão da branch principal do GitHub, sem apagar o que você alterou'), on: { click: () => void this.pullAll() } }) : null,
      h('button', { class: 'dash-btn', type: 'button', text: tr('Atualizar'), on: { click: () => void this.load() } }));
    if (!d) return h('div', { class: 'dash-page' }, head, h('section', { class: 'dash-card dash-empty' }, h('p', { text: this.err || tr('Lendo os projetos…') })));
    const admin = access().admin || (access().local && !access().remote);
    const gh = d.github;
    const account = h('section', { class: 'dash-card dash-gh-account' },
      gh?.avatar ? h('img', { class: 'dash-gh-avatar', attrs: { src: gh.avatar, alt: '', width: 48, height: 48, referrerpolicy: 'no-referrer' } }) : h('span', { class: 'dash-gh-avatar dash-gh-avatar--empty' }),
      h('div', { class: 'dash-gh-who' },
        h('b', { text: gh ? gh.name : tr('GitHub não conectado') }),
        h('small', { text: gh ? `@${gh.login} · ${tr('os agentes usam esta conta para git push e PRs')}` : d.ghAvailable ? tr('Conecte para clonar repositórios e para os agentes enviarem código.') : tr('O GitHub CLI (gh) não está instalado neste servidor.') })),
      gh ? h('a', { class: 'dash-btn', attrs: { href: `https://github.com/${gh.login}`, target: '_blank', rel: 'noopener' }, text: tr('Abrir perfil') }) : null,
      access().cloud ? h('button', { class: `dash-btn${gh ? '' : ' dash-btn--primary'}`, type: 'button', text: gh ? tr('Contas') : tr('Conectar GitHub'), on: { click: openCloud } }) : null,
      access().cloud && gh ? h('button', { class: 'dash-btn', type: 'button', text: tr('Clonar repositório'), on: { click: () => void this.loadRemote() } }) : null);

    const totals = d.projects.reduce((t, p) => ({ dirty: t.dirty + (p.dirty ? 1 : 0), ahead: t.ahead + (p.ahead ?? 0), commits: t.commits + p.commits.reduce((a, b) => a + b, 0) }), { dirty: 0, ahead: 0, commits: 0 });
    const stat = (label: string, value: string, hint: string, tone = '') => h('div', { class: `dash-stat ${tone}` }, h('span', { text: label }), h('b', { text: value }), h('small', { text: hint }));
    const now = Date.now();
    const rows = d.projects.map((p) => {
      const spark = h('span', { class: 'dash-spark', attrs: { 'aria-label': tr('{0} commits em 14 dias', [p.commits.reduce((a, b) => a + b, 0)]) } }, ...p.commits.map((c) => h('i', { style: `height:${c ? Math.min(100, 20 + c * 16) : 8}%`, class: c ? 'is-on' : '' })));
      const detail = this.open === p.path ? this.detailView(p) : null;
      return h('div', { class: `dash-repo-wrap${detail ? ' is-open' : ''}` }, h('div', { class: 'dash-repo' },
        h('div', { class: 'dash-repo__main' },
          h('div', { class: 'dash-repo__top' }, h('b', { text: p.name }), h('code', { text: p.branch }),
            p.dirty ? h('span', { class: 'dash-badge is-warn', text: tr('{0} alterados', [p.dirty]) }) : null,
            p.ahead ? h('span', { class: 'dash-badge is-blue', text: tr('{0} a enviar', [p.ahead]) }) : null,
            p.behind ? h('span', { class: 'dash-badge is-warn', text: tr('{0} para baixar', [p.behind]) }) : null,
            p.ahead === null ? h('span', { class: 'dash-badge', text: tr('sem upstream') }) : null),
          h('small', { text: p.lastCommit ? `${p.lastCommit} · ${relativeTime(p.lastCommitAt, now)}` : tr('sem commits') })),
        spark,
        h('div', { class: 'dash-repo__act' },
          admin ? h('button', { class: `dash-btn${this.open === p.path ? ' is-on' : ''}`, type: 'button', text: tr('Alterações e PRs'), on: { click: () => this.toggle(p.path) } }) : null,
          newSession ? h('button', { class: 'dash-btn', type: 'button', text: tr('Abrir agente'), title: tr('Abre o Claude Code nesta pasta'), on: { click: () => newSession(p.path) } }) : null,
          p.url ? h('a', { class: 'dash-btn', attrs: { href: p.url, target: '_blank', rel: 'noopener' }, text: tr('GitHub ↗') }) : null,
          admin && p.url ? h('button', { class: 'dash-btn', type: 'button', text: tr('Puxar'), title: tr('Traz a última versão da branch principal do GitHub, sem apagar o que você alterou'), on: { click: () => {
            this.msg = tr('Atualizando {0}…', [p.name]);
            this.invalidate();
            this.failed = this.failed.filter((x) => x.path !== p.path);
            this.post('/api/dash/pull', { path: p.path }).then(() => (this.msg = tr('{0} atualizado.', [p.name])), (e: Error & { canForce?: boolean }) => { this.msg = ''; this.failed.push({ name: p.name, path: p.path, why: e.message, canForce: e.canForce }); }).finally(() => void this.load());
          } } }) : null)), detail);
    });
    const remote = this.remote ? h('section', { class: 'dash-card' }, h('div', { class: 'dash-card__head' }, h('h2', { text: tr('Repositórios no GitHub') }), h('button', { class: 'dash-link', type: 'button', text: tr('Fechar'), on: { click: () => { this.remote = null; this.invalidate(); } } })),
      h('div', { class: 'dash-list' }, ...this.remote.map((r) => h('div', { class: 'dash-agent dash-agent--static' },
        h('span', { class: 'dash-agent__main' }, h('span', { class: 'dash-agent__top' }, h('b', { text: r.name }), r.private ? h('span', { class: 'dash-badge', text: tr('privado') }) : null)),
        r.cloned ? h('span', { class: 'dash-status is-working', text: tr('Já clonado') }) : h('button', { class: 'dash-btn', type: 'button', text: tr('Clonar'), on: { click: () => {
          this.msg = tr('Clonando {0}…', [r.name]);
          this.invalidate();
          this.post('/api/cloud/github/clone', { repo: r.name }).then((x) => {
            this.msg = tr('Clonado em {0}.', [(x as { dir: string }).dir]);
            r.cloned = true;
          }, (e: Error) => (this.msg = e.message)).finally(() => void this.load());
        } } }))))) : null;

    return h('div', { class: 'dash-page' }, head, account,
      this.msg ? h('p', { class: 'dash-muted', text: this.msg }) : null,
      this.failed.length ? h('section', { class: 'dash-card' }, h('div', { class: 'dash-card__head' }, h('h2', { text: tr('Não atualizados') }), h('button', { class: 'dash-link', type: 'button', text: tr('Fechar'), on: { click: () => { this.failed = []; this.invalidate(); } } })),
        h('p', { class: 'dash-muted', text: tr('Nada foi apagado nem alterado. Um agente pode resolver: abra e peça para atualizar sem perder o que há aqui.') }),
        h('div', { class: 'dash-list' }, ...this.failed.map((x) => h('div', { class: 'dash-agent dash-agent--static' },
          h('span', { class: 'dash-agent__main' }, h('span', { class: 'dash-agent__top' }, h('b', { text: x.name })), h('span', { class: 'dash-pull-why', text: x.why })),
          x.canForce ? h('button', { class: 'dash-btn', type: 'button', text: tr('Usar a versão do GitHub'), on: { click: () => void this.force(x) } }) : null,
          newSession ? h('button', { class: 'dash-btn', type: 'button', text: tr('Abrir agente'), on: { click: () => newSession(x.path) } }) : null)))) : null,
      remote,
      admin && d.autoPull ? this.autoCard(d.autoPull) : null,
      h('section', { class: 'dash-stats' },
        stat(tr('Projetos'), String(d.projects.length), tr('com git nesta máquina')),
        stat(tr('Commits'), String(totals.commits), tr('últimos 14 dias')),
        stat(tr('Com alterações'), String(totals.dirty), tr('arquivos ainda sem commit'), totals.dirty ? 'is-warn' : ''),
        stat(tr('A enviar'), String(totals.ahead), tr('commits sem push'), totals.ahead ? 'is-live' : '')),
      this.charts(),
      h('section', { class: 'dash-card dash-repos' }, h('h2', { text: tr('Projetos') }),
        rows.length ? h('div', { class: 'dash-repo-list' }, ...rows) : h('p', { class: 'dash-muted', text: tr('Nenhum projeto com git ainda. Clone um repositório ou abra um agente numa pasta com git.') })));
  }

  private toggle(path: string): void {
    this.open = this.open === path ? null : path;
    if (this.open) {
      this.details.delete(path);
      fetch(`/api/dash/project?path=${encodeURIComponent(path)}`, { credentials: 'same-origin', cache: 'no-store' })
        .then(async (r) => {
          const j = await r.json();
          this.details.set(path, r.ok ? (j as Detail) : (j.error as string) || tr('Não deu certo.'));
        }, () => this.details.set(path, tr('Não deu certo.')))
        .finally(() => this.invalidate());
    }
    this.invalidate();
  }

  private detailView(p: Project): HTMLElement {
    const d = this.details.get(p.path);
    if (!d) return h('div', { class: 'dash-repo-detail' }, h('p', { class: 'dash-muted', text: tr('Lendo as alterações…') }));
    if (typeof d === 'string') return h('div', { class: 'dash-repo-detail' }, h('p', { class: 'dash-bad', text: d }));
    const main = p.branch === 'main' || p.branch === 'master';
    const ico = { ok: '✓', fail: '✕', pending: '•', none: '–' } as const;
    return h('div', { class: 'dash-repo-detail' },
      h('div', { class: 'dash-repo-detail__cols' },
        h('div', {}, h('h3', { text: tr('Arquivos alterados ({0})', [d.files.length]) }),
          d.files.length ? h('ul', { class: 'dash-files' }, ...d.files.map((f) => h('li', {}, h('i', { class: `is-${f.status === '??' ? 'new' : f.status[0] === 'D' ? 'del' : 'mod'}`, text: f.status === '??' ? 'N' : f.status[0] ?? 'M' }), h('span', { text: f.path })))) : h('p', { class: 'dash-muted', text: tr('Nada mudou desde o último commit.') })),
        h('div', {}, h('h3', { text: tr('PRs abertos ({0})', [d.prs.length]) }),
          d.prs.length ? h('ul', { class: 'dash-prs' }, ...d.prs.map((r) => h('li', {}, h('i', { class: `dash-ci is-${r.checks}`, text: ico[r.checks], title: r.checks === 'ok' ? tr('CI passou') : r.checks === 'fail' ? tr('CI falhou') : r.checks === 'pending' ? tr('CI rodando') : tr('sem CI') }),
            h('a', { attrs: { href: r.url, target: '_blank', rel: 'noopener' }, text: `#${r.number} ${r.title}` }), r.draft ? h('span', { class: 'dash-badge', text: tr('rascunho') }) : null))) : h('p', { class: 'dash-muted', text: tr('Nenhum PR aberto.') }),
          p.url && !main && (p.ahead ?? 1) > 0 ? h('button', { class: 'dash-btn dash-btn--primary', type: 'button', text: tr('Criar PR de {0}', [p.branch]), on: { click: () => {
            if (!confirm(tr('Enviar a branch {0} ao GitHub e abrir o PR?', [p.branch]))) return;
            this.msg = tr('Abrindo o PR…');
            this.invalidate();
            this.post('/api/dash/pr', { path: p.path }).then((x) => {
              this.msg = tr('PR aberto: {0}', [(x as { url: string }).url]);
              this.details.delete(p.path);
              this.toggle(p.path);
              this.toggle(p.path);
            }, (e: Error) => (this.msg = e.message)).finally(() => this.invalidate());
          } } }) : main ? h('p', { class: 'dash-muted', text: tr('Na branch principal: peça ao agente para criar uma branch antes de abrir PR.') }) : null)),
      d.diff ? h('details', { class: 'dash-diff-wrap' }, h('summary', { text: tr('Ver o diff') }), diffView(d.diff), d.truncated ? h('p', { class: 'dash-muted', text: tr('Diff grande: mostrando só o começo.') }) : null) : null);
  }

  private async loadRemote(): Promise<void> {
    this.msg = tr('Buscando seus repositórios…');
    this.invalidate();
    try {
      const r = await fetch('/api/cloud/github/repos', { credentials: 'same-origin' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      this.remote = j.repos;
      this.msg = '';
    } catch (e) {
      this.msg = (e as Error).message;
    }
    this.invalidate();
  }
}
