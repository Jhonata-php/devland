// Conversas (celular): os agentes como uma lista de conversas, como num app de mensagens. Tocar em uma abre o histórico
// em balões (o que você pediu à direita, o que o agente respondeu à esquerda, avisos no meio, ferramentas em linhas
// discretas) com a caixa de resposta embaixo. Usa o mesmo stream do terminal do agente (GET /api/agents/:id/terminal) e a
// mesma caixa de mensagem (ui/composer.ts), então não precisa abrir gaveta nem terminal.
import { ROLES } from '../../../shared/roles';
import { funcChip, roleLabel, roleOf } from './roles';
import type { AgentInfo, RoomInfo, TerminalEntry } from '../../../shared/types';
import { tr } from '../../../shared/i18n';
import { actionLook } from './chat-actions';
import { sendPtyInput } from './ptyapi';
import type { UiComponent, UiContext } from './context';
import { PermissionCard } from './permission';
import { MessageComposer } from './composer';
import { ChatTools, type ChatToolsHooks } from './chat-tools';
import { createAvatar } from './avatar';
import { h, setHidden, setText } from './dom';
import { relativeTime } from './format';
import { renderMarkdown } from './markdown';
import { activityFallback, isPresent, statusLabel } from './model';
import { diffLineKind, parseAppend, parseInit, showToolInput, terminalUrl } from './terminal';

/** EventSource.CLOSED (como no terminal). */
const ES_CLOSED = 2;
/** Agente recém-criado: tenta abrir a conversa de novo a cada 2 s por até 30 s. */
const RETRIES = 15;
const RETRY_MS = 2_000;
const MAX_ENTRIES = 400;

/**
 * Sessão que acabou sem fazer nada (nenhuma ferramenta, nenhum título, parada ou encerrada): sobra de agente automático ou de
 * reimplantação, que só poluía a lista.
 */
const isEmptySession = (a: AgentInfo): boolean =>
  !a.title && !!a.stats && a.stats.toolCalls === 0 && (a.status === 'offline' || a.status === 'idle' || a.status === 'done');

/**
 * Conversas principais (não subagentes), a mais recente primeiro. A mesma conversa (conta + sessão) aparece uma vez só: depois
 * de uma reimplantação ela volta num processo novo e o antigo ficava na lista como encerrado. Fica o que está presente e, no
 * empate, o mais recente.
 */
export function chatAgents(agents: readonly AgentInfo[]): AgentInfo[] {
  const best = new Map<string, AgentInfo>();
  for (const a of agents) {
    if (a.kind !== 'main' || isEmptySession(a)) continue;
    const key = a.sessionId ? `${a.account}:${a.sessionId}` : a.id;
    const cur = best.get(key);
    const better = !cur || (isPresent(a) && !isPresent(cur)) || (isPresent(a) === isPresent(cur) && a.lastEventAt > cur.lastEventAt);
    if (better) best.set(key, a);
  }
  return [...best.values()].sort((a, b) => b.lastEventAt - a.lastEventAt);
}

/** O que cada entrada do transcript vira na conversa: balão, aviso ou linha de ferramenta (resultados e raciocínio não). */
export function chatRole(e: TerminalEntry): 'me' | 'agent' | 'note' | 'tool' | null {
  switch (e.kind) {
    case 'user':
      return 'me';
    case 'assistant':
      return e.text.trim() ? 'agent' : null;
    case 'system':
      return 'note';
    case 'tool':
      return 'tool';
    default:
      return null;
  }
}

type ToolEntry = Extract<TerminalEntry, { kind: 'tool' }>;

/** Mensagem mandada que ainda não apareceu na conversa (o agente ocupado só a lê quando termina o turno). */
export interface Queued {
  text: string;
  at: number;
}

/** O card some quando a conversa mostra a mensagem, ou depois de 15 min sem aparecer. */
export const QUEUE_MAX_MS = 15 * 60_000;
const flat = (t: string) => t.replace(/\s+/g, ' ').trim();

/** Tira da fila o que já chegou à conversa (a mensagem gravada pode vir com o aviso dos anexos colado no fim). */
export function dropArrived(queue: readonly Queued[], userTexts: readonly string[], now: number): Queued[] {
  const seen = userTexts.map(flat);
  const left = [...queue];
  for (const t of seen) {
    const i = left.findIndex((q) => t.startsWith(flat(q.text)));
    if (i >= 0) left.splice(i, 1);
  }
  return left.filter((q) => now - q.at < QUEUE_MAX_MS);
}

export class ChatsView implements UiComponent {
  readonly el: HTMLElement;
  private readonly listEl: HTMLElement;
  private readonly threadEl: HTMLElement;
  private readonly listBody: HTMLElement;
  private readonly msgs: HTMLElement;
  private readonly title: HTMLElement;
  private readonly sub: HTMLElement;
  private readonly note: HTMLElement;
  private readonly typing: HTMLElement;
  private readonly composer: MessageComposer;
  private open = false;
  private current: string | null = null;
  private source: EventSource | null = null;
  private entries: TerminalEntry[] = [];
  private seen = new Set<string>();
  private retries = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private stick = true;
  /** Entradas do histórico do navegador que as conversas empilharam (1 = lista, 2 = conversa): o "voltar" do celular. */
  private depth = 0;
  private readonly newer: HTMLElement;
  private readonly stop: HTMLButtonElement;
  private lastListKey = '';
  private readonly perm: PermissionCard;
  private readonly tools: ChatTools;
  private readonly hooks: Omit<ChatToolsHooks, 'announce' | 'sendText'>;
  private readonly handoff: HTMLElement;
  private lastAgentText = '';
  private readonly queueEl: HTMLElement;
  /** Por agente: mensagens mandadas que a conversa ainda não mostra. */
  private readonly queues = new Map<string, Queued[]>();
  /** Mensagens do usuário que a conversa aberta já mostrou (desde o mandar). */
  private userTexts: string[] = [];

  constructor(private ctx: UiContext, hooks: Omit<ChatToolsHooks, 'announce' | 'sendText'>) {
    this.hooks = hooks;
    this.tools = new ChatTools({ ...hooks, announce: (t) => ctx.announce(t), sendText: (t) => this.composer.sendText(t) });
    this.listBody = h('div', { class: 'ui-chats__list' });
    this.listEl = h(
      'div',
      { class: 'ui-chats__screen ui-chats__screen--list' },
      h('div', { class: 'ui-chats__head' }, h('h2', { text: tr('Conversas') }), h('button', { class: 'ui-icon-btn ui-icon-btn--sm', type: 'button', text: '✕', attrs: { 'aria-label': tr('Fechar') }, on: { click: () => this.close() } })),
      this.listBody,
    );
    this.title = h('strong', { class: 'ui-chats__title' });
    this.sub = h('span', { class: 'ui-chats__sub' });
    this.msgs = h('div', { class: 'ui-chats__msgs', attrs: { role: 'log', 'aria-live': 'polite' } });
    this.msgs.addEventListener('scroll', () => {
      this.stick = this.msgs.scrollHeight - this.msgs.scrollTop - this.msgs.clientHeight < 80;
      if (this.stick) setHidden(this.newer, true);
    });
    this.newer = h('button', { class: 'ui-btn ui-btn--accent ui-chats__newer', type: 'button', hidden: true, text: tr('↓ Mensagens novas'), on: { click: () => this.scrollEnd(true) } });
    this.stop = h('button', { class: 'ui-btn ui-chats__stop', type: 'button', text: tr('Parar'), title: tr('Interrompe o que o agente está fazendo (a conversa continua)'), on: { click: () => void this.interrupt() } }) as HTMLButtonElement;
    // Sem window nos testes que montam a UI fora do navegador.
    globalThis.window?.addEventListener('popstate', (e) => this.onBack((e.state as { dlChats?: number } | null)?.dlChats ?? 0));
    this.note = h('p', { class: 'ui-chats__note', hidden: true });
    this.handoff = h('div', { class: 'ui-chats__handoff', hidden: true });
    this.typing = h('div', { class: 'ui-chats__typing', hidden: true }, h('div', { class: 'ui-chats__typing-pill', attrs: { 'aria-hidden': 'true' } }, h('i'), h('i'), h('i'), h('span', { text: tr('Trabalhando…') })), this.stop);
    this.composer = new MessageComposer(ctx, 'terminal');
    this.queueEl = h('div', { class: 'ui-chats__queue', hidden: true, attrs: { 'aria-live': 'polite' } });
    this.composer.onSent = (id, text) => {
      this.queues.set(id, [...(this.queues.get(id) ?? []), { text, at: Date.now() }]);
      if (id === this.current) {
        this.renderQueue();
        this.scrollEnd(true);
      }
    };
    // Pedido de permissão (ou pergunta) do agente: aprovar ou negar sem sair da conversa.
    this.perm = new PermissionCard(ctx);
    this.perm.el.classList.add('ui-chats__perm');
    this.threadEl = h(
      'div',
      { class: 'ui-chats__screen ui-chats__screen--thread', hidden: true },
      h(
        'div',
        { class: 'ui-chats__head' },
        h('button', { class: 'ui-icon-btn ui-icon-btn--sm', type: 'button', text: '←', attrs: { 'aria-label': tr('Voltar às conversas') }, on: { click: () => this.showList() } }),
        h('div', { class: 'ui-chats__who' }, this.title, this.sub),
        this.tools.el,
        h('button', { class: 'ui-icon-btn ui-icon-btn--sm', type: 'button', text: '✕', attrs: { 'aria-label': tr('Fechar') }, on: { click: () => this.close() } }),
      ),
      this.msgs,
      this.newer,
      this.handoff,
      this.queueEl,
      this.typing,
      this.note,
      this.perm.el,
      h('div', { class: 'ui-chats__composer' }, this.composer.el),
    );
    this.el = h('section', { class: 'ui-chats', hidden: true, attrs: { 'aria-label': tr('Conversas') } }, this.listEl, this.threadEl);
  }

  get isOpen(): boolean {
    return this.open;
  }

  toggle(): void {
    if (this.open) this.close();
    else this.show();
  }

  show(): void {
    this.open = true;
    setHidden(this.el, false);
    this.showList();
    this.ctx.invalidate();
  }

  /** Botão "voltar" do aparelho: da conversa para a lista, da lista para o escritório, sem sair do app. */
  private onBack(depth: number): void {
    this.depth = depth;
    const level = !this.open ? 0 : this.current ? 2 : 1;
    if (depth >= level) return;
    if (depth === 0) this.close();
    else this.showList();
  }

  private syncHistory(level: number): void {
    while (this.depth < level) history.pushState({ dlChats: ++this.depth }, '');
    if (this.depth > level) {
      history.go(level - this.depth);
      this.depth = level;
    }
  }

  close(): void {
    this.open = false;
    this.disconnect();
    this.current = null;
    setHidden(this.el, true);
    this.syncHistory(0);
    this.ctx.invalidate();
  }

  private showList(): void {
    this.disconnect();
    this.current = null;
    this.lastListKey = '';
    setHidden(this.listEl, false);
    setHidden(this.threadEl, true);
    this.syncHistory(1);
    this.render();
  }

  openChat(agentId: string): void {
    this.open = true;
    setHidden(this.el, false);
    setHidden(this.listEl, true);
    setHidden(this.threadEl, false);
    this.current = agentId;
    this.entries = [];
    this.seen.clear();
    this.userTexts = [];
    this.msgs.replaceChildren();
    this.stick = true;
    setHidden(this.newer, true);
    this.syncHistory(2);
    this.connect(false);
    this.render();
  }

  private connect(auto: boolean): void {
    this.disconnect();
    const id = this.current;
    if (!id) return;
    if (!auto) this.retries = 0;
    setHidden(this.note, false);
    setText(this.note, tr('Abrindo a conversa…'));
    let es: EventSource;
    try {
      es = new EventSource(terminalUrl(id));
    } catch {
      setText(this.note, tr('Não foi possível abrir a conversa.'));
      return;
    }
    this.source = es;
    es.addEventListener('init', (ev) => {
      if (this.source !== es) return;
      const init = parseInit((ev as MessageEvent).data);
      if (!init) return;
      this.entries = [];
      this.seen.clear();
      this.userTexts = [];
      this.msgs.replaceChildren();
      this.lastAgentText = '';
      this.msgs.classList.remove('is-live');
      this.add(init.entries);
      this.msgs.classList.add('is-live'); // só o que chega depois entra animado
      // Sem nenhuma mensagem gravada: avisa em vez de deixar a tela em branco.
      setHidden(this.note, init.entries.length > 0);
      if (!init.entries.length) setText(this.note, tr('Esta conversa ainda não tem mensagens gravadas, ou o agente já foi fechado.'));
      this.scrollEnd(true);
    });
    es.addEventListener('append', (ev) => {
      if (this.source !== es) return;
      const before = this.entries.length;
      this.add(parseAppend((ev as MessageEvent).data));
      if (!this.stick && this.entries.length > before) setHidden(this.newer, false);
      this.scrollEnd(false);
    });
    es.addEventListener('error', () => {
      if (this.source !== es) return;
      if (es.readyState !== ES_CLOSED) return; // o navegador tenta reconectar sozinho
      es.close();
      this.source = null;
      if (this.entries.length === 0 && this.retries < RETRIES) {
        this.retries++;
        this.retryTimer = setTimeout(() => this.connect(true), RETRY_MS);
      } else setText(this.note, tr('Esta conversa ainda não tem mensagens gravadas, ou o agente já foi fechado.'));
    });
  }

  private disconnect(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.source?.close();
    this.source = null;
  }

  private add(list: readonly TerminalEntry[]): void {
    const frag = document.createDocumentFragment();
    for (const e of list) {
      if (this.seen.has(e.id)) continue;
      this.seen.add(e.id);
      this.entries.push(e);
      if (e.kind === 'assistant' && e.text.trim()) this.lastAgentText = e.text;
      if (e.kind === 'user') this.userTexts.push(e.text);
      if (e.kind === 'tool') {
        this.addTool(frag, e);
        continue;
      }
      const node = this.bubble(e);
      if (node) frag.append(node);
    }
    this.msgs.append(frag);
    this.renderQueue();
    while (this.msgs.childElementCount > MAX_ENTRIES) this.msgs.firstElementChild?.remove();
  }

  /** Ferramentas seguidas viram UMA linha ("⚙ 7 ações · …") que abre para a lista, em vez de um paredão de linhas. */
  private addTool(frag: DocumentFragment, entry: ToolEntry): void {
    const { title } = entry;
    const last = (frag.lastElementChild ?? this.msgs.lastElementChild) as HTMLElement | null;
    let g = last?.classList.contains('ui-chats__tools') ? last : null;
    if (!g) {
      g = h('details', { class: 'ui-chats__tools' }, h('summary'));
      frag.append(g);
    }
    g.append(actionRow(entry));
    const n = g.childElementCount - 1;
    const look = actionLook(title);
    (g.firstElementChild as HTMLElement).replaceChildren(
      h('i', { class: 'ui-chats__act-icon', text: look.icon, attrs: { 'aria-hidden': 'true' } }),
      h('span', { class: 'ui-chats__act-sum' },
        h('b', { text: n === 1 ? look.label : tr('{0} ações', [n]) }),
        h('small', { text: n === 1 ? look.detail : `${look.label} ${look.detail}`.trim() })));
  }

  private bubble(e: TerminalEntry): HTMLElement | null {
    const role = chatRole(e);
    if (!role) return null;
    if (role === 'tool' && e.kind === 'tool') return actionRow(e);
    if (role === 'note' && e.kind === 'system') return h('div', { class: 'ui-chats__sys', text: e.text });
    if ((role === 'me' || role === 'agent') && (e.kind === 'user' || e.kind === 'assistant')) {
      // Texto vazio (só ferramentas no turno) deixava uma faixa em branco entre as mensagens.
      if (!e.text.trim()) return null;
      const body = h('div', { class: 'ui-chats__body' });
      if (role === 'agent') body.append(renderMarkdown(e.text));
      else this.fillUser(body, e.text);
      return h('div', { class: `ui-chats__row ui-chats__row--${role}` }, h('div', { class: `ui-chats__bubble ui-chats__bubble--${role}` }, body, h('time', { class: 'ui-chats__time', text: new Date(e.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })));
    }
    return null;
  }

  /** Mensagem do usuário: a lista "Anexo enviado pelo DevLand… - /caminho" no fim vira chips com o nome do arquivo. */
  private fillUser(body: HTMLElement, text: string): void {
    const m = /\n*[^\n]*:\n((?:- \/[^\n]+\n?)+)\s*$/.exec(text);
    if (!m) { body.textContent = text; return; }
    const files = m[1].trim().split('\n').map((l) => l.slice(2).trim());
    body.textContent = text.slice(0, m.index).trim();
    body.append(h('div', { class: 'ui-chats__files' }, ...files.map((f) => h('span', { class: 'ui-chats__file', attrs: { title: f } },
      h('i', { text: /\.(png|jpe?g|gif|webp)$/i.test(f) ? '🖼' : '📎' }), h('span', { text: f.split('/').pop()! })))));
  }

  /**
   * O agente disse que o trabalho é em OUTRO projeto (cita a pasta dele, ex.: /workspace/wsat) e a sessão dele só enxerga a
   * própria pasta: oferece abrir um agente novo lá, com o contexto e a última resposta já digitados.
   */
  private renderHandoff(a: AgentInfo | undefined, rooms: readonly RoomInfo[]): void {
    const own = rooms.find((r) => r.id === a?.roomId);
    const text = this.lastAgentText;
    const other = text && own ? rooms.find((r) => r.id !== own.id && r.path && r.path !== '/workspace' && text.includes(r.path)) : undefined;
    const key = `${a?.id ?? ''}|${other?.id ?? ''}|${this.lastAgentText.length}`;
    if (this.handoff.dataset.key === key) return;
    this.handoff.dataset.key = key;
    setHidden(this.handoff, !other);
    if (!other || !own || !a) return;
    const flat = text.replace(/\s+/g, ' ').trim().slice(0, 1500);
    const prompt = `Contexto: eu estava conversando com ${a.name} no projeto ${own.name} e o trabalho é neste projeto (${other.name}). Última resposta dele: ${flat} — Continue por aqui, no projeto ${other.name}, e comece pelo que ele descreveu.\r`;
    const btn = h('button', { class: 'ui-btn ui-btn--accent', type: 'button', text: tr('Abrir agente em {0}', [other.name]), on: { click: () => void this.hooks.openIn(other.path, prompt) } });
    this.handoff.replaceChildren(h('span', { text: tr('Essa conversa é do projeto {0}, mas este agente só enxerga {1}.', [other.name, own.name]) }), btn);
  }

  /** Cards "Na fila" das mensagens mandadas que a conversa ainda não mostra. */
  private renderQueue(): void {
    const id = this.current;
    if (!id) return;
    // ponytail: compara com as mensagens só da conversa aberta; a fila de outro agente se ajusta quando ela abrir.
    const q = dropArrived(this.queues.get(id) ?? [], this.userTexts.slice(-50), Date.now());
    if (q.length) this.queues.set(id, q);
    else this.queues.delete(id);
    const busy = this.ctx.store.liveSnapshot?.agents.find((a) => a.id === id)?.status === 'working';
    const key = `${q.map((m) => m.at).join(',')}|${busy}`;
    if (this.queueEl.dataset.key === key) return;
    this.queueEl.dataset.key = key;
    setHidden(this.queueEl, !q.length);
    this.queueEl.replaceChildren(
      ...q.map((m, i) => h('div', { class: 'ui-chats__row ui-chats__row--me' },
        h('div', { class: 'ui-chats__queued' },
          h('small', {}, h('i', { attrs: { 'aria-hidden': 'true' } }), busy
            ? (q.length > 1 ? tr('Na fila ({0} de {1}) · entra quando o agente terminar', [i + 1, q.length]) : tr('Na fila · entra quando o agente terminar'))
            : tr('Enviada · esperando a sessão ler')),
          h('div', { class: 'ui-chats__body', text: m.text })))),
    );
  }

  /** Esc no terminal do agente: para o que ele está fazendo sem encerrar a sessão. */
  private async interrupt(): Promise<void> {
    const pty = this.current ? this.hooks.ptyOf(this.current) : undefined;
    if (!pty) return;
    this.stop.disabled = true;
    try {
      await sendPtyInput(pty.id, '\x1b');
      this.ctx.announce(tr('Pedi para o agente parar.'));
    } catch (err) {
      this.ctx.announce((err as Error).message);
    } finally {
      this.stop.disabled = false;
    }
  }

  private scrollEnd(force: boolean): void {
    if (!force && !this.stick) return;
    if (force) setHidden(this.newer, true);
    requestAnimationFrame(() => {
      this.msgs.scrollTop = this.msgs.scrollHeight;
    });
  }

  render(): void {
    if (!this.open) return;
    const snap = this.ctx.store.liveSnapshot;
    const agents = chatAgents(snap?.agents ?? []);
    if (this.current) {
      const a = agents.find((x) => x.id === this.current);
      setText(this.title, a?.name ?? '…');
      const fr = a && roleOf(a, snap?.rooms);
      setText(this.sub, a ? `${statusLabel(a.status)} · ${snap?.rooms.find((r) => r.id === a.roomId)?.name ?? ''}${fr ? ` · ${ROLES[fr].icon} ${roleLabel(fr)}` : ''}` : tr('saiu do escritório'));
      setHidden(this.typing, a?.status !== 'working');
      setHidden(this.stop, !a || !this.hooks.ptyOf(a.id));
      this.renderQueue();
      this.renderHandoff(a, snap?.rooms ?? []);
      this.tools.update(a, a ? snap?.rooms.find((r) => r.id === a.roomId)?.path : undefined);
      this.composer.render(a, a?.id ?? this.current);
      // ctx.agent junta ao agente o pedido de permissão em aberto (o snapshot puro não o traz).
      this.perm.render(a ? (this.ctx.agent(a.id) ?? a) : undefined);
      return;
    }
    const now = this.ctx.now();
    // Só refaz a lista quando algo mudou (a tela renderiza várias vezes por segundo e a lista perderia rolagem e toque).
    const key = agents.map((a) => `${a.id}:${a.status}:${a.activity?.id ?? ''}:${a.name}:${roleOf(a, snap?.rooms) ?? ''}`).join('|') + `#${Math.floor(now / 30_000)}`;
    if (key === this.lastListKey && this.listBody.childElementCount > 0) return;
    this.lastListKey = key;
    if (agents.length === 0) {
      this.listBody.replaceChildren(h('p', { class: 'ui-chats__empty', text: tr('Nenhuma conversa ainda. Toque em Novo para começar uma.') }));
      return;
    }
    this.listBody.replaceChildren(
      ...agents.map((a) => {
        const room = snap?.rooms.find((r) => r.id === a.roomId);
        const preview = a.status === 'waiting' ? `✋ ${a.waitingFor ?? ''}` : (a.activity ? `${a.activity.icon} ${a.activity.text}` : activityFallback(a));
        const dot = h('span', { class: `ui-chats__dot is-${a.status}`, attrs: { 'aria-hidden': 'true' } });
        const row = h(
          'button',
          { class: `ui-chats__item${isPresent(a) ? '' : ' is-gone'}`, type: 'button', on: { click: () => this.openChat(a.id) } },
          h('span', { class: 'ui-chats__avatar' }, createAvatar(a, 'md'), dot),
          h('span', { class: 'ui-chats__text' }, h('strong', { text: a.name }), funcChip(roleOf(a, snap?.rooms)), h('span', { class: 'ui-chats__room', text: room?.name ?? '' }), h('span', { class: 'ui-chats__preview', text: preview })),
          h('time', { class: 'ui-chats__when', text: relativeTime(a.lastEventAt, now) }),
        );
        return row;
      }),
    );
  }
}

/** Uma ação do agente: ícone, o que fez e sobre o quê. Tocar abre o que foi (o diff de uma edição, o comando inteiro). */
function actionRow(entry: ToolEntry): HTMLElement {
  const look = actionLook(entry.title);
  let detail: HTMLElement | null = null;
  const row = h('button', { class: 'ui-chats__tool', type: 'button', title: entry.title, attrs: { 'aria-expanded': 'false' } },
    h('i', { class: 'ui-chats__act-icon', text: look.icon, attrs: { 'aria-hidden': 'true' } }),
    h('b', { text: look.label }),
    h('code', { text: look.detail }));
  const box = h('div', { class: 'ui-chats__action' }, row);
  row.addEventListener('click', () => {
    row.setAttribute('aria-expanded', String(row.classList.toggle('is-open')));
    if (!detail && showToolInput(entry)) {
      const diff = entry.inputKind === 'diff';
      detail = h('pre', { class: 'ui-chats__input' }, ...(diff ? entry.input!.split('\n').map((l) => h('span', { class: `ui-chats__dl is-${diffLineKind(l)}`, text: l || ' ' })) : [entry.input!]));
      box.append(detail);
    } else if (detail) setHidden(detail, !detail.hidden);
  });
  return box;
}
