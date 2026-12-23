// Navegador do DevLand: um Chrome sem janela que a pessoa vê e usa no painel (a tela chega ao vivo por screencast e os
// cliques/teclas voltam como eventos de entrada) e que os agentes usam pela mesma API (abrir, print, clicar, digitar,
// ler a página). Os dois veem as mesmas abas, como o navegador do app do Claude.
import type { ChildProcess } from 'node:child_process';
import { Cdp } from './cdp';
import { findBrowser, launchBrowser, type BrowserRunAs } from './chrome';

export interface BrowserTab {
  id: string;
  url: string;
  title: string;
  loading: boolean;
  canBack: boolean;
  canForward: boolean;
}

export interface BrowserState {
  available: boolean;
  reason?: string;
  running: boolean;
  tabs: BrowserTab[];
  active?: string;
  viewport: { width: number; height: number; mobile: boolean };
}

export interface BrowserFrame {
  tab: string;
  data: string; // JPEG em base64
  width: number;
  height: number;
}

/** Ação de um agente na página (o painel desenha o cursor do agente e a onda do clique). */
export interface AgentPointer {
  tab: string;
  x: number;
  y: number;
  kind: 'move' | 'click' | 'type' | 'key' | 'scroll';
  label?: string;
}

export interface ConsoleLine {
  at: number;
  level: string;
  text: string;
}

export interface PageElement {
  i: number;
  tag: string;
  role?: string;
  text: string;
  x: number;
  y: number;
  href?: string;
  type?: string;
}

export interface PageSnapshot {
  url: string;
  title: string;
  text: string;
  elements: PageElement[];
}

interface Tab extends BrowserTab {
  session?: string;
  console: ConsoleLine[];
  loaded?: () => void;
}

export class BrowserError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const CONSOLE_KEEP = 200;
const MAX_TABS = 12;

export interface BrowserServiceOptions {
  profileDir: string;
  dataDir: string;
  env?: NodeJS.ProcessEnv;
  log?: (text: string) => void;
  runAs?: BrowserRunAs;
}

export class BrowserService {
  private cdp?: Cdp;
  private proc?: ChildProcess;
  private starting?: Promise<Cdp>;
  private readonly tabs = new Map<string, Tab>();
  private active?: string;
  private casting?: string;
  private viewport = { width: 1280, height: 800, mobile: false };
  private readonly stateCbs = new Set<(s: BrowserState) => void>();
  private readonly frameCbs = new Set<(f: BrowserFrame) => void>();
  private readonly pointerCbs = new Set<(p: AgentPointer) => void>();
  private lastPointer = { x: 0, y: 0 };
  private stateTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly opts: BrowserServiceOptions) {}

  get binary(): string | undefined {
    return findBrowser(this.opts.env, this.opts.dataDir);
  }

  state(): BrowserState {
    const bin = this.binary;
    return {
      available: !!bin,
      ...(bin ? {} : { reason: 'Instale o Google Chrome (ou Chromium, Brave ou Edge) para usar o navegador do DevLand.' }),
      running: !!this.cdp && !this.cdp.isClosed,
      tabs: [...this.tabs.values()].map(({ id, url, title, loading, canBack, canForward }) => ({ id, url, title, loading, canBack, canForward })),
      ...(this.active ? { active: this.active } : {}),
      viewport: { ...this.viewport },
    };
  }

  onState(cb: (s: BrowserState) => void): () => void {
    this.stateCbs.add(cb);
    return () => void this.stateCbs.delete(cb);
  }

  /** Quem vê a tela (o painel aberto). Sem ninguém, o screencast para e o Chrome não gasta desenhando quadros. */
  onFrame(cb: (f: BrowserFrame) => void): () => void {
    this.frameCbs.add(cb);
    void this.syncCast();
    return () => {
      this.frameCbs.delete(cb);
      void this.syncCast();
    };
  }

  onPointer(cb: (p: AgentPointer) => void): () => void {
    this.pointerCbs.add(cb);
    return () => void this.pointerCbs.delete(cb);
  }

  /** Avisa o painel do que o agente fez (x/y ausentes = onde foi a última ação). */
  agentAction(kind: AgentPointer['kind'], at?: { x: number; y: number }, label?: string, id = this.active): void {
    if (!id) return;
    if (at) this.lastPointer = { x: at.x, y: at.y };
    const p: AgentPointer = { tab: id, ...this.lastPointer, kind, ...(label ? { label: label.slice(0, 60) } : {}) };
    for (const cb of this.pointerCbs) cb(p);
  }

  stop(): void {
    // Guarda o processo antes: fechar a conexão chama reset(), que esquece o processo.
    const proc = this.proc;
    this.cdp?.close();
    proc?.kill();
    this.reset();
  }

  // ---- abas ----

  async open(url: string, opts: { newTab?: boolean } = {}): Promise<BrowserTab> {
    const target = normalizeUrl(url);
    const cdp = await this.ensure();
    // A aba em branco com que o Chrome abre pode ainda estar conectando.
    if (this.active && !this.tabs.get(this.active)?.session) await this.waitTab(this.active).catch(() => undefined);
    const cur = this.active ? this.tabs.get(this.active) : undefined;
    // Reaproveita a aba atual se ela está em branco ou se é o mesmo site (o agente reabrindo a prévia).
    if (cur && !opts.newTab && (cur.url === 'about:blank' || cur.url === '' || sameOrigin(cur.url, target))) {
      await this.navigate(cur.id, target);
      return this.pub(cur);
    }
    if (this.tabs.size >= MAX_TABS) throw new BrowserError(429, `limite de ${MAX_TABS} abas`);
    const { targetId } = await cdp.send<{ targetId: string }>('Target.createTarget', { url: 'about:blank' });
    const tab = await this.waitTab(targetId);
    this.activate(tab.id);
    await this.navigate(tab.id, target);
    return this.pub(tab);
  }

  async navigate(id: string, url: string): Promise<void> {
    const tab = this.tab(id);
    const loaded = this.waitLoad(tab, 15_000);
    const r = await this.cdp!.send<{ errorText?: string }>('Page.navigate', { url: normalizeUrl(url) }, tab.session);
    if (r.errorText && r.errorText !== 'net::ERR_ABORTED') throw new BrowserError(502, `não abriu: ${r.errorText}`);
    await loaded;
  }

  async history(id: string, delta: -1 | 1): Promise<void> {
    const tab = this.tab(id);
    const h = await this.cdp!.send<{ currentIndex: number; entries: { id: number }[] }>('Page.getNavigationHistory', {}, tab.session);
    const entry = h.entries[h.currentIndex + delta];
    if (!entry) return;
    const loaded = this.waitLoad(tab, 10_000);
    await this.cdp!.send('Page.navigateToHistoryEntry', { entryId: entry.id }, tab.session);
    await loaded;
  }

  async reload(id: string): Promise<void> {
    const tab = this.tab(id);
    const loaded = this.waitLoad(tab, 15_000);
    await this.cdp!.send('Page.reload', { ignoreCache: true }, tab.session);
    await loaded;
  }

  async close(id: string): Promise<void> {
    this.tab(id);
    await this.cdp!.send('Target.closeTarget', { targetId: id });
  }

  activate(id: string): void {
    this.tab(id);
    this.active = id;
    void this.cdp?.send('Target.activateTarget', { targetId: id }).catch(() => undefined);
    void this.syncCast();
    this.emitState();
  }

  async setViewport(width: number, height: number, mobile = false): Promise<void> {
    this.viewport = { width: clamp(width, 240, 3840), height: clamp(height, 240, 2400), mobile };
    await Promise.all([...this.tabs.values()].map((t) => this.applyViewport(t).catch(() => undefined)));
    // O screencast guarda o tamanho máximo do quadro: recomeça com o novo.
    if (this.casting) {
      const id = this.casting;
      await this.stopCast();
      if (this.tabs.has(id)) await this.startCast(id);
    }
    this.emitState();
  }

  // ---- entrada (a pessoa no painel e o agente) ----

  async mouse(p: { type: 'move' | 'down' | 'up' | 'wheel'; x: number; y: number; button?: 'left' | 'right' | 'middle'; clickCount?: number; deltaX?: number; deltaY?: number; modifiers?: number }, id = this.active): Promise<void> {
    const tab = this.tab(id);
    const type = p.type === 'move' ? 'mouseMoved' : p.type === 'down' ? 'mousePressed' : p.type === 'up' ? 'mouseReleased' : 'mouseWheel';
    await this.cdp!.send('Input.dispatchMouseEvent', {
      type,
      x: p.x,
      y: p.y,
      modifiers: p.modifiers ?? 0,
      ...(p.type === 'wheel' ? { deltaX: p.deltaX ?? 0, deltaY: p.deltaY ?? 0 } : { button: p.type === 'move' ? 'none' : (p.button ?? 'left'), clickCount: p.clickCount ?? 1 }),
    }, tab.session);
  }

  async key(p: { type: 'down' | 'up'; key: string; code?: string; text?: string; keyCode?: number; modifiers?: number }, id = this.active): Promise<void> {
    const tab = this.tab(id);
    const named = NAMED_KEYS[p.key];
    const text = p.type === 'down' ? (p.text ?? (p.key.length === 1 ? p.key : named?.text)) : undefined;
    await this.cdp!.send('Input.dispatchKeyEvent', {
      type: p.type === 'up' ? 'keyUp' : text ? 'keyDown' : 'rawKeyDown',
      key: p.key,
      code: p.code ?? named?.code ?? '',
      windowsVirtualKeyCode: p.keyCode ?? named?.keyCode ?? (p.key.length === 1 ? p.key.toUpperCase().charCodeAt(0) : 0),
      modifiers: p.modifiers ?? 0,
      ...(text ? { text, unmodifiedText: text } : {}),
    }, tab.session);
  }

  async insertText(text: string, id = this.active): Promise<void> {
    const tab = this.tab(id);
    await this.cdp!.send('Input.insertText', { text }, tab.session);
  }

  async press(key: string, id = this.active): Promise<void> {
    await this.key({ type: 'down', key }, id);
    await this.key({ type: 'up', key }, id);
  }

  async click(x: number, y: number, id = this.active): Promise<void> {
    await this.mouse({ type: 'move', x, y }, id);
    await this.mouse({ type: 'down', x, y }, id);
    await this.mouse({ type: 'up', x, y }, id);
  }

  // ---- para os agentes ----

  async screenshot(id = this.active, fullPage = false): Promise<Buffer> {
    const tab = this.tab(id);
    const r = await this.cdp!.send<{ data: string }>('Page.captureScreenshot', { format: 'png', captureBeyondViewport: fullPage }, tab.session);
    return Buffer.from(r.data, 'base64');
  }

  /** Texto visível e elementos clicáveis com o centro na tela (para o agente achar onde clicar). */
  async snapshot(id = this.active): Promise<PageSnapshot> {
    const tab = this.tab(id);
    const r = await this.cdp!.send<{ result: { value?: PageSnapshot }; exceptionDetails?: unknown }>('Runtime.evaluate', { expression: SNAPSHOT_JS, returnByValue: true }, tab.session);
    if (!r.result.value) throw new BrowserError(500, 'não deu para ler a página');
    return r.result.value;
  }

  /** Clica no elemento com esse texto (ou seletor CSS). Devolve onde clicou. */
  async clickOn(p: { text?: string; selector?: string }, id = this.active, before?: (at: { x: number; y: number }) => Promise<void>): Promise<{ x: number; y: number; tag: string; text: string }> {
    const tab = this.tab(id);
    const r = await this.cdp!.send<{ result: { value?: { x: number; y: number; tag: string; text: string } | null } }>('Runtime.evaluate', {
      expression: `(${FIND_JS})(${JSON.stringify(p.text ?? null)}, ${JSON.stringify(p.selector ?? null)})`,
      returnByValue: true,
    }, tab.session);
    const hit = r.result.value;
    if (!hit) throw new BrowserError(404, p.selector ? `nenhum elemento visível com o seletor ${p.selector}` : `nenhum elemento visível com o texto "${p.text}"`);
    await before?.({ x: hit.x, y: hit.y });
    await this.click(hit.x, hit.y, tab.id);
    return hit;
  }

  async evaluate(expression: string, id = this.active): Promise<unknown> {
    const tab = this.tab(id);
    const r = await this.cdp!.send<{ result: { value?: unknown; description?: string }; exceptionDetails?: { text?: string; exception?: { description?: string } } }>('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, tab.session);
    if (r.exceptionDetails) throw new BrowserError(400, r.exceptionDetails.exception?.description ?? r.exceptionDetails.text ?? 'erro no script');
    return r.result.value ?? r.result.description ?? null;
  }

  consoleOf(id = this.active): ConsoleLine[] {
    return [...this.tab(id).console];
  }

  // ---- por dentro ----

  private pub(t: Tab): BrowserTab {
    return { id: t.id, url: t.url, title: t.title, loading: t.loading, canBack: t.canBack, canForward: t.canForward };
  }

  private tab(id: string | undefined): Tab {
    const t = id ? this.tabs.get(id) : undefined;
    if (!t || !t.session || !this.cdp || this.cdp.isClosed) throw new BrowserError(404, 'nenhuma aba aberta no navegador do DevLand');
    return t;
  }

  private ensure(): Promise<Cdp> {
    if (this.cdp && !this.cdp.isClosed) return Promise.resolve(this.cdp);
    if (this.starting) return this.starting;
    const bin = this.binary;
    if (!bin) return Promise.reject(new BrowserError(503, this.state().reason ?? 'navegador indisponível'));
    this.starting = (async () => {
      const { proc, wsUrl } = await launchBrowser(bin, this.opts.profileDir, this.opts.runAs);
      this.proc = proc;
      proc.once('exit', () => {
        if (this.proc === proc) this.reset();
      });
      const cdp = await Cdp.connect(wsUrl);
      this.cdp = cdp;
      cdp.on((m, p, s) => this.onEvent(m, p, s));
      cdp.onClose = () => {
        if (this.cdp === cdp) this.reset();
      };
      await cdp.send('Target.setDiscoverTargets', { discover: true });
      this.opts.log?.(`Navegador do DevLand aberto (${bin}).`);
      return cdp;
    })().finally(() => {
      this.starting = undefined;
    });
    return this.starting;
  }

  private reset(): void {
    this.cdp = undefined;
    this.proc = undefined;
    this.tabs.clear();
    this.active = undefined;
    this.casting = undefined;
    this.emitState();
  }

  private waitTab(id: string, timeoutMs = 10_000): Promise<Tab> {
    return new Promise((resolve, reject) => {
      const started = Date.now();
      const poll = () => {
        const t = this.tabs.get(id);
        if (t?.session) return resolve(t);
        if (Date.now() - started > timeoutMs) return reject(new BrowserError(504, 'a aba nova não abriu'));
        setTimeout(poll, 50);
      };
      poll();
    });
  }

  private waitLoad(tab: Tab, timeoutMs: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(done, timeoutMs);
      function done() {
        clearTimeout(timer);
        if (tab.loaded === done) tab.loaded = undefined;
        resolve();
      }
      tab.loaded = done;
    });
  }

  private onEvent(method: string, p: Record<string, unknown>, session?: string): void {
    if (method === 'Target.targetCreated' || method === 'Target.targetInfoChanged') {
      const info = p.targetInfo as { targetId: string; type: string; url: string; title: string; attached?: boolean };
      if (info.type !== 'page') return;
      let tab = this.tabs.get(info.targetId);
      if (!tab) {
        tab = { id: info.targetId, url: info.url, title: info.title, loading: false, canBack: false, canForward: false, console: [] };
        this.tabs.set(tab.id, tab);
        void this.attach(tab);
        if (!this.active) this.active = tab.id;
      } else {
        tab.url = info.url;
        tab.title = info.title || info.url;
        void this.refreshHistory(tab);
      }
      this.emitState();
      return;
    }
    if (method === 'Target.targetDestroyed') {
      const id = p.targetId as string;
      if (!this.tabs.delete(id)) return;
      if (this.casting === id) this.casting = undefined;
      if (this.active === id) this.active = [...this.tabs.keys()].pop();
      void this.syncCast();
      this.emitState();
      return;
    }
    const tab = session ? [...this.tabs.values()].find((t) => t.session === session) : undefined;
    if (!tab) return;
    switch (method) {
      case 'Page.screencastFrame': {
        const meta = p.metadata as { deviceWidth: number; deviceHeight: number };
        void this.cdp?.send('Page.screencastFrameAck', { sessionId: p.sessionId }, session).catch(() => undefined);
        const frame: BrowserFrame = { tab: tab.id, data: p.data as string, width: Math.round(meta.deviceWidth), height: Math.round(meta.deviceHeight) };
        for (const cb of this.frameCbs) cb(frame);
        break;
      }
      case 'Page.frameStartedLoading':
        tab.loading = true;
        this.emitState();
        break;
      case 'Page.loadEventFired':
      case 'Page.frameStoppedLoading':
        tab.loading = false;
        tab.loaded?.();
        void this.refreshHistory(tab);
        this.emitState();
        break;
      case 'Runtime.consoleAPICalled': {
        const args = (p.args as { value?: unknown; description?: string }[]) ?? [];
        this.pushConsole(tab, String(p.type ?? 'log'), args.map((a) => (a.value !== undefined ? (typeof a.value === 'string' ? a.value : JSON.stringify(a.value)) : (a.description ?? ''))).join(' '));
        break;
      }
      case 'Runtime.exceptionThrown': {
        const d = p.exceptionDetails as { text?: string; exception?: { description?: string } };
        this.pushConsole(tab, 'error', d.exception?.description ?? d.text ?? 'erro');
        break;
      }
      case 'Log.entryAdded': {
        const e = p.entry as { level: string; text: string; url?: string };
        this.pushConsole(tab, e.level, e.url ? `${e.text} (${e.url})` : e.text);
        break;
      }
    }
  }

  private pushConsole(tab: Tab, level: string, text: string): void {
    tab.console.push({ at: Date.now(), level, text: text.slice(0, 2000) });
    if (tab.console.length > CONSOLE_KEEP) tab.console.splice(0, tab.console.length - CONSOLE_KEEP);
  }

  private async attach(tab: Tab): Promise<void> {
    const cdp = this.cdp;
    if (!cdp) return;
    try {
      const { sessionId } = await cdp.send<{ sessionId: string }>('Target.attachToTarget', { targetId: tab.id, flatten: true });
      tab.session = sessionId;
      await Promise.all([cdp.send('Page.enable', {}, sessionId), cdp.send('Runtime.enable', {}, sessionId), cdp.send('Log.enable', {}, sessionId)]);
      await this.applyViewport(tab);
      void this.syncCast();
    } catch {
      // aba fechou enquanto conectava
    }
  }

  private applyViewport(tab: Tab): Promise<unknown> {
    if (!tab.session || !this.cdp) return Promise.resolve();
    const v = this.viewport;
    return this.cdp.send('Emulation.setDeviceMetricsOverride', { width: v.width, height: v.height, deviceScaleFactor: 1, mobile: v.mobile }, tab.session);
  }

  private async refreshHistory(tab: Tab): Promise<void> {
    if (!tab.session || !this.cdp) return;
    try {
      const h = await this.cdp.send<{ currentIndex: number; entries: unknown[] }>('Page.getNavigationHistory', {}, tab.session);
      const back = h.currentIndex > 0;
      const fwd = h.currentIndex < h.entries.length - 1;
      if (back !== tab.canBack || fwd !== tab.canForward) {
        tab.canBack = back;
        tab.canForward = fwd;
        this.emitState();
      }
    } catch {
      // aba fechando
    }
  }

  private async syncCast(): Promise<void> {
    const want = this.frameCbs.size > 0 && this.active && this.tabs.get(this.active)?.session ? this.active : undefined;
    if (want === this.casting) return;
    await this.stopCast();
    if (want) await this.startCast(want);
  }

  private async startCast(id: string): Promise<void> {
    const tab = this.tabs.get(id);
    if (!tab?.session || !this.cdp) return;
    this.casting = id;
    const v = this.viewport;
    await this.cdp.send('Page.startScreencast', { format: 'jpeg', quality: 75, maxWidth: v.width, maxHeight: v.height, everyNthFrame: 1 }, tab.session).catch(() => {
      if (this.casting === id) this.casting = undefined;
    });
  }

  private async stopCast(): Promise<void> {
    const id = this.casting;
    this.casting = undefined;
    const tab = id ? this.tabs.get(id) : undefined;
    if (tab?.session && this.cdp && !this.cdp.isClosed) await this.cdp.send('Page.stopScreencast', {}, tab.session).catch(() => undefined);
  }

  private emitState(): void {
    if (this.stateTimer) return;
    this.stateTimer = setTimeout(() => {
      this.stateTimer = null;
      const s = this.state();
      for (const cb of this.stateCbs) cb(s);
    }, 30);
  }
}

/** "localhost:3000", "fsresumo.localhost:3121/x", "exemplo.com" -> URL completa; o resto passa como está. */
export function normalizeUrl(raw: string): string {
  const s = raw.trim();
  if (!s) throw new BrowserError(400, 'endereço vazio');
  if (/^(https?|about|data|file):/i.test(s)) return s;
  if (/^\d{2,5}(\/.*)?$/.test(s)) return `http://localhost:${s}`;
  const local = /^(localhost|127\.0\.0\.1|\[::1\]|[\w.-]+\.localhost)(:\d+)?([/?#].*)?$/i.test(s);
  return `${local ? 'http' : 'https'}://${s}`;
}

function sameOrigin(a: string, b: string): boolean {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return false;
  }
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(Number.isFinite(n) ? n : min)));
}

const NAMED_KEYS: Record<string, { code: string; keyCode: number; text?: string }> = {
  Enter: { code: 'Enter', keyCode: 13, text: '\r' },
  Tab: { code: 'Tab', keyCode: 9 },
  Backspace: { code: 'Backspace', keyCode: 8 },
  Delete: { code: 'Delete', keyCode: 46 },
  Escape: { code: 'Escape', keyCode: 27 },
  ArrowUp: { code: 'ArrowUp', keyCode: 38 },
  ArrowDown: { code: 'ArrowDown', keyCode: 40 },
  ArrowLeft: { code: 'ArrowLeft', keyCode: 37 },
  ArrowRight: { code: 'ArrowRight', keyCode: 39 },
  Home: { code: 'Home', keyCode: 36 },
  End: { code: 'End', keyCode: 35 },
  PageUp: { code: 'PageUp', keyCode: 33 },
  PageDown: { code: 'PageDown', keyCode: 34 },
  ' ': { code: 'Space', keyCode: 32, text: ' ' },
};

const VISIBLE_JS = `function vis(el){const r=el.getBoundingClientRect();if(r.width<1||r.height<1)return null;const s=getComputedStyle(el);if(s.visibility==='hidden'||s.display==='none'||+s.opacity===0)return null;const x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);if(x<0||y<0||x>innerWidth||y>innerHeight)return null;return {x,y}}
function label(el){return (el.innerText||el.value||el.getAttribute('aria-label')||el.getAttribute('placeholder')||el.getAttribute('title')||el.getAttribute('alt')||'').replace(/\\s+/g,' ').trim().slice(0,120)}`;

const SNAPSHOT_JS = `(()=>{${VISIBLE_JS}
const sel='a[href],button,input,textarea,select,summary,[role=button],[role=link],[role=tab],[role=menuitem],[role=checkbox],[onclick],[contenteditable=true]';
const out=[];let i=0;for(const el of document.querySelectorAll(sel)){const p=vis(el);if(!p)continue;out.push({i:i++,tag:el.tagName.toLowerCase(),role:el.getAttribute('role')||undefined,text:label(el),x:p.x,y:p.y,href:el.getAttribute('href')||undefined,type:el.getAttribute('type')||undefined});if(out.length>=150)break}
return {url:location.href,title:document.title,text:(document.body?document.body.innerText:'').replace(/\\n{3,}/g,'\\n\\n').slice(0,6000),elements:out}})()`;

const FIND_JS = `function(text,selector){${VISIBLE_JS}
let cands=[];if(selector){cands=[...document.querySelectorAll(selector)]}else{const t=String(text).toLowerCase().trim();const all=[...document.querySelectorAll('a,button,input,textarea,select,summary,label,[role],[onclick],h1,h2,h3,li,span,div,p,td')];
const exact=all.filter(el=>label(el).toLowerCase()===t);const part=all.filter(el=>label(el).toLowerCase().includes(t));cands=exact.length?exact:part;cands.sort((a,b)=>label(a).length-label(b).length)}
for(const el of cands){el.scrollIntoView({block:'center',inline:'center'});const p=vis(el);if(p)return {x:p.x,y:p.y,tag:el.tagName.toLowerCase(),text:label(el)}}return null}`;
