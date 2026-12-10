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
  private readonly projectSel: HTMLSelectElement;
  private readonly runState: HTMLElement;
  private readonly runBtn: HTMLButtonElement;
  private readonly stopBtn: HTMLButtonElement;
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

    this.projectSel = h('select', { class: 'ui-rename__input ui-preview__project', attrs: { 'aria-label': tr('Projeto') } });
    this.projectSel.addEventListener('change', () => void this.refreshRun());
    this.runState = h('span', { class: 'ui-br__runstate' });
    this.runBtn = h('button', { class: 'ui-btn ui-br__run', type: 'button', text: tr('Rodar'), on: { click: () => void this.runProject() } });
    this.stopBtn = h('button', { class: 'ui-btn ui-br__run', type: 'button', text: tr('Parar'), hidden: true, on: { click: () => void this.stopProject() } });

    this.img = h('img', { class: 'ui-br__img', attrs: { alt: '', draggable: 'false' } });
    this.note = h('p', { class: 'ui-preview__note' });
    this.screen = h('div', { class: 'ui-br__screen', tabIndex: 0, attrs: { 'aria-label': tr('Tela do navegador') } }, this.img, this.note);
    this.bindInput();

    this.el = h(
      'div',
      { class: 'ui-br' },
      h('div', { class: 'ui-br__tabbar' }, this.tabsEl, newTab),
      h('div', { class: 'ui-preview__bar ui-br__nav' }, this.back, this.fwd, this.reloadBtn, this.address, external, this.phoneBtn),
      h('div', { class: 'ui-preview__bar ui-br__runbar' }, this.projectSel, this.runState, this.runBtn, this.stopBtn),
      this.screen,
    );
    this.observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => this.scheduleViewport()) : null;
  }

  /** Painel aberto: liga o stream (tela ao vivo) e o tamanho da tela. */
  start(): void {
    if (this.es) return;
    this.fillProjects();
    void this.refreshRun();
    this.observer?.observe(this.screen);
    this.es = new EventSource('/api/browser/stream');
    this.es.addEventListener('state', (ev) => {
      this.state = JSON.parse((ev as MessageEvent<string>).data) as State;
      this.render();
    });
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
    const run = await this.currentRun();
    await this.go(run?.port ? `http://localhost:${run.port}` : 'about:blank', true);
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

  // ---- projeto (servidor de desenvolvimento) ----

  private fillProjects(): void {
    const keep = this.projectSel.value;
    const list = this.projects();
    this.projectSel.replaceChildren(...list.map((p) => h('option', { attrs: { value: p.path }, text: p.name || p.path })));
    if (list.some((p) => p.path === keep)) this.projectSel.value = keep;
    setHidden(this.projectSel.parentElement ?? this.projectSel, !list.length);
  }

  private async currentRun(): Promise<Run | undefined> {
    try {
      const { runs } = await call<{ runs: Run[] }>('/api/preview/runs');
      return runs.find((r) => r.folder === this.projectSel.value);
    } catch {
      return undefined;
    }
  }

  private async refreshRun(): Promise<void> {
    const run = await this.currentRun();
    const on = !!run?.running;
    setText(this.runState, on ? tr('Rodando{0}', [run?.port ? ` · :${run.port}` : '']) : tr('Parado'));
    this.runState.classList.toggle('is-on', on);
    setText(this.runBtn, on ? tr('Reiniciar') : tr('Rodar'));
    setHidden(this.stopBtn, !on);
  }

  private async runProject(): Promise<void> {
    const folder = this.projectSel.value;
    if (!folder) return;
    this.runBtn.disabled = true;
    setText(this.runState, tr('Subindo o servidor (npm run dev)…'));
    try {
      await call('/api/browser/open', { folder });
    } catch (err) {
      this.say((err as Error).message);
    } finally {
      this.runBtn.disabled = false;
      void this.refreshRun();
    }
  }

  private async stopProject(): Promise<void> {
    await call('/api/preview/stop', { folder: this.projectSel.value }).catch(() => undefined);
    void this.refreshRun();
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
      setText(this.note, tr('Peça a um agente para abrir o site, escolha o projeto e clique em Rodar, ou digite um endereço acima.'));
    }
    this.renderNav();
  }

  private renderNav(): void {
    const tab = this.activeTab();
    this.back.disabled = !tab?.canBack;
    this.fwd.disabled = !tab?.canForward;
    this.reloadBtn.classList.toggle('is-loading', !!tab?.loading);
    if (!this.editing) this.address.value = tab && tab.url !== 'about:blank' ? tab.url : '';
  }

  private say(text: string): void {
    this.screen.classList.remove('has-frame');
    setText(this.note, text);
  }
}
