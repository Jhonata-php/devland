// Rotas do navegador do DevLand (server/browser/service.ts). Mesma trava do terminal interativo: só pelo próprio
// computador (o navegador abre qualquer site e roda scripts nele). O painel usa o stream (abas + tela ao vivo) e manda
// mouse/teclado; os agentes usam as mesmas rotas por curl (ver a skill devland-browser do plugin).
//
//   GET  /api/browser                    estado (abas, aba ativa, tamanho da tela, se há navegador)
//   GET  /api/browser/stream             SSE: "state" e "frame" (JPEG em base64) da aba ativa
//   POST /api/browser/open               {url} | {port} | {folder} (sobe o npm run dev da pasta), {newTab?}
//   POST /api/browser/tabs/:id/<ação>    navigate {url} | back | forward | reload | close | activate
//   POST /api/browser/input              {kind: mouse|key|text, ...} na aba ativa
//   POST /api/browser/viewport           {width, height, mobile?}
//   GET  /api/browser/screenshot         PNG da aba ativa (?full=1 para a página inteira)
//   GET  /api/browser/snapshot           texto visível e elementos clicáveis com as coordenadas
//   POST /api/browser/click              {x, y} | {text} | {selector}
//   POST /api/browser/type               {text, selector?, submit?}
//   POST /api/browser/key                {key} (Enter, Tab, Escape, ArrowDown...)
//   POST /api/browser/scroll             {dy, dx?}
//   POST /api/browser/eval               {js}
//   GET  /api/browser/console            últimas linhas do console da aba ativa
import type { IncomingMessage, ServerResponse } from 'node:http';
import { BrowserError, type BrowserService } from '../browser/service';
import type { DevRunner } from '../preview/devrun';
import { tr } from '../../shared/i18n';
import { HttpError, readJson, sendJson } from './app';
import { frame } from './sse';
import { ptyRequestProblem } from './pty';

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

const TAB_ROUTE = /^\/api\/browser\/tabs\/([^/]+)\/(navigate|back|forward|reload|close|activate)$/;

export interface BrowserRouteDeps {
  browser: BrowserService;
  devRunner?: DevRunner;
  /** Avisa as páginas para abrir o painel do navegador (o agente abriu uma página). */
  onOpened?: () => void;
  /** Cloud: libera a porta com login para quem tem a permissão "terminal". */
  remoteOk?: (req: IncomingMessage) => boolean;
}

function num(v: unknown, name: string): number {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new HttpError(400, tr('{0} inválido', [name]));
  return n;
}

export function createBrowserRoutes(deps: BrowserRouteDeps): (req: IncomingMessage, res: ServerResponse, path: string) => void {
  const { browser } = deps;
  const fail = (res: ServerResponse, err: unknown) => {
    if (res.headersSent) return void res.destroy();
    if (err instanceof HttpError || err instanceof BrowserError) sendJson(res, err.status, { error: err.message });
    else sendJson(res, 500, { error: err instanceof Error ? err.message : tr('erro interno') });
  };
  const body = async (req: IncomingMessage) => ((await readJson(req)) ?? {}) as Record<string, unknown>;
  const settle = () => new Promise((r) => setTimeout(r, 350));

  const stream = (req: IncomingMessage, res: ServerResponse) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write(frame('state', browser.state()));
    let busy = false;
    let pending: Parameters<Parameters<BrowserService['onFrame']>[0]>[0] | undefined;
    // Rede lenta: guarda só o quadro mais novo enquanto o anterior não saiu.
    const push = (f: typeof pending) => {
      if (!f) return;
      if (busy) {
        pending = f;
        return;
      }
      busy = !res.write(frame('frame', f));
      if (busy) res.once('drain', () => {
        busy = false;
        const next = pending;
        pending = undefined;
        push(next);
      });
    };
    const offState = browser.onState((s) => res.write(frame('state', s)));
    const offFrame = browser.onFrame(push);
    const offPointer = browser.onPointer((p) => res.write(frame('pointer', p)));
    const ping = setInterval(() => res.write(': ping\n\n'), 20_000);
    const done = () => {
      clearInterval(ping);
      offState();
      offFrame();
      offPointer();
    };
    req.on('close', done);
    res.on('error', done);
  };

  const handle = async (req: IncomingMessage, res: ServerResponse, path: string) => {
    const problem = ptyRequestProblem(req, deps.remoteOk);
    if (problem) throw new HttpError(403, tr('o navegador do DevLand só pode ser usado no próprio computador'));
    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', 'http://x');
    const tabParam = url.searchParams.get('tab') ?? undefined;

    if (path === '/api/browser' && method === 'GET') return sendJson(res, 200, browser.state());
    if (path === '/api/browser/stream' && method === 'GET') return stream(req, res);
    if (path === '/api/browser/screenshot' && method === 'GET') {
      const png = await browser.screenshot(tabParam ?? browser.state().active, url.searchParams.get('full') === '1');
      res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store', 'Content-Length': png.length });
      return res.end(png);
    }
    if (path === '/api/browser/snapshot' && method === 'GET') return sendJson(res, 200, await browser.snapshot(tabParam ?? browser.state().active));
    if (path === '/api/browser/console' && method === 'GET') return sendJson(res, 200, { lines: browser.consoleOf(tabParam ?? browser.state().active) });
    if (method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return sendJson(res, 405, { error: tr('método não permitido') });
    }
    const b = await body(req);
    const tab = typeof b.tab === 'string' ? b.tab : (tabParam ?? browser.state().active);

    const tabAction = TAB_ROUTE.exec(path);
    if (tabAction) {
      const id = decodeURIComponent(tabAction[1]!);
      const act = tabAction[2];
      if (act === 'navigate') await browser.navigate(id, String(b.url ?? ''));
      else if (act === 'back') await browser.history(id, -1);
      else if (act === 'forward') await browser.history(id, 1);
      else if (act === 'reload') await browser.reload(id);
      else if (act === 'close') await browser.close(id);
      else browser.activate(id);
      return sendJson(res, 200, browser.state());
    }

    switch (path) {
      case '/api/browser/open': {
        let target = typeof b.url === 'string' ? b.url : '';
        if (!target && b.port !== undefined) target = `http://localhost:${num(b.port, 'porta')}`;
        if (!target && typeof b.folder === 'string' && b.folder) {
          if (!deps.devRunner) throw new HttpError(503, tr('prévia ao vivo desligada'));
          const run = await deps.devRunner.start(b.folder);
          target = `http://localhost:${run.port}`;
        }
        if (!target) throw new HttpError(400, tr('diga o endereço (url), a porta (port) ou a pasta do projeto (folder)'));
        const opened = await browser.open(target, { newTab: b.newTab === true });
        deps.onOpened?.();
        return sendJson(res, 200, { ok: true, tab: opened });
      }
      case '/api/browser/input': {
        const kind = b.kind;
        if (kind === 'mouse') {
          const type = b.type as 'move' | 'down' | 'up' | 'wheel';
          if (!['move', 'down', 'up', 'wheel'].includes(type)) throw new HttpError(400, tr('tipo de evento inválido'));
          await browser.mouse({ type, x: num(b.x, 'x'), y: num(b.y, 'y'), button: (b.button as 'left') ?? 'left', clickCount: Number(b.clickCount ?? 1), deltaX: Number(b.deltaX ?? 0), deltaY: Number(b.deltaY ?? 0), modifiers: Number(b.modifiers ?? 0) }, tab);
        } else if (kind === 'key') {
          await browser.key({ type: b.type === 'up' ? 'up' : 'down', key: String(b.key ?? ''), code: typeof b.code === 'string' ? b.code : undefined, keyCode: b.keyCode !== undefined ? Number(b.keyCode) : undefined, modifiers: Number(b.modifiers ?? 0), text: typeof b.text === 'string' ? b.text : undefined }, tab);
        } else if (kind === 'text') await browser.insertText(String(b.text ?? ''), tab);
        else throw new HttpError(400, tr('tipo de evento inválido'));
        res.writeHead(204, { 'Cache-Control': 'no-store' });
        return res.end();
      }
      case '/api/browser/viewport':
        await browser.setViewport(num(b.width, 'width'), num(b.height, 'height'), b.mobile === true);
        return sendJson(res, 200, browser.state());
      case '/api/browser/click': {
        if (b.x !== undefined && b.y !== undefined) {
          const at = { x: num(b.x, 'x'), y: num(b.y, 'y') };
          // O cursor do agente anda até o ponto antes do clique (a pessoa vê para onde ele vai).
          browser.agentAction('move', at, undefined, tab);
          await pause(280);
          browser.agentAction('click', at, undefined, tab);
          await browser.click(at.x, at.y, tab);
          await settle();
          return sendJson(res, 200, { ok: true, x: Number(b.x), y: Number(b.y), url: browser.state().tabs.find((t) => t.id === tab)?.url });
        }
        const hit = await browser.clickOn({ text: typeof b.text === 'string' ? b.text : undefined, selector: typeof b.selector === 'string' ? b.selector : undefined }, tab, async (at) => {
          browser.agentAction('move', at, undefined, tab);
          await pause(280);
          browser.agentAction('click', at, typeof b.text === 'string' ? b.text : undefined, tab);
        });
        await settle();
        return sendJson(res, 200, { ok: true, ...hit, url: browser.state().tabs.find((t) => t.id === tab)?.url });
      }
      case '/api/browser/type': {
        if (typeof b.selector === 'string' && b.selector)
          await browser.clickOn({ selector: b.selector }, tab, async (at) => {
            browser.agentAction('move', at, undefined, tab);
            await pause(280);
            browser.agentAction('click', at, undefined, tab);
          });
        browser.agentAction('type', undefined, String(b.text ?? ''), tab);
        await browser.insertText(String(b.text ?? ''), tab);
        if (b.submit === true) await browser.press('Enter', tab);
        await settle();
        return sendJson(res, 200, { ok: true });
      }
      case '/api/browser/key':
        browser.agentAction('key', undefined, String(b.key ?? ''), tab);
        await browser.press(String(b.key ?? ''), tab);
        await settle();
        return sendJson(res, 200, { ok: true });
      case '/api/browser/scroll': {
        const v = browser.state().viewport;
        browser.agentAction('scroll', { x: Math.round(v.width / 2), y: Math.round(v.height / 2) }, undefined, tab);
        await browser.mouse({ type: 'wheel', x: Math.round(v.width / 2), y: Math.round(v.height / 2), deltaX: Number(b.dx ?? 0), deltaY: Number(b.dy ?? 600) }, tab);
        await settle();
        return sendJson(res, 200, { ok: true });
      }
      case '/api/browser/eval':
        return sendJson(res, 200, { value: await browser.evaluate(String(b.js ?? ''), tab) });
      default:
        throw new HttpError(404, tr('rota desconhecida'));
    }
  };

  return (req, res, path) => {
    handle(req, res, path).catch((err) => fail(res, err));
  };
}
