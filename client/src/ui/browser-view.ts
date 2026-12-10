// Navegador do DevLand no painel da prévia: abas, voltar/avançar/recarregar, barra de endereço e a tela ao vivo do Chrome
// sem janela que roda no computador (server/browser/service.ts). Clique, rolagem e teclado vão para a página; o agente usa
// o mesmo navegador pela API, então os dois veem as mesmas abas.
import { tr } from '../../../shared/i18n';
import { h, iconButton, setHidden, setText } from './dom';

interface Tab {
  id: string;
  url: string;
  title: string;
  loading: boolean;
  canBack: boolean;
  canForward: boolean;
}

interface State {
  available: boolean;
  reason?: string;
  running: boolean;
  tabs: Tab[];
  active?: string;
  viewport: { width: number; height: number; mobile: boolean };
}

interface Frame {
  tab: string;
  data: string;
  width: number;
  height: number;
}

interface Pointer {
  tab: string;
  x: number;
  y: number;
  kind: 'move' | 'click' | 'type' | 'key' | 'scroll';
  label?: string;
}

interface Run {
  folder: string;
  port?: number;
  running: boolean;
}

async function call<T = unknown>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (res.status === 204) return undefined as T;
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(json.error ?? String(res.status));
  return json;
}

const PHONE = { width: 390, height: 844 };

function modifiers(e: KeyboardEvent | MouseEvent | WheelEvent): number {
  return (e.altKey ? 1 : 0) | (e.ctrlKey ? 2 : 0) | (e.metaKey ? 4 : 0) | (e.shiftKey ? 8 : 0);
}

export class BrowserView {
  readonly el: HTMLElement;
  private readonly tabsEl: HTMLElement;
  private readonly back: HTMLButtonElement;
  private readonly fwd: HTMLButtonElement;
  private readonly reloadBtn: HTMLButtonElement;
  private readonly address: HTMLInputElement;
  private readonly phoneBtn: HTMLButtonElement;
  private readonly screen: HTMLElement;
  private readonly img: HTMLImageElement;
  private readonly note: HTMLElement;
  /** Servidor de desenvolvimento da aba (etiqueta na barra): nome do projeto, reiniciar e parar. */
  private readonly chip: HTMLElement;
  private readonly chipName: HTMLElement;
  /** Cartão no meio da tela: escolher o projeto (aba vazia) ou servidor parado/subindo. */
  private readonly card: HTMLElement;
  /** Cursor do agente (anda até onde ele clica), barra de carregamento e etiqueta "agente usando". */
  private readonly cursor: HTMLElement;
  private readonly cursorLabel: HTMLElement;
  private readonly loadbar: HTMLElement;
  private readonly agentBadge: HTMLElement;
  private agentTimer: ReturnType<typeof setTimeout> | null = null;
  private lastPointer: Pointer | null = null;
  private runs: Run[] = [];
  /** Porta -> pasta dos servidores que o DevLand subiu (lembra depois de parar, para oferecer Reiniciar). */
  private readonly known = new Map<number, string>();
  private starting: string | null = null;
  private runsTimer: ReturnType<typeof setInterval> | null = null;
  private es: EventSource | null = null;
  private state: State | null = null;
  private frame: Frame | null = null;
  private phone = false;
  private editing = false;
  private resizeTimer: ReturnType<typeof setTimeout> | null = null;
  private lastMove = 0;
  private readonly observer: ResizeObserver | null;

  constructor(private readonly projects: () => { path: string; name: string }[]) {
    this.tabsEl = h('div', { class: 'ui-br__tabs', role: 'tablist' });
    const newTab = iconButton('+', tr('Nova aba'), () => void this.newTab(), 'ui-icon-btn--sm ui-br__newtab');
    this.back = iconButton('←', tr('Voltar'), () => void this.tabAction('back'), 'ui-icon-btn--sm');
    this.fwd = iconButton('→', tr('Avançar'), () => void this.tabAction('forward'), 'ui-icon-btn--sm');
    this.reloadBtn = iconButton('↻', tr('Recarregar'), () => void this.tabAction('reload'), 'ui-icon-btn--sm');
    this.address = h('input', { class: 'ui-preview__url ui-br__address', type: 'text', attrs: { placeholder: tr('endereço (ex.: localhost:3000)'), 'aria-label': tr('Endereço'), autocomplete: 'off', spellcheck: 'false', inputmode: 'url' } });
    this.address.addEventListener('focus', () => {
      this.editing = true;
      this.address.select();
    });
    this.address.addEventListener('blur', () => {
      this.editing = false;
      this.renderNav();
    });
    this.address.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        void this.go(this.address.value);
        this.address.blur();
      } else if (e.key === 'Escape') this.address.blur();
    });
    this.address.addEventListener('keyup', (e) => e.stopPropagation());
    const external = iconButton('↗', tr('Abrir no seu navegador'), () => this.openExternal(), 'ui-icon-btn--sm');
    this.phoneBtn = h('button', { class: 'ui-btn ui-preview__tool', type: 'button', text: tr('celular'), attrs: { 'aria-pressed': 'false', title: tr('Mostra o site numa tela de celular') }, on: { click: () => this.setPhone(!this.phone) } });

    this.chipName = h('span', { class: 'ui-br__chipname' });
    this.chip = h(
      'span',
      { class: 'ui-br__chip', hidden: true },
      h('i', { class: 'ui-br__dot', attrs: { 'aria-hidden': 'true' } }),
      this.chipName,
      iconButton('↻', tr('Reiniciar o servidor'), () => void this.restartServer(), 'ui-icon-btn--sm ui-br__chipbtn'),
      iconButton('■', tr('Parar o servidor'), () => void this.stopServer(), 'ui-icon-btn--sm ui-br__chipbtn'),
    );
    this.card = h('div', { class: 'ui-br__card', hidden: true });
    this.cursorLabel = h('span', { class: 'ui-br__cursorlabel' });
    this.cursor = h('div', { class: 'ui-br__cursor', hidden: true, attrs: { 'aria-hidden': 'true' } }, this.cursorLabel);
    this.cursor.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 2l15 10-6.5 1.4L16.6 21l-3.1 1.4-3.6-7.6L4 19z" fill="#39ff88" stroke="#0a0c12" stroke-width="1.4" stroke-linejoin="round"/></svg>');
    this.loadbar = h('div', { class: 'ui-br__loadbar', hidden: true, attrs: { 'aria-hidden': 'true' } });
    this.agentBadge = h('div', { class: 'ui-br__agent', hidden: true, role: 'status', text: tr('Agente usando o navegador') });

    this.img = h('img', { class: 'ui-br__img', attrs: { alt: '', draggable: 'false' } });
    this.note = h('p', { class: 'ui-preview__note' });
    this.screen = h('div', { class: 'ui-br__screen', tabIndex: 0, attrs: { 'aria-label': tr('Tela do navegador') } }, this.img, this.note, this.card, this.loadbar, this.cursor, this.agentBadge);
    this.bindInput();

    this.el = h(
      'div',
      { class: 'ui-br' },
      h('div', { class: 'ui-br__tabbar' }, this.tabsEl, newTab),
      h('div', { class: 'ui-preview__bar ui-br__nav' }, this.back, this.fwd, this.reloadBtn, this.address, this.chip, external, this.phoneBtn),
      this.screen,
    );
    this.observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => this.scheduleViewport()) : null;
  }

  /** Painel aberto: liga o stream (tela ao vivo) e o tamanho da tela. */
  start(): void {
    if (this.es) return;
    void this.refreshRuns();
    this.runsTimer = setInterval(() => void this.refreshRuns(), 4_000);
    this.observer?.observe(this.screen);
    this.es = new EventSource('/api/browser/stream');
    this.es.addEventListener('state', (ev) => {
      this.state = JSON.parse((ev as MessageEvent<string>).data) as State;
      this.render();
    });
    this.es.addEventListener('pointer', (ev) => this.onPointer(JSON.parse((ev as MessageEvent<string>).data) as Pointer));
    this.es.addEventListener('frame', (ev) => {
      const f = JSON.parse((ev as MessageEvent<string>).data) as Frame;
      if (this.state?.active && f.tab !== this.state.active) return;
      this.frame = f;
      this.img.src = `data:image/jpeg;base64,${f.data}`;
      this.screen.classList.add('has-frame');
    });
    this.scheduleViewport();
  }

  stop(): void {
    this.es?.close();
    this.es = null;
    if (this.runsTimer) clearInterval(this.runsTimer);
    this.runsTimer = null;
    this.observer?.disconnect();
  }

  /** Abre um endereço (ou a porta) numa aba: reaproveita a aba do mesmo site. */
  async go(raw: string, newTab = false): Promise<void> {
    const text = raw.trim();
    if (!text) return;
    try {
      const active = this.state?.active;
      if (active && !newTab) await call(`/api/browser/tabs/${encodeURIComponent(active)}/navigate`, { url: text });
      else await call('/api/browser/open', { url: text, newTab: true });
    } catch (err) {
      this.say((err as Error).message);
    }
  }

  private async newTab(): Promise<void> {
    await this.go('about:blank', true);
    this.address.focus();
  }

  private async tabAction(act: 'back' | 'forward' | 'reload' | 'close' | 'activate', id = this.state?.active): Promise<void> {
    if (!id) return;
    try {
      await call(`/api/browser/tabs/${encodeURIComponent(id)}/${act}`, {});
    } catch (err) {
      this.say((err as Error).message);
    }
  }

  private openExternal(): void {
    const tab = this.activeTab();
    if (tab && /^https?:/.test(tab.url)) window.open(tab.url, '_blank', 'noopener');
  }

  private setPhone(on: boolean): void {
    this.phone = on;
    this.phoneBtn.classList.toggle('is-on', on);
    this.phoneBtn.setAttribute('aria-pressed', String(on));
    this.screen.classList.toggle('is-phone', on);
    this.scheduleViewport(0);
  }

  private activeTab(): Tab | undefined {
    return this.state?.tabs.find((t) => t.id === this.state?.active);
  }

  // ---- servidor de desenvolvimento do projeto ----

  private async refreshRuns(): Promise<void> {
    try {
      const { runs } = await call<{ runs: Run[] }>('/api/preview/runs');
      this.runs = runs;
      for (const r of runs) if (r.port) this.known.set(r.port, r.folder);
    } catch {
      // sem a lista: a etiqueta some
    }
    this.renderServer();
  }

  private static portOf(url: string | undefined): number | undefined {
    try {
      const u = new URL(url ?? '');
      if (!/^(localhost|127\.0\.0\.1|\[::1\]|.+\.localhost)$/i.test(u.hostname)) return undefined;
      return Number(u.port) || undefined;
    } catch {
      return undefined;
    }
  }

  /** Projeto da aba ativa (pela porta) e se o servidor dele está rodando. */
  private server(): { folder: string; name: string; running: boolean } | undefined {
    const port = BrowserView.portOf(this.activeTab()?.url);
    const folder = port ? this.known.get(port) : undefined;
    if (!folder) return undefined;
    const run = this.runs.find((r) => r.folder === folder);
    const name = this.projects().find((p) => p.path === folder)?.name || folder.split('/').filter(Boolean).pop() || folder;
    return { folder, name, running: !!run?.running && run.port === port };
  }

  private async openProject(folder: string): Promise<void> {
    this.starting = folder;
    this.renderServer();
    try {
      await call('/api/browser/open', { folder });
    } catch (err) {
      this.say((err as Error).message);
    } finally {
      this.starting = null;
      void this.refreshRuns();
    }
  }

  private async restartServer(): Promise<void> {
    const s = this.server();
    if (!s) return;
    if (s.running) await call('/api/preview/stop', { folder: s.folder }).catch(() => undefined);
    await this.openProject(s.folder);
  }

  private async stopServer(): Promise<void> {
    const s = this.server();
    if (!s) return;
    await call('/api/preview/stop', { folder: s.folder }).catch(() => undefined);
    void this.refreshRuns();
  }

  /** Etiqueta na barra e cartão no meio da tela (como o navegador do app do Claude). */
  private renderServer(): void {
    const tab = this.activeTab();
    const srv = this.server();
    setHidden(this.chip, !srv);
    if (srv) {
      setText(this.chipName, srv.name);
      this.chip.classList.toggle('is-on', srv.running);
      this.chip.title = srv.running ? tr('{0}: servidor rodando', [srv.name]) : tr('{0}: servidor parado', [srv.name]);
    }
    const startingName = this.starting ? (this.projects().find((p) => p.path === this.starting)?.name ?? this.starting.split('/').pop() ?? '') : '';
    if (this.starting) {
      this.showCard(h('div', { class: 'ui-br__srv' }, h('span', { class: 'ui-br__srvname', text: startingName }), h('span', { class: 'ui-br__srvstate', text: tr('Subindo…') })), tr('Subindo o servidor de desenvolvimento. Na primeira vez pode levar alguns minutos.'));
      return;
    }
    if (srv && !srv.running) {
      this.showCard(
        h('div', { class: 'ui-br__srv' },
          h('span', { class: 'ui-br__srvname', text: srv.name }),
          h('span', { class: 'ui-br__srvstate', text: tr('Parado') }),
          h('button', { class: 'ui-btn ui-btn--sm', type: 'button', text: tr('Reiniciar'), on: { click: () => void this.openProject(srv.folder) } })),
        tr('O servidor de desenvolvimento parou. Reinicie-o ou feche a aba.'),
      );
      return;
    }
    const blank = !tab || !tab.url || tab.url === 'about:blank';
    this.screen.classList.toggle('is-blank', blank);
    if (blank) {
      // Pasta pessoal (/Users/<nome>, /home/<nome>) não é projeto.
      const list = this.projects().filter((p) => p.path.split('/').filter(Boolean).length > 2);
      this.showCard(
        h('div', { class: 'ui-br__projects' }, ...list.map((p) => h('button', { class: 'ui-br__project', type: 'button', text: p.name, attrs: { title: p.path }, on: { click: () => void this.openProject(p.path) } }))),
        list.length ? tr('Abra um projeto (o DevLand sobe o servidor) ou digite um endereço acima.') : tr('Digite um endereço acima ou peça a um agente para abrir o site.'),
      );
      return;
    }
    setHidden(this.card, true);
  }

  private showCard(top: HTMLElement, text: string): void {
    this.card.replaceChildren(top, h('p', { class: 'ui-br__cardtext', text }));
    setHidden(this.card, false);
  }

  // ---- tela ----

  private scheduleViewport(delay = 150): void {
    if (this.resizeTimer) clearTimeout(this.resizeTimer);
    this.resizeTimer = setTimeout(() => {
      const r = this.screen.getBoundingClientRect();
      if (r.width < 50 || r.height < 50) return;
      const size = this.phone ? { width: PHONE.width, height: Math.min(PHONE.height, Math.floor(r.height)) } : { width: Math.floor(r.width), height: Math.floor(r.height) };
      const v = this.state?.viewport;
      if (v && v.width === size.width && v.height === size.height && v.mobile === this.phone) return;
      void call('/api/browser/viewport', { ...size, mobile: this.phone }).catch(() => undefined);
    }, delay);
  }

  /** Ponto da página -> ponto dentro da tela do painel (o inverso de toPage). */
  private toScreen(x: number, y: number): { left: number; top: number } | null {
    const f = this.frame;
    if (!f) return null;
    const r = this.img.getBoundingClientRect();
    const box = this.screen.getBoundingClientRect();
    const scale = Math.min(r.width / f.width, r.height / f.height);
    const ox = r.left - box.left + (r.width - f.width * scale) / 2;
    const oy = r.top - box.top + (r.height - f.height * scale) / 2;
    return { left: ox + x * scale, top: oy + y * scale };
  }

  /** O agente fez algo na página: o cursor dele anda até lá (e mostra a onda do clique ou o que está digitando). */
  private onPointer(p: Pointer): void {
    if (p.tab !== this.state?.active) return;
    this.lastPointer = p;
    const at = this.toScreen(p.x, p.y);
    if (at) {
      setHidden(this.cursor, false);
      this.cursor.style.transform = `translate(${Math.round(at.left)}px, ${Math.round(at.top)}px)`;
      if (p.kind === 'click') {
        const ring = h('span', { class: 'ui-br__ripple', attrs: { 'aria-hidden': 'true' } });
        ring.style.left = `${Math.round(at.left)}px`;
        ring.style.top = `${Math.round(at.top)}px`;
        this.screen.append(ring);
        setTimeout(() => ring.remove(), 700);
      }
    }
    const label = p.kind === 'type' ? tr('digitando: {0}', [p.label ?? '']) : p.kind === 'key' ? tr('tecla {0}', [p.label ?? '']) : p.kind === 'click' && p.label ? p.label : p.kind === 'scroll' ? tr('rolando') : '';
    setText(this.cursorLabel, label);
    setHidden(this.cursorLabel, !label);
    setHidden(this.agentBadge, false);
    if (this.agentTimer) clearTimeout(this.agentTimer);
    // Some depois de um tempo sem ação do agente (a pessoa volta a ter a tela só para ela).
    this.agentTimer = setTimeout(() => {
      setHidden(this.agentBadge, true);
      setHidden(this.cursor, true);
    }, 6_000);
  }

  /** Ponto da tela do painel -> ponto da página (a imagem fica centralizada e encolhida para caber). */
  private toPage(e: MouseEvent): { x: number; y: number } | null {
    const f = this.frame;
    if (!f) return null;
    const r = this.img.getBoundingClientRect();
    const scale = Math.min(r.width / f.width, r.height / f.height);
    const ox = r.left + (r.width - f.width * scale) / 2;
    const oy = r.top + (r.height - f.height * scale) / 2;
    const x = (e.clientX - ox) / scale;
    const y = (e.clientY - oy) / scale;
    if (x < 0 || y < 0 || x > f.width || y > f.height) return null;
    return { x: Math.round(x), y: Math.round(y) };
  }

  private send(body: Record<string, unknown>): void {
    void call('/api/browser/input', body).catch(() => undefined);
  }

  private bindInput(): void {
    const s = this.screen;
    const button = (e: MouseEvent) => (e.button === 2 ? 'right' : e.button === 1 ? 'middle' : 'left');
    s.addEventListener('mousedown', (e) => {
      const p = this.toPage(e);
      if (!p) return;
      e.preventDefault();
      s.focus();
      this.send({ kind: 'mouse', type: 'down', ...p, button: button(e), clickCount: e.detail || 1, modifiers: modifiers(e) });
    });
    s.addEventListener('mouseup', (e) => {
      const p = this.toPage(e);
      if (!p) return;
      this.send({ kind: 'mouse', type: 'up', ...p, button: button(e), clickCount: e.detail || 1, modifiers: modifiers(e) });
    });
    s.addEventListener('mousemove', (e) => {
      const now = performance.now();
      if (now - this.lastMove < 40 && !e.buttons) return;
      this.lastMove = now;
      const p = this.toPage(e);
      if (p) this.send({ kind: 'mouse', type: 'move', ...p, modifiers: modifiers(e) });
    });
    s.addEventListener('wheel', (e) => {
      const p = this.toPage(e);
      if (!p) return;
      e.preventDefault();
      this.send({ kind: 'mouse', type: 'wheel', ...p, deltaX: e.deltaX, deltaY: e.deltaY, modifiers: modifiers(e) });
    }, { passive: false });
    s.addEventListener('contextmenu', (e) => e.preventDefault());
    s.addEventListener('keydown', (e) => {
      e.stopPropagation();
      // ⌘/Ctrl+V cai no "paste" abaixo (o texto vai inteiro); os outros atalhos do sistema seguem para a página.
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') return;
      e.preventDefault();
      const printable = e.key.length === 1 && !e.ctrlKey && !e.metaKey;
      this.send({ kind: 'key', type: 'down', key: e.key, code: e.code, keyCode: e.keyCode, modifiers: modifiers(e), ...(printable ? { text: e.key } : {}) });
    });
    s.addEventListener('keyup', (e) => {
      e.stopPropagation();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') return;
      e.preventDefault();
      this.send({ kind: 'key', type: 'up', key: e.key, code: e.code, keyCode: e.keyCode, modifiers: modifiers(e) });
    });
    s.addEventListener('paste', (e) => {
      const text = e.clipboardData?.getData('text/plain');
      if (!text) return;
      e.preventDefault();
      this.send({ kind: 'text', text });
    });
  }

  // ---- desenho ----

  private render(): void {
    const st = this.state;
    if (!st) return;
    if (!st.available) {
      this.say(st.reason ?? tr('Navegador indisponível.'));
      return;
    }
    this.tabsEl.replaceChildren(
      ...st.tabs.map((t) => {
        const label = t.title && t.title !== 'about:blank' ? t.title : t.url && t.url !== 'about:blank' ? t.url.replace(/^https?:\/\//, '') : tr('Nova aba');
        const close = h('button', { class: 'ui-br__tabclose', type: 'button', text: '×', attrs: { 'aria-label': tr('Fechar aba') }, on: { click: (e: Event) => { e.stopPropagation(); void this.tabAction('close', t.id); } } });
        return h('div', { class: `ui-br__tab${t.id === st.active ? ' is-on' : ''}${t.loading ? ' is-loading' : ''}`, role: 'tab', attrs: { title: t.url, 'aria-selected': String(t.id === st.active) }, on: { click: () => void this.tabAction('activate', t.id) } }, h('span', { class: 'ui-br__tabtitle', text: label }), close);
      }),
    );
    if (!st.tabs.length) {
      this.screen.classList.remove('has-frame');
      this.frame = null;
      setText(this.note, '');
    }
    this.renderNav();
    this.renderServer();
  }

  private renderNav(): void {
    const tab = this.activeTab();
    this.back.disabled = !tab?.canBack;
    this.fwd.disabled = !tab?.canForward;
    this.reloadBtn.classList.toggle('is-loading', !!tab?.loading);
    setHidden(this.loadbar, !tab?.loading);
    if (!this.editing) this.address.value = tab && tab.url !== 'about:blank' ? tab.url : '';
  }

  private say(text: string): void {
    this.screen.classList.remove('has-frame');
    setText(this.note, text);
  }
}
