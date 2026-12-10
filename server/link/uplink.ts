// Ligação com a nuvem (lado do computador): manda para outro DevLand (o da nuvem, ex.: https://devland.exemplo.com) o
// que os agentes deste computador estão fazendo, para acompanhar tudo de um lugar só. Lá eles aparecem como agentes
// externos, um grupo por conta daqui ("Mac · Conta D"); o lado de lá está em server/link/receiver.ts.
//
// Ligado com DEVLAND_LINK_URL e DEVLAND_LINK_TOKEN (npm run link:setup grava os dois). O que sai, por agente principal
// (Claude Code e Codex; os externos daqui não, para não fazer eco):
//   start     ao aparecer e a cada HEARTBEAT_MS (mantém o agente lá; o DevLand de lá tira quem some por 30 min)
//   prompt    cada instrução nova (o texto, com os segredos mascarados lá)
//   activity  cada atividade nova (tipo, texto curto e detalhe: comando, arquivo...)
//   waiting   precisa de você (o motivo); idle: terminou o turno; end: a sessão fechou
// Todo evento leva a pasta (cwd), o título e o modelo: se o DevLand de lá reiniciar, o próximo evento recria o agente.
// Os envios saem em lote (no máximo a cada SEND_MS); falhou, o lote fica na fila (até MAX_QUEUE) e vai de novo depois.
import { hostname } from 'node:os';
import type { AgentInfo, OfficeSnapshot } from '../../shared/types';
import { errMsg, log } from '../log';
import { tr } from '../../shared/i18n';

export const LINK_PREFIX = 'pc-';
const SEND_MS = 2_000;
const HEARTBEAT_MS = 2 * 60_000;
const MAX_BATCH = 250;
const MAX_QUEUE = 3_000;
const SEEN_MAX = 400;
const FIRST_RECENT = 8;

export interface LinkEvent {
  tool: string;
  toolLabel: string;
  session: string;
  event: 'start' | 'prompt' | 'activity' | 'waiting' | 'idle' | 'end';
  cwd: string;
  title?: string;
  model?: string;
  text?: string;
  detail?: string;
  kind?: string;
}

interface Tracked {
  tool: string;
  toolLabel: string;
  cwd: string;
  status: AgentInfo['status'];
  waitingFor?: string;
  seen: string[];
  seenSet: Set<string>;
  beatAt: number;
  title?: string;
  model?: string;
}

export interface LinkUplinkOptions {
  url: string;
  token: string;
  /** Nome do computador lá ("Mac"); padrão: o hostname. */
  machine?: string;
  snapshot: () => OfficeSnapshot;
  fetch?: typeof fetch;
  now?: () => number;
}

/** "Mac do Jhonata" -> "mac-do-jhonata" (letras, números e hífen). */
export function slug(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Nome curto do computador a partir do hostname ("Jhonatas-MacBook-Pro.local" -> "Jhonatas-MacBook-Pro"). */
export function defaultMachine(): string {
  return hostname().replace(/\.local$/i, '').slice(0, 24) || 'PC';
}

/** O que muda de um retrato do escritório para o seguinte, em eventos da ligação. */
export class LinkDiff {
  private readonly agents = new Map<string, Tracked>();
  private readonly machineSlug: string;

  constructor(private readonly machine: string) {
    this.machineSlug = slug(machine).slice(0, 14) || 'pc';
  }

  toolOf(account: string): string {
    return `${LINK_PREFIX}${this.machineSlug}-${slug(account).slice(0, 14) || 'conta'}`.slice(0, 32).replace(/-+$/, '');
  }

  events(snap: OfficeSnapshot, now: number): LinkEvent[] {
    const out: LinkEvent[] = [];
    const rooms = new Map(snap.rooms.map((r) => [r.id, r.path]));
    const accounts = new Map(snap.accounts.map((a) => [a.id, a.name]));
    const present = new Set<string>();
    for (const a of snap.agents) {
      if (a.kind !== 'main' || a.provider === 'external' || a.status === 'offline' || a.status === 'done') continue;
      const key = `${a.account}:${a.sessionId}`;
      present.add(key);
      let t = this.agents.get(key);
      const base = (): Omit<LinkEvent, 'event'> => ({
        tool: t!.tool,
        toolLabel: t!.toolLabel,
        session: a.sessionId,
        cwd: t!.cwd,
        ...(a.title ? { title: a.title.slice(0, 500) } : {}),
        ...(a.model ? { model: a.model.slice(0, 100) } : {}),
      });
      if (!t) {
        t = {
          tool: this.toolOf(a.account),
          toolLabel: `${this.machine} · ${accounts.get(a.account) ?? a.account}`.slice(0, 40),
          cwd: rooms.get(a.roomId) ?? a.roomId,
          status: 'idle',
          seen: [],
          seenSet: new Set(),
          beatAt: now,
        };
        this.agents.set(key, t);
        out.push({ ...base(), event: 'start' });
        // Chegou agora (ou este DevLand acabou de subir): só as últimas atividades vão, o resto já é passado.
        for (const act of a.recent.slice(0, -FIRST_RECENT)) {
          t.seenSet.add(act.id);
          t.seen.push(act.id);
        }
      } else if (now - t.beatAt >= HEARTBEAT_MS || a.title !== t.title || a.model !== t.model) {
        t.beatAt = now;
        out.push({ ...base(), event: 'start' });
      }
      t.title = a.title;
      t.model = a.model;
      for (const act of a.recent) {
        if (t.seenSet.has(act.id)) continue;
        t.seenSet.add(act.id);
        t.seen.push(act.id);
        if (t.seen.length > SEEN_MAX) t.seenSet.delete(t.seen.shift()!);
        if (act.kind === 'prompt') out.push({ ...base(), event: 'prompt', text: (act.detail || act.text).slice(0, 4_000) });
        else out.push({ ...base(), event: 'activity', kind: act.kind, text: act.text.slice(0, 4_000), ...(act.detail ? { detail: act.detail.slice(0, 4_000) } : {}) });
      }
      const status = a.status === 'shell' ? 'working' : a.status;
      if (status === 'waiting' && (t.status !== 'waiting' || t.waitingFor !== a.waitingFor)) {
        out.push({ ...base(), event: 'waiting', ...(a.waitingFor ? { text: a.waitingFor.slice(0, 4_000) } : {}) });
      } else if (status === 'idle' && t.status !== 'idle') {
        out.push({ ...base(), event: 'idle' });
      }
      t.status = status;
      t.waitingFor = a.waitingFor;
    }
    for (const [key, t] of this.agents) {
      if (present.has(key)) continue;
      out.push({ tool: t.tool, toolLabel: t.toolLabel, session: key.slice(key.indexOf(':') + 1), cwd: t.cwd, event: 'end' });
      this.agents.delete(key);
    }
    return out;
  }
}

export class LinkUplink {
  private readonly diff: LinkDiff;
  private readonly queue: LinkEvent[] = [];
  private readonly fetchFn: typeof fetch;
  private readonly now: () => number;
  private timer: ReturnType<typeof setInterval> | null = null;
  private sending = false;
  private failing = false;
  private retryAt = 0;
  private backoff = SEND_MS;
  private readonly endpoint: string;
  private readonly origin: string;

  constructor(private readonly opts: LinkUplinkOptions) {
    this.diff = new LinkDiff(opts.machine?.trim() || defaultMachine());
    this.fetchFn = opts.fetch ?? fetch;
    this.now = opts.now ?? Date.now;
    const u = new URL(opts.url);
    this.origin = u.origin;
    this.endpoint = `${u.origin}/api/link/events`;
  }

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => void this.tick(), SEND_MS);
    this.timer.unref?.();
    void this.tick();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Lê o escritório, enfileira o que mudou e manda a fila (um envio por vez). */
  async tick(): Promise<void> {
    const now = this.now();
    this.queue.push(...this.diff.events(this.opts.snapshot(), now));
    if (this.queue.length > MAX_QUEUE) this.queue.splice(0, this.queue.length - MAX_QUEUE);
    if (this.sending || !this.queue.length || now < this.retryAt) return;
    this.sending = true;
    try {
      while (this.queue.length) {
        const batch = this.queue.slice(0, MAX_BATCH);
        const r = await this.fetchFn(this.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.opts.token}`, Origin: this.origin },
          body: JSON.stringify({ events: batch }),
          signal: AbortSignal.timeout(15_000),
        });
        if (!r.ok) {
          const body = (await r.json().catch(() => ({}))) as { error?: string };
          throw new Error(`${r.status} ${body.error ?? ''}`.trim());
        }
        this.queue.splice(0, batch.length);
      }
      if (this.failing) log.info(tr('Ligação com {0}: enviando de novo.', [this.origin]));
      this.failing = false;
      this.backoff = SEND_MS;
    } catch (err) {
      if (!this.failing) log.warn(tr('Ligação com {0}: o envio falhou ({1}); tentando de novo.', [this.origin, errMsg(err)]));
      this.failing = true;
      this.backoff = Math.min(this.backoff * 2, 60_000);
      this.retryAt = this.now() + this.backoff;
    } finally {
      this.sending = false;
    }
  }
}
