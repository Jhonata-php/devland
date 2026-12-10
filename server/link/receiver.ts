// Ligação com um computador (lado da nuvem): o DevLand de um computador (server/link/uplink.ts) manda o que os
// agentes de lá fazem para POST /api/link/events, e eles aparecem aqui como agentes externos (sources/external/), um
// por conta do computador ("Mac · Conta D").
//
// - A rota não usa o login da página: vale a chave da ligação no cabeçalho `Authorization: Bearer <chave>`, conferida
//   em tempo constante. A chave vem de DEVLAND_LINK_TOKEN ou é sorteada uma vez e guardada em <dataDir>/link-token
//   (modo 600); o admin a vê em Contas → "Seu computador" e pode trocá-la (a antiga deixa de valer na hora).
// - Corpo: {events: ExternalEvent[]} (no máximo MAX_EVENTS), cada um validado como em POST /api/external/events. Só
//   ferramentas que começam com "pc-" (as que o uplink cria): a ligação não se passa por outra fonte.
// - Resposta: {ok: true, applied, errors: [{i, error}]}. Um evento ruim não derruba o lote.
import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { HttpError, readJson, sendJson } from '../http/app';
import { safeEqual } from '../http/remote';
import { parseExternalEvent } from '../external/http';
import type { ExternalLive } from '../sources/external/source';
import { tr } from '../../shared/i18n';

export const LINK_PATH = '/api/link/events';
export const LINK_TOOL_PREFIX = 'pc-';
export const MAX_EVENTS = 300;
const MAX_BODY = 2 * 1024 * 1024;

/** Guarda da chave da ligação: a do ambiente ou a do arquivo (sorteada na primeira vez). */
export class LinkToken {
  private value: string;
  private readonly file: string;

  constructor(dataDir: string, private readonly fromEnv?: string) {
    this.file = join(dataDir, 'link-token');
    this.value = fromEnv?.trim() || this.load();
  }

  get(): string {
    return this.value;
  }

  /** Sorteia outra chave (só a do arquivo; com DEVLAND_LINK_TOKEN, quem manda é o ambiente). */
  rotate(): string {
    if (this.fromEnv?.trim()) throw new HttpError(409, tr('a chave vem de DEVLAND_LINK_TOKEN: troque no ambiente do servidor'));
    this.value = this.save(fresh());
    return this.value;
  }

  private load(): string {
    try {
      if (existsSync(this.file)) {
        const v = readFileSync(this.file, 'utf8').trim();
        if (v.length >= 24) return v;
      }
    } catch {
      // ilegível: sorteia outra
    }
    return this.save(fresh());
  }

  private save(v: string): string {
    writeFileSync(this.file, `${v}\n`, { mode: 0o600 });
    chmodSync(this.file, 0o600);
    return v;
  }
}

function fresh(): string {
  return `dl_${randomBytes(24).toString('base64url')}`;
}

function bearer(req: IncomingMessage): string {
  const h = req.headers.authorization;
  const m = typeof h === 'string' ? /^Bearer\s+(\S+)$/i.exec(h.trim()) : null;
  return m?.[1] ?? '';
}

/** Rota da ligação; true quando a requisição era dela (e já respondeu). */
export function createLinkReceiver(deps: { token: () => string; live: ExternalLive }): (req: IncomingMessage, res: ServerResponse, url: URL) => boolean {
  return (req, res, url) => {
    if (url.pathname !== LINK_PATH) return false;
    if (req.method !== 'POST') {
      req.resume();
      sendJson(res, 405, { error: tr('método não permitido') });
      return true;
    }
    const got = bearer(req);
    if (!got || !safeEqual(got, deps.token())) {
      req.resume();
      sendJson(res, 401, { error: tr('chave da ligação inválida') });
      return true;
    }
    readJson(req, MAX_BODY)
      .then((body) => {
        const list = (body as { events?: unknown } | null)?.events;
        if (!Array.isArray(list)) throw new HttpError(400, tr('esperado {events: [...]}'));
        if (list.length > MAX_EVENTS) throw new HttpError(413, tr('no máximo {0} eventos por envio', [MAX_EVENTS]));
        let applied = 0;
        const errors: { i: number; error: string }[] = [];
        list.forEach((raw, i) => {
          try {
            const ev = parseExternalEvent(raw);
            if (!ev.tool.startsWith(LINK_TOOL_PREFIX)) throw new HttpError(400, tr('a ligação só aceita ferramentas que começam com {0}', [LINK_TOOL_PREFIX]));
            const r = deps.live.applyEvent(ev);
            if (r.ok) applied++;
            else errors.push({ i, error: r.error });
          } catch (err) {
            errors.push({ i, error: err instanceof Error ? err.message : String(err) });
          }
        });
        sendJson(res, 200, { ok: true, applied, errors: errors.slice(0, 20) });
      })
      .catch((err) => {
        if (res.headersSent) return void res.destroy();
        if (err instanceof HttpError) sendJson(res, err.status, { error: err.message });
        else sendJson(res, 500, { error: tr('erro interno') });
      });
    return true;
  };
}
