// Caixa de mensagem: manda um texto ao agente principal pelo DevLand (POST /api/messages) e o plugin
// devland-mensagens o entrega à sessão como se você o tivesse digitado (no Codex, `codex queue` a põe na fila da
// sessão, que a usa quando fica ociosa). Fica na gaveta do agente e no rodapé do
// terminal (só a sessão ao vivo). Enter manda, Shift+Enter quebra a linha; a linha de situação acompanha a entrega
// (GET /api/messages/:id) até ela se resolver. As teclas digitadas aqui não disparam os atalhos globais. O rascunho de
// cada agente fica guardado (só na memória) ao trocar de agente. O microfone (ui/dictation.ts, Whisper local no Mac)
// põe o texto ditado no cursor; aparece quando o ditado funciona daqui. Com `/` no começo, abre o menu de comandos de
// barra da sessão do agente (a lista vem do plugin, por GET /api/messages/commands/:id): filtra ao digitar, setas
// andam, Enter ou Tab completam e Esc fecha. Com `@`, o mesmo menu lista os arquivos do projeto do agente que casam
// com o que vem depois (GET /api/messages/files/:id) e o escolhido entra como `@caminho`. Imagens e arquivos colados
// (Ctrl/⌘+V) ou arrastados para a caixa viram anexos: aparecem em cima dela, com miniatura, e vão com a mensagem
// (POST /api/messages/attachments, um por arquivo; o servidor os grava no computador da sessão e o texto leva os
// caminhos). Cada agente tem os seus, como o rascunho. A lógica pura está em ui/composer-model.ts.
import { MESSAGE_MAX } from '../../../shared/messages';
import type { AgentInfo, OutboxMessage, Provider, SessionCommand } from '../../../shared/types';
import {
  applyCommand,
  applyMention,
  ATTACH_TIP,
  canSend,
  commandOptions,
  commandQuery,
  COMMANDS_EMPTY_FRESH_MS,
  COMMANDS_FRESH_MS,
  composerMode,
  composerTip,
  enterSends,
  FILE_SEARCH_CACHE,
  FILE_SEARCH_DELAY_MS,
  fileOptions,
  isSettled,
  LOST_ERROR,
  menuAction,
  mentionQuery,
  messageText,
  moveActive,
  OFFLINE_ERROR,
  POLL_LIMIT_MS,
  limitedUntil,
  pollDelay,
  sendStatusText,
  splitPath,
  timeoutError,
  type CommandOption,
  type ComposerMode,
  type SendState,
} from './composer-model';
import type { UiContext } from './context';
import { DictationButton, dictationAvailable, insertDictation } from './dictation';
import { h, pastedFiles, setAttr, setHidden, setText, setTitle } from './dom';
import { access } from '../net/access';
import { ICONS } from './icons';
import { uploadAttachment } from './spawn';
import { switchAgentAccount } from './ptyapi';
import { tr } from '../../../shared/i18n';

interface SpeechLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

function speechCtor(): (new () => SpeechLike) | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: new () => SpeechLike; webkitSpeechRecognition?: new () => SpeechLike };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export type ComposerVariant = 'drawer' | 'terminal';

export interface ComposerOptions {
  /** Esc dentro da caixa: para onde vai o foco (padrão: só sai da caixa). */
  onEscape?: () => void;
}

export class MessageComposer {
  readonly el: HTMLElement;
  /** Mensagem aceita (na fila da sessão ou entregue): a conversa mostra o card "Na fila" até ela aparecer. */
  onSent?: (agentId: string, text: string) => void;
  /** Agente da caixa (ou a chave da conversa, no terminal do histórico). */
  private agentId = '';
  private mode: ComposerMode = { kind: 'off', text: '' };
  /** Rascunho por agente: é ele que manda no conteúdo da caixa. */
  private drafts = new Map<string, string>();
  /** Último envio de cada agente (a linha de situação). */
  private states = new Map<string, SendState>();
  /** Ferramenta de cada agente que recebeu mensagem (o texto da entrega e do prazo muda no Codex). */
  private providers = new Map<string, Provider>();
  /** Ferramenta do agente da caixa. */
  private provider: Provider = 'claude';
  /** O que a caixa mostra agora ("<agente>|<pronta>"): ao mudar, o conteúdo vem do rascunho. */
  private shown = '';
  private agent: AgentInfo | undefined;
  private alt: { id: string; name: string } | undefined;
  private readonly switchBtn: HTMLButtonElement;

  private row: HTMLElement;
  private box: HTMLTextAreaElement;
  private sendBtn: HTMLButtonElement;
  private hint: HTMLElement;
  private tip: HTMLElement | null;
  private status: HTMLElement;
  private dictate: DictationButton;
  /** Linha do ditado (gravando, transcrevendo, idioma, erro). */
  private dictStatus: HTMLElement;
  private dictTimer: ReturnType<typeof setTimeout> | null = null;
  /** Rascunho que recebe o ditado em andamento (o agente pode mudar enquanto o Mac transcreve). */
  private dictKey = '';
  private canDictate = false;
  /** Anexos por agente (fotos, arquivos): sobem ao enviar. */
  private files = new Map<string, File[]>();
  private fileInput: HTMLInputElement;
  private attachBtn: HTMLButtonElement;
  private fileList: HTMLElement;
  /** Ditado pelo navegador (iPhone/Chrome), quando o servidor não tem Whisper (Cloud). */
  private speechBtn: HTMLButtonElement;
  private speech: SpeechLike | null = null;
  /** Menu de comandos de barra: a lista de cada agente (com a hora da busca), o que está na tela e o destaque. */
  private menu: HTMLElement;
  private commandLists = new Map<string, { at: number; list: SessionCommand[] }>();
  private fetching = new Set<string>();
  private options: CommandOption[] = [];
  private active = 0;
  /** Fechado com Esc: só volta a abrir quando o texto mudar. */
  private menuClosed = false;
  /** Arquivos citados com `@`: as buscas já feitas ("<agente>\n<texto>"), a que está na tela e a que espera a vez. */
  private fileHits = new Map<string, string[]>();
  private fileKey = '';
  private fileTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private ctx: UiContext,
    private variant: ComposerVariant,
    private opts: ComposerOptions = {},
  ) {
    const term = variant === 'terminal';
    this.box = h('textarea', {
      class: `ui-msg__input${term ? ' ui-term__input' : ''}`,
      attrs: { rows: 1, maxlength: MESSAGE_MAX, autocomplete: 'off', enterkeyhint: 'send' },
    });
    this.box.addEventListener('input', () => {
      this.drafts.set(this.agentId, this.box.value);
      this.resize();
      this.syncButton();
      this.menuClosed = false;
      this.syncMenu();
    });
    this.box.addEventListener('focus', () => {
      this.resize();
      this.syncMenu();
    });
    this.box.addEventListener('blur', () => this.syncMenu());
    // O cursor saiu do nome do comando (setas, clique): o menu fecha; voltou, abre.
    this.box.addEventListener('keyup', () => this.syncMenu());
    this.box.addEventListener('click', () => this.syncMenu());
    this.box.addEventListener('keydown', (e) => this.onKey(e));
    this.menu = h('ul', { class: 'ui-msg__menu', role: 'listbox', hidden: true, attrs: { id: `ui-msg-menu-${variant}`, 'aria-label': tr('Comandos de barra') } });
    setAttr(this.box, 'aria-controls', this.menu.id);
    setAttr(this.box, 'aria-autocomplete', 'list');
    this.sendBtn = h(
      'button',
      {
        class: term ? 'ui-msg__send' : 'ui-btn ui-msg__send',
        type: 'button',
        title: tr('Mandar (Enter)'),
        attrs: { 'aria-label': tr('Mandar a mensagem') },
        on: { click: () => void this.send() },
      },
      term ? '↵' : tr('Enviar'),
    );
    this.dictStatus = h('p', { class: 'ui-msg__status ui-msg__dictation', role: 'status', hidden: true, attrs: { 'aria-live': 'polite' } });
    this.dictate = new DictationButton(
      (t) => this.insertDictated(t.text),
      (text, error) => this.sayDictation(text, error),
      { compact: true, onStart: () => (this.dictKey = this.agentId) },
    );
    this.dictate.el.classList.add('ui-msg__mic');
    setHidden(this.dictate.el, true);
    this.fileInput = h('input', { type: 'file', hidden: true, attrs: { multiple: true, accept: 'image/*,application/pdf,text/*,audio/*,video/*,.zip,.json,.csv,.md', 'aria-hidden': 'true', tabindex: '-1' } });
    // Colar uma imagem na mensagem (só onde há anexos: o Cloud) vira anexo, como pelo botão de clipe.
    this.box.addEventListener('paste', (e) => {
      if (this.attachBtn.hidden) return;
      const pasted = pastedFiles(e);
      if (!pasted.length) return;
      if (!e.clipboardData?.getData('text')) e.preventDefault();
      this.addFiles(pasted);
    });
    this.fileInput.addEventListener('change', () => {
      this.addFiles([...(this.fileInput.files ?? [])]);
      this.fileInput.value = '';
    });
    this.attachBtn = h('button', { class: 'ui-btn ui-msg__attach', type: 'button', title: tr('Anexar foto ou arquivo'), attrs: { 'aria-label': tr('Anexar foto ou arquivo') }, on: { click: () => this.fileInput.click() } });
    const clip = h('span', { attrs: { 'aria-hidden': 'true' } });
    clip.innerHTML = ICONS.attach;
    this.attachBtn.append(clip);
    this.fileList = h('ul', { class: 'ui-msg__files', attrs: { 'aria-label': tr('Anexos') }, hidden: true });
    this.speechBtn = h('button', { class: 'ui-btn ui-msg__mic ui-dictate ui-dictate--compact', type: 'button', title: tr('Ditar'), attrs: { 'aria-label': tr('Ditar'), 'aria-pressed': 'false' }, on: { click: () => this.toggleSpeech() } });
    const mic = h('span', { class: 'ui-dictate__icon', attrs: { 'aria-hidden': 'true' } });
    mic.innerHTML = ICONS.mic;
    this.speechBtn.append(mic);
    setHidden(this.speechBtn, !speechCtor());
    this.row = h('div', { class: `ui-msg__row${term ? ' ui-term__prompt ui-term__prompt--mic' : ''}` });
    if (term) this.row.append(h('span', { class: 'ui-term__caret', text: '>', attrs: { 'aria-hidden': 'true' } }));
    this.row.append(this.box, this.attachBtn, this.speechBtn, this.dictate.el, this.sendBtn, this.fileInput);
    // Clique na "linha do prompt" (fora do botão) põe o cursor na caixa, como num terminal.
    this.row.addEventListener('mousedown', (e) => {
      if (e.target === this.row && !this.box.disabled) {
        e.preventDefault();
        this.box.focus();
      }
    });
    this.hint = h('p', { class: 'ui-msg__hint', hidden: true });
    this.status = h('p', { class: 'ui-msg__status', role: 'status', hidden: true, attrs: { 'aria-live': 'polite' } });
    this.tip = term ? null : h('p', { class: 'ui-msg__tip', text: composerTip() });
    this.switchBtn = h('button', { class: 'ui-btn ui-btn--sm ui-btn--accent', type: 'button', hidden: true, on: { click: () => this.switchAccount() } });
    // O menu abre para cima, ancorado na linha da caixa.
    const anchor = h('div', { class: 'ui-msg__anchor' }, this.menu, this.row);
    this.el = h('div', { class: `ui-msg ui-msg--${variant}` }, this.hint, this.switchBtn, this.fileList, anchor, this.dictStatus, this.status, this.tip);
    // Arrastar para a caixa: só arquivos (um texto arrastado segue o caminho normal do navegador).
    const dragging = (e: DragEvent) => this.mode.kind === 'ready' && !this.attachBtn.hidden && !!e.dataTransfer?.types.includes('Files');
    this.el.addEventListener('dragover', (e) => {
      if (!dragging(e)) return;
      e.preventDefault();
      this.el.classList.add('is-dragover');
    });
    this.el.addEventListener('dragleave', (e) => {
      if (!this.el.contains(e.relatedTarget as Node | null)) this.el.classList.remove('is-dragover');
    });
    this.el.addEventListener('drop', (e) => {
      this.el.classList.remove('is-dragover');
      if (!dragging(e)) return;
      e.preventDefault();
      this.addFiles([...(e.dataTransfer?.files ?? [])]);
      this.box.focus({ preventScroll: true });
    });
  }

  /**
   * Atualiza a caixa para `agent` (undefined = nenhum: sessão do histórico ou agente que saiu); `key` identifica o
   * rascunho. Devolve o modo: a gaveta esconde a seção quando é 'off'.
   */
  /** Conta do Claude com limite livre para onde a conversa pode ir (a de menor uso na janela de 5 h). */
  private altAccount(agent: AgentInfo | undefined): { id: string; name: string } | undefined {
    const snap = this.ctx.store.snapshot;
    if (!agent || agent.kind !== 'main' || agent.provider === 'codex' || !snap) return undefined;
    const free = snap.accounts
      .filter((x) => !x.off)
      .filter((a) => a.id !== agent.account && a.provider !== 'codex' && !a.configDir.endsWith('.claude-ollama') && !limitedUntil(a.usage, snap.serverTime))
      .sort((a, b) => (a.usage?.fiveHour?.utilization ?? 0) - (b.usage?.fiveHour?.utilization ?? 0));
    return free[0] ? { id: free[0].id, name: free[0].name } : undefined;
  }

  private switchAccount(): void {
    const agent = this.agent;
    const alt = this.alt;
    if (!agent || !alt) return;
    this.switchBtn.disabled = true;
    switchAgentAccount(agent.id, alt.id)
      .then(() => this.ctx.invalidate())
      .catch((err: Error) => {
        this.switchBtn.disabled = false;
        setText(this.status, tr('Não deu para trocar de conta: {0}', [err.message]));
        setHidden(this.status, false);
      });
  }

  render(agent: AgentInfo | undefined, key = agent?.id ?? '', logLimit?: number): ComposerMode['kind'] {
    const store = this.ctx.store;
    const now = store.snapshot?.serverTime ?? Date.now();
    const until = agent ? (limitedUntil(store.snapshot?.accounts.find((a) => a.id === agent.account)?.usage, now) ?? (logLimit && logLimit > now ? logLimit : undefined)) : undefined;
    const mode = composerMode(agent, {
      enabled: store.mock || !!store.snapshot?.meta.messages,
      local: store.mock || access().messages,
      replaying: store.replaying,
      cloud: !!access().cloud,
      resume: !store.mock && !!this.ctx.terminals?.interactiveEnabled,
      limitedUntil: until,
    });
    this.mode = mode;
    this.agent = agent;
    const limited = !!agent && agent.status !== 'offline' && agent.status !== 'done' && mode.kind === 'off' && !!until;
    this.alt = limited && this.ctx.terminals?.interactiveEnabled ? this.altAccount(agent) : undefined;
    setHidden(this.switchBtn, !this.alt);
    if (this.alt) setText(this.switchBtn, tr('Continuar na {0}', [this.alt.name]));
    const ready = mode.kind === 'ready';
    const term = this.variant === 'terminal';
    this.provider = agent?.provider === 'codex' ? 'codex' : 'claude';

    // Troca de agente (ou a caixa passou a valer/deixou de valer): o conteúdo vem do rascunho guardado.
    const shown = `${key}|${ready}`;
    if (shown !== this.shown) {
      // Gravando para outro agente: para sem transcrever (a fala era para aquele).
      this.dictate.cancel();
      this.shown = shown;
      this.agentId = key;
      this.box.value = ready ? (this.drafts.get(key) ?? '') : '';
      this.box.style.height = '';
      if (ready) requestAnimationFrame(() => this.resize());
    }
    this.box.disabled = !ready;
    const name = agent?.name ?? tr('o agente');
    // Celular: o texto longo ocupava três linhas do rodapé do terminal; fica só "Mensagem para <nome>…".
    const phone = typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').matches;
    const placeholder = ready ? (term && !phone ? tr('Mensagem para {0} (Enter manda, Shift+Enter quebra a linha)', [name]) : tr('Mensagem para {0}…', [name])) : mode.text;
    setAttr(this.box, 'placeholder', placeholder);
    setAttr(this.box, 'aria-label', ready ? tr('Mensagem para {0}', [name]) : mode.text);
    setTitle(this.box, ready ? '' : mode.text);
    this.row.classList.toggle('is-disabled', !ready);
    setHidden(this.sendBtn, !ready);
    // Anexos e ditado pelo navegador: só no Cloud (o servidor tem o depósito de anexos; no Mac há o ditado do Whisper).
    setHidden(this.attachBtn, !ready || !access().cloud);
    setHidden(this.speechBtn, !ready || !speechCtor() || this.canDictate);
    this.renderFiles();
    // Consulta em cache (30 s): o Mac pode instalar o Whisper ou parar o auxiliar com a página aberta.
    void dictationAvailable().then((ok) => {
      if (ok === this.canDictate) return;
      this.canDictate = ok;
      this.ctx.invalidate();
    });
    // Transcrevendo: o botão fica até o texto chegar (ele vai para o rascunho de quem ditou).
    setHidden(this.dictate.el, !this.canDictate || (!ready && !this.dictate.busy));
    // Na gaveta, a dica do plugin entra no lugar da caixa; no terminal ela já está no lugar do texto.
    setHidden(this.row, !term && !ready);
    if (this.tip) {
      setHidden(this.tip, !ready);
      setText(this.tip, `${composerTip(this.provider)} ${ATTACH_TIP}`);
    }
    setHidden(this.hint, term || mode.kind !== 'hint');
    setText(this.hint, mode.kind === 'hint' ? mode.text : '');
    this.syncButton();
    this.syncMenu();

    const state = this.states.get(key);
    const text = sendStatusText(state, Date.now(), this.providers.get(key) ?? this.provider);
    setText(this.status, text);
    setHidden(this.status, !text);
    this.status.classList.toggle('is-error', state?.phase === 'failed' || state?.phase === 'rejected');
    this.status.classList.toggle('is-ok', state?.phase === 'delivered');
    return mode.kind;
  }

  /**
   * Manda um texto pronto pelo agente da caixa (botão de resposta de uma pergunta de fim de turno, ui/reply.ts):
   * o texto entra na caixa e segue pelo mesmo caminho do Enter, então a linha de situação acompanha a entrega e,
   * se for recusado, o texto fica lá para tentar de novo. `false` = a caixa não está pronta para mandar.
   */
  sendReply(text: string): boolean {
    if (this.mode.kind !== 'ready' || !canSend(text)) return false;
    this.drafts.set(this.agentId, text);
    this.box.value = text;
    this.resize();
    void this.send();
    return true;
  }

  /** A caixa pode mandar agora (agente principal presente, recurso ligado, página local, plugin conectado). */
  get ready(): boolean {
    return this.mode.kind === 'ready';
  }

  // ---------------------------------------------------------------- internos

  private onKey(e: KeyboardEvent): void {
    // Os atalhos globais (F, T, P, /, setas...) não valem dentro da caixa. Com Ctrl/⌘ a tecla segue adiante
    // (Ctrl/⌘+F busca na conversa do terminal; os atalhos globais ignoram essas combinações).
    if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
    if (!this.menu.hidden) {
      const at = this.box.selectionStart ?? 0;
      const typed = this.options[0]?.file ? mentionQuery(this.box.value, at)?.query : commandQuery(this.box.value, at);
      const action = menuAction(e, typed ?? '', this.options[this.active]);
      if (action) {
        // Esc fecha só o menu (o próximo sai da caixa).
        e.preventDefault();
        e.stopPropagation();
        if (action === 'close') {
          this.menuClosed = true;
          this.syncMenu();
        } else if (action === 'pick') this.pick(this.active);
        else this.setActive(moveActive(this.active, this.options.length, action === 'next' ? 1 : -1));
        return;
      }
    }
    if (e.key === 'Escape') {
      // Esc só sai da caixa (o próximo fecha o terminal ou a gaveta).
      e.preventDefault();
      e.stopPropagation();
      if (this.opts.onEscape) this.opts.onEscape();
      else this.box.blur();
      return;
    }
    // No telefone não há Shift+Enter: Enter quebra a linha e quem manda é o botão.
    if (enterSends(e) && !matchMedia('(pointer: coarse)').matches) {
      e.preventDefault();
      void this.send();
    }
  }

  /**
   * Abre, atualiza ou fecha o menu conforme o texto e o cursor, com a caixa em foco: os comandos de barra (só no
   * Claude Code: é o plugin dele que manda a lista) ou os arquivos citados com `@`. Sem nada que case, fica fechado.
   */
  private syncMenu(): void {
    const box = this.box;
    const caret = box.selectionStart ?? 0;
    if (this.mode.kind !== 'ready' || document.activeElement !== box || this.menuClosed) return this.showMenu([]);
    const query = this.provider === 'claude' ? commandQuery(box.value, caret) : undefined;
    let options: CommandOption[];
    if (query !== undefined) {
      this.loadCommands(this.agentId);
      options = commandOptions(this.commandLists.get(this.agentId)?.list ?? [], query);
    } else {
      const mention = mentionQuery(box.value, caret);
      if (!mention) return this.showMenu([]);
      const hits = this.loadFiles(this.agentId, mention.query);
      // Busca a caminho: o menu de arquivos que já está na tela fica até ela chegar (sem piscar a cada letra).
      if (!hits && this.options[0]?.file) return;
      options = fileOptions(hits ?? []);
    }
    // A lista é a mesma (o cursor andou, a tecla soltou): o destaque fica; mudou, volta ao primeiro.
    const same = options.length === this.options.length && options.every((o, i) => o.name === this.options[i].name);
    this.showMenu(options, same ? this.active : 0);
  }

  /**
   * Os arquivos do projeto do agente que casam com `query`, se a busca já foi feita; senão undefined, e ela é pedida
   * quando a digitação parar um instante (o menu é atualizado quando chegar). Falha = nenhum arquivo.
   */
  private loadFiles(agentId: string, query: string): string[] | undefined {
    const key = `${agentId}\n${query}`;
    const hit = this.fileHits.get(key);
    if (hit || key === this.fileKey) return hit;
    this.fileKey = key;
    if (this.fileTimer) clearTimeout(this.fileTimer);
    this.fileTimer = setTimeout(() => {
      this.fileTimer = null;
      this.ctx.store
        .projectFiles(agentId, query)
        .catch(() => [] as string[])
        .then((files) => {
          this.fileHits.set(key, files);
          if (this.fileHits.size > FILE_SEARCH_CACHE) this.fileHits.delete(this.fileHits.keys().next().value as string);
          if (key === this.fileKey) {
            this.fileKey = '';
            this.syncMenu();
          }
        });
    }, FILE_SEARCH_DELAY_MS);
    return undefined;
  }

  private showMenu(options: CommandOption[], active = 0): void {
    const same = options.length === this.options.length && options.every((o, i) => o.name === this.options[i].name && o.description === this.options[i].description);
    this.options = options;
    const open = options.length > 0;
    setHidden(this.menu, !open);
    setAttr(this.box, 'aria-expanded', String(open));
    if (open) setAttr(this.menu, 'aria-label', options[0].file ? tr('Arquivos do projeto') : tr('Comandos de barra'));
    if (!same) {
      this.menu.replaceChildren(
        ...options.map((o, i) => {
          // Arquivo: o nome em destaque e a pasta ao lado; comando: `/nome` e a descrição.
          const path = o.file ? splitPath(o.name) : undefined;
          const item = h(
            'li',
            { class: `ui-msg__opt${o.panel ? ' is-panel' : ''}`, role: 'option', title: path ? o.name : undefined, attrs: { id: `${this.menu.id}-${i}` } },
            h('span', { class: 'ui-msg__opt-name', text: path ? path.name : `/${o.name}` }),
            h('span', { class: 'ui-msg__opt-desc', text: path ? path.dir : o.description }),
            o.panel ? h('span', { class: 'ui-msg__opt-tag', text: tr('só no terminal'), title: tr('Abre um painel no terminal da sessão, que o escritório não mostra') }) : null,
          );
          // mousedown (e não click): a caixa não perde o foco, e o menu não fecha antes da escolha.
          item.addEventListener('mousedown', (e) => {
            e.preventDefault();
            this.pick(i);
          });
          return item;
        }),
      );
    }
    this.setActive(open ? Math.min(active, options.length - 1) : 0);
  }

  private setActive(index: number): void {
    this.active = index;
    const items = this.menu.children;
    for (let i = 0; i < items.length; i++) {
      const on = i === index;
      items[i].classList.toggle('is-active', on);
      setAttr(items[i], 'aria-selected', String(on));
      if (on && !this.menu.hidden) (items[i] as HTMLElement).scrollIntoView({ block: 'nearest' });
    }
    setAttr(this.box, 'aria-activedescendant', this.menu.hidden || !items[index] ? null : items[index].id);
  }

  /**
   * Completa a caixa com o comando ou o arquivo escolhido; o menu fecha (o cursor fica depois dele, pronto para o
   * argumento ou o resto da mensagem).
   */
  private pick(index: number): void {
    const option = this.options[index];
    if (!option) return;
    const at = this.box.selectionStart ?? this.box.value.length;
    const mention = option.file ? mentionQuery(this.box.value, at) : undefined;
    if (option.file && !mention) return;
    const { value, caret } = mention ? applyMention(this.box.value, mention.start, at, option.name) : applyCommand(this.box.value, option.name);
    this.box.value = value.slice(0, MESSAGE_MAX);
    this.drafts.set(this.agentId, this.box.value);
    this.box.focus({ preventScroll: true });
    this.box.setSelectionRange(caret, caret);
    this.resize();
    this.syncButton();
    this.syncMenu();
  }

  /** Busca a lista de comandos do agente, se a que há é velha (ou não há). Falha = fica a que havia. */
  private loadCommands(agentId: string): void {
    const known = this.commandLists.get(agentId);
    const fresh = known && Date.now() - known.at < (known.list.length ? COMMANDS_FRESH_MS : COMMANDS_EMPTY_FRESH_MS);
    if (fresh || this.fetching.has(agentId)) return;
    this.fetching.add(agentId);
    this.ctx.store
      .sessionCommands(agentId)
      .then((list) => this.commandLists.set(agentId, { at: Date.now(), list }))
      .catch(() => undefined)
      .finally(() => {
        this.fetching.delete(agentId);
        if (agentId === this.agentId) this.syncMenu();
      });
  }

  /** Texto ditado: no cursor, se a caixa ainda é a de quem ditou; senão, no fim do rascunho daquele agente. */
  private insertDictated(text: string): void {
    const key = this.dictKey;
    if (key === this.agentId && !this.box.disabled) {
      const box = this.box;
      const { value, caret } = insertDictation(box.value, box.selectionStart ?? box.value.length, box.selectionEnd ?? box.value.length, text);
      box.value = value.slice(0, MESSAGE_MAX);
      this.drafts.set(key, box.value);
      this.resize();
      this.syncButton();
      box.focus({ preventScroll: true });
      box.setSelectionRange(caret, caret);
    } else {
      const cur = this.drafts.get(key) ?? '';
      this.drafts.set(key, insertDictation(cur, cur.length, cur.length, text).value.slice(0, MESSAGE_MAX));
    }
  }

  private sayDictation(text: string, error = false): void {
    if (this.dictTimer) clearTimeout(this.dictTimer);
    setText(this.dictStatus, text);
    setHidden(this.dictStatus, !text);
    this.dictStatus.classList.toggle('is-error', error);
    // Avisos de sucesso somem sozinhos; "Gravando…" e "Transcrevendo…" ficam até a próxima mudança.
    if (!error && !/…$/.test(text)) this.dictTimer = setTimeout(() => setHidden(this.dictStatus, true), 6_000);
  }

  /** Arquivos escolhidos, colados ou arrastados viram anexos do agente da caixa (no máximo 8). */
  private addFiles(files: File[]): void {
    this.files.set(this.agentId, [...(this.files.get(this.agentId) ?? []), ...files].slice(0, 8));
    this.renderFiles();
    this.syncButton();
  }

  private renderFiles(): void {
    const list = this.files.get(this.agentId) ?? [];
    setHidden(this.fileList, !list.length);
    this.fileList.replaceChildren(
      ...list.map((f) =>
        h(
          'li',
          { class: 'ui-msg__file' },
          h('span', { text: f.name }),
          h('button', {
            class: 'ui-msg__file-x',
            type: 'button',
            text: '×',
            attrs: { 'aria-label': tr('Tirar o anexo') },
            on: {
              click: () => {
                this.files.set(this.agentId, (this.files.get(this.agentId) ?? []).filter((x) => x !== f));
                this.renderFiles();
                this.syncButton();
              },
            },
          }),
        ),
      ),
    );
  }

  private toggleSpeech(): void {
    // Segundo toque para sempre: no iPhone (app da tela de início) o reconhecimento às vezes não dispara onend e o botão
    // ficava preso em "gravando".
    if (this.speech) {
      const rec = this.speech;
      try {
        rec.stop();
      } catch {
        /* já parado */
      }
      rec.onend?.();
      return;
    }
    const Ctor = speechCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = navigator.language || 'pt-BR';
    rec.interimResults = false;
    rec.continuous = false;
    this.dictKey = this.agentId;
    rec.onresult = (e) => {
      const text = Array.from(e.results).map((r) => r[0]?.transcript ?? '').join(' ');
      if (text.trim()) this.insertDictated(text);
    };
    rec.onerror = (e) => this.sayDictation(e.error === 'not-allowed' ? tr('Sem permissão para usar o microfone.') : tr('Não deu para ouvir: {0}', [e.error]), true);
    // Trava de segurança: sem fim em 60 s (iPhone sem resposta do serviço de voz), solta o botão.
    const guard = setTimeout(() => rec.onend?.(), 60_000);
    rec.onend = () => {
      clearTimeout(guard);
      if (this.speech !== rec) return;
      this.speech = null;
      this.speechBtn.classList.remove('is-recording');
      this.speechBtn.setAttribute('aria-pressed', 'false');
    };
    this.speech = rec;
    this.speechBtn.classList.add('is-recording');
    this.speechBtn.setAttribute('aria-pressed', 'true');
    try {
      rec.start();
    } catch {
      rec.onend?.();
    }
  }

  private syncButton(): void {
    const hasFiles = (this.files.get(this.agentId)?.length ?? 0) > 0;
    this.sendBtn.disabled = this.mode.kind !== 'ready' || !(canSend(this.box.value) || (hasFiles && this.box.value.length <= MESSAGE_MAX)) || this.states.get(this.agentId)?.phase === 'sending';
  }

  /** Cresce com o texto até o limite do CSS (~6 linhas; depois rola). Escondida, mede quando aparecer. */
  private resize(): void {
    const box = this.box;
    if (!box.isConnected || box.offsetParent === null) return;
    box.style.height = 'auto';
    box.style.height = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`;
  }

  private setState(agentId: string, state: SendState): void {
    this.states.set(agentId, state);
    if (agentId === this.agentId) this.syncButton();
    this.ctx.invalidate();
  }

  /** Manda um texto pronto ao agente desta conversa (sem mexer no rascunho que você está escrevendo). */
  async sendText(text: string): Promise<void> {
    const prev = this.box.value;
    this.box.value = text;
    await this.send();
    this.box.value = prev;
    this.resize();
  }

  private async send(): Promise<void> {
    const agentId = this.agentId;
    const raw = this.box.value;
    const files = this.files.get(agentId) ?? [];
    if (this.mode.kind !== 'ready' || !(canSend(raw) || (files.length && raw.length <= MESSAGE_MAX)) || this.states.get(agentId)?.phase === 'sending') return;
    this.providers.set(agentId, this.provider);
    this.setState(agentId, { phase: 'sending', at: Date.now() });
    // Sessão sem o plugin de mensagens: retoma a sessão num terminal daqui com o texto (sem anexos por esse caminho).
    if (this.mode.kind === 'ready' && this.mode.resume) {
      if (files.length) return this.setState(agentId, { phase: 'rejected', error: tr('Anexos não vão por aqui nesta conversa: mande só o texto.'), at: Date.now() });
      try {
        const res = await fetch('/api/messages/resume', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agentId, text: messageText(raw) }) });
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) return this.setState(agentId, { phase: 'rejected', error: body.error ?? OFFLINE_ERROR, at: Date.now() });
      } catch {
        return this.setState(agentId, { phase: 'rejected', error: OFFLINE_ERROR, at: Date.now() });
      }
      this.drafts.delete(agentId);
      if (this.agentId === agentId) {
        this.box.value = '';
        this.resize();
      }
      this.setState(agentId, { phase: 'delivered', at: Date.now() });
      this.onSent?.(agentId, messageText(raw));
      return;
    }
    let r: { message: OutboxMessage } | { error: string };
    try {
      const ids: string[] = [];
      for (const f of files) ids.push(await uploadAttachment(f));
      r = await this.ctx.store.sendMessage(agentId, messageText(raw), ids);
    } catch (err) {
      if (files.length) {
        this.setState(agentId, { phase: 'rejected', error: (err as Error).message || OFFLINE_ERROR, at: Date.now() });
        return;
      }
      r = { error: OFFLINE_ERROR };
    }
    if ('error' in r) {
      // Recusada: o texto continua na caixa para tentar de novo.
      this.setState(agentId, { phase: 'rejected', error: r.error, at: Date.now() });
      return;
    }
    this.files.delete(agentId);
    this.renderFiles();
    // Na fila: a caixa esvazia (a não ser que você tenha continuado a escrever enquanto o envio ia).
    if ((this.drafts.get(agentId) ?? '') === raw) {
      this.drafts.delete(agentId);
      if (this.agentId === agentId && this.box.value === raw) {
        this.box.value = '';
        this.resize();
      }
    }
    const m = r.message;
    this.setState(agentId, { phase: m.status, id: m.id, error: m.error, at: Date.now() });
    if (m.status !== 'failed') this.onSent?.(agentId, messageText(raw));
    if (!isSettled(m.status)) this.poll(agentId, m.id, Date.now());
  }

  /** Consulta a situação até ela se resolver (ou o prazo acabar). Para quando outro envio toma a linha de situação. */
  private poll(agentId: string, id: string, since: number): void {
    const step = async () => {
      if (this.states.get(agentId)?.id !== id) return;
      let m: OutboxMessage | null | undefined;
      try {
        m = await this.ctx.store.messageStatus(id);
      } catch {
        // Sem conexão agora: tenta de novo na próxima volta.
      }
      const cur = this.states.get(agentId);
      if (cur?.id !== id) return;
      const now = Date.now();
      if (m === null) return this.setState(agentId, { phase: 'failed', id, error: LOST_ERROR, at: now });
      if (m && (m.status !== cur.phase || m.error !== cur.error)) this.setState(agentId, { phase: m.status, id, error: m.error, at: now });
      if (m && isSettled(m.status)) return;
      const elapsed = now - since;
      if (elapsed >= POLL_LIMIT_MS) return this.setState(agentId, { phase: 'failed', id, error: timeoutError(this.providers.get(agentId)), at: now });
      setTimeout(() => void step(), pollDelay(elapsed));
    };
    setTimeout(() => void step(), pollDelay(0));
  }
}
