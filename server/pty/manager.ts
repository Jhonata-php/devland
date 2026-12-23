// Terminal interativo: o DevLand abre o Claude Code num pseudo-terminal (node-pty) e o navegador mostra e
// controla esse terminal (xterm.js). Saída via SSE em GET /api/pty/:id/stream; entrada, redimensionamento e
// encerramento via POST (rotas em http/pty.ts).
//
// Três usos: sessão nova numa pasta; "assumir" uma sessão aberta noutro terminal (o processo de lá é
// encerrado e a mesma conversa continua aqui com `claude --resume`); e encerrar um agente, esteja ele aqui
// ou noutro terminal (só processos que o registro de sessões do Claude Code confirma como sessão e cujo início
// e executável batem com o registro: pty/procinfo.ts).
//
// Segurança: quem controla um terminal destes executa comandos na máquina. O recurso é opt-in (DEVLAND_PTY=1),
// as rotas só aceitam conexões do próprio computador (ver http/pty.ts) e ele fica desligado no Docker.
import { stripAnsi } from '../../shared/oauth-url';
import { isModelId, type ModelId } from '../../shared/models';
import { runAsOptions } from '../spawn/runas';
import { chmodSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import type { PtyInfo, PtyStatus } from '../../shared/types';
import { frame } from '../http/sse';
import { errMsg, log } from '../log';
import { pidAlive } from '../sources/registry';
import { descendsFrom, readParents, readProcInfo, sameProcess, type ProcInfo, type ProcParent, type RegisteredProc } from './procinfo';
import { killWithConsoleReset } from './winkill';
import { copyTranscript } from './transcript-copy';
import { transcriptCwd } from './live-agents';
import { claudeConfigFile, copyTrust } from './trust';
import { tr } from '../../shared/i18n';
import { claudeLaunch, isExecutableFile } from '../claude-bin';

export { claudeBinFrom, findExecutable, isExecutableFile } from '../claude-bin';

/** O que o gerenciador usa do node-pty (permite trocar nos testes). */
export interface PtyProcess {
  readonly pid: number;
  onData(cb: (data: string) => void): void;
  onExit(cb: (e: { exitCode: number }) => void): void;
  write(data: string): void;
  resize(cols: number, rows: number): void;
  kill(): void;
  /** O terminal vive noutro processo (host-client.ts): encerrar o servidor não o encerra. */
  readonly persistent?: boolean;
  /** Com `persistent`: o PID só existe depois que o processo de lá abre; rejeita se não abrir. */
  readonly ready?: Promise<void>;
  /** Guarda os dados do terminal no hospedeiro, para o próximo servidor. */
  meta?(info: PtyInfo): void;
  /** Tira o terminal encerrado do hospedeiro. */
  forget?(): void;
}

/** `args` em texto: linha de comando já escapada, repassada como está (só no Windows, como no node-pty). */
export type SpawnPty = (file: string, args: string[] | string, opts: { cwd: string; cols: number; rows: number; env: NodeJS.ProcessEnv }) => PtyProcess;

export interface PtyAccount {
  id: string;
  /** Pasta de configuração da conta (vira CLAUDE_CONFIG_DIR, exceto a padrão). */
  dir: string;
  isDefault: boolean;
}

/** O que o gerenciador precisa saber de um agente principal para encerrá-lo ou assumi-lo. */
export interface PtyAgentRef {
  id: string;
  kind: 'main' | 'sub';
  account: string;
  sessionId: string;
  cwd?: string;
}

/**
 * Tela de um terminal no servidor: recebe a saída e devolve, para quem conecta depois (ou troca de aba), uma
 * sequência que reconstrói a tela atual com os modos que o programa ligou (colagem entre colchetes, teclas de
 * aplicação, tela alternativa). `write` pode processar depois: o callback avisa quando aquele trecho entrou.
 */
export interface PtyScreen {
  write(data: string, done?: () => void): void;
  resize(cols: number, rows: number): void;
  serialize(): string;
  dispose(): void;
}

export type ScreenFactory = (cols: number, rows: number) => PtyScreen;

export interface PtyManagerOptions {
  spawn: SpawnPty | null;
  /** Por que o recurso está desligado (quando `spawn` é null). */
  disabledReason?: string;
  claudeBin: string;
  /** Executável do Codex (`codex`); ausente = sem o botão de abrir o Codex. */
  codexBin?: string;
  /** Contas do Codex (pasta = CODEX_HOME). */
  codexAccounts?: () => PtyAccount[];
  accounts: () => PtyAccount[];
  /** Sessão nova sem conta pedida: id da conta com mais folga de uso (padrão: a conta padrão). */
  pickAccount?: (accounts: PtyAccount[]) => string | undefined;
  /** A conversa ainda está aberta em algum lugar (no escritório)? Retomar pelo histórico só vale para as encerradas. */
  sessionOpen?: (account: string, sessionId: string) => boolean;
  agent: (id: string) => PtyAgentRef | undefined;
  onChange: () => void;
  env?: NodeJS.ProcessEnv;
  now?: () => number;
  /**
   * Encerra um processo de fora (testes). Padrão: no Windows, encerra e limpa os modos do terminal dele
   * (pty/winkill.ts, que confere de novo o início exato); nos outros, SIGTERM (o Claude Code sai e limpa sozinho).
   */
  killPid?: (pid: number, proc: ProcInfo) => void | Promise<void>;
  /** Encerra à força quando o processo não sai a tempo ao assumir (padrão: SIGKILL; no Windows, TerminateProcess). */
  forceKill?: (pid: number) => void;
  /** Início e executável de um processo vivo (padrão: pty/procinfo.ts). */
  procInfo?: (pid: number) => Promise<ProcInfo | undefined>;
  /** Lê `<conta>/sessions/<pid>.json` (testes). */
  readSession?: (accountDir: string, pid: number) => unknown;
  /**
   * A sessão já tem conversa gravada (`<conta>/projects/<pasta>/<sessão>.jsonl`)? Sem ela, `claude --resume` sai com
   * "No conversation found": assumir uma sessão que ainda não recebeu nenhuma mensagem abre uma nova (testes).
   */
  hasConversation?: (accountDir: string, sessionId: string) => boolean;
  /** PIDs com registro em `<conta>/sessions/` (testes). */
  sessionPids?: (accountDir: string) => number[];
  /** Pai de cada processo vivo (padrão: pty/procinfo.ts). */
  parents?: () => Promise<Map<number, ProcParent>>;
  /** Tela de cada terminal, reproduzida para quem conecta (padrão: só a saída bruta; ver pty/screen.ts). */
  createScreen?: ScreenFactory;
  isAlive?: (pid: number) => boolean;
  sleep?: (ms: number) => Promise<void>;
}

/** Saída bruta guardada por terminal quando não há o @xterm/headless (ver rawScreen). */
const MAX_SCROLLBACK = 512 * 1024;
/** Terminais encerrados continuam na lista por um tempo, para a tela final ainda poder ser vista. */
const EXITED_KEEP_MS = 10 * 60_000;
export const MAX_PTYS = 12;
/** Quanto esperar o processo de fora sair antes de retomar a sessão aqui (depois, encerra à força). */
const TAKEOVER_WAIT_MS = 5_000;
/** Depois de encerrar à força: quanto mais esperar. */
const FORCE_WAIT_MS = 3_000;
const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Id de agente principal: "<conta>:<pid>". */
const MAIN_ID = /^(.+):(\d+)$/;
/**
 * Quando o processo aberto não é o próprio Claude Code (um .bat, um wrapper): por quanto tempo procurar, no registro
 * de sessões, um PID novo que descenda dele, e de quanto em quanto tempo.
 */
const ADOPT_EVERY_MS = 1_000;
const ADOPT_TRIES = 120;

/**
 * Variáveis que o Claude Code põe no ambiente das próprias ferramentas. Se o DevLand foi iniciado de dentro
 * de uma sessão, o Claude aberto aqui se acharia uma sessão-filha (e desligaria o transcript).
 */
const INHERITED_SESSION_VARS = [
  'CLAUDECODE',
  'AI_AGENT',
  'CLAUDE_PID',
  'CLAUDE_EFFORT',
  'CLAUDE_CODE_CHILD_SESSION',
  'CLAUDE_CODE_SESSION_ID',
  'CLAUDE_CODE_SESSION_ATTENDED',
  'CLAUDE_CODE_ENTRYPOINT',
  'CLAUDE_CODE_EXECPATH',
  'CLAUDE_CODE_MESSAGING_SOCKET',
  'CLAUDE_CODE_MESSAGING_TOKEN',
  'CLAUDE_CODE_SSE_PORT',
];

/**
 * Sem o @xterm/headless: guarda a saída bruta, cortada no começo de uma linha (nunca no meio de uma sequência
 * de escape). Os modos ligados lá no começo podem se perder ao reproduzir.
 */
export function rawScreen(): PtyScreen {
  let buffer = '';
  return {
    write(data, done) {
      buffer += data;
      if (buffer.length > MAX_SCROLLBACK) {
        const cut = buffer.indexOf('\n', buffer.length - MAX_SCROLLBACK);
        buffer = cut === -1 ? '' : buffer.slice(cut + 1);
      }
      done?.();
    },
    resize() {},
    serialize: () => buffer,
    dispose() {
      buffer = '';
    },
  };
}

interface Pty {
  info: PtyInfo;
  proc: PtyProcess;
  screen: PtyScreen;
  clients: Set<ServerResponse>;
  /** Conectando: guardam a saída nova numa fila até a tela guardada ficar pronta. */
  pending: Map<ServerResponse, string[]>;
}

/** Sessão aberta noutro terminal, conferida: o PID e o que o sistema diz dele. */
interface ExternalProc {
  pid: number;
  proc: ProcInfo;
  /** De onde a sessão veio (registro do Claude Code): 'cli' = terminal; 'claude-desktop' = app do Claude. */
  entrypoint?: string;
}

/** Sessão do app do Claude (ou outro app que reabre a própria sessão): encerrar lá não adianta, o app reabre na conta dele. */
function appOwned(entrypoint: string | undefined): boolean {
  return !!entrypoint && entrypoint !== 'cli';
}

/** O que uma sessão nova precisa, já validado (pasta, conta e tamanho). */
interface SpawnPlan {
  cwd: string;
  account: PtyAccount;
  cols: number;
  rows: number;
  /** Apelido do modelo (`claude --model`); ausente = o padrão da conta. */
  model?: ModelId;
}

export class PtyError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export class PtyManager {
  private ptys = new Map<string, Pty>();
  private seq = 0;
  /** "Assumir" em andamento por agente: um duplo clique (ou duas abas) recebe o mesmo resultado. */
  private takeovers = new Map<string, Promise<PtyInfo>>();
  private readonly now: () => number;
  private readonly killPid: (pid: number, proc: ProcInfo) => void | Promise<void>;
  private readonly forceKill: (pid: number) => void;
  private readonly procInfo: (pid: number) => Promise<ProcInfo | undefined>;
  private readonly readSession: (accountDir: string, pid: number) => unknown;
  private readonly hasConversation: (accountDir: string, sessionId: string) => boolean;
  private readonly sessionPids: (accountDir: string) => number[];
  private readonly parents: () => Promise<Map<number, ProcParent>>;
  private readonly createScreen: ScreenFactory;
  private readonly isAlive: (pid: number) => boolean;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(private readonly opts: PtyManagerOptions) {
    this.now = opts.now ?? Date.now;
    this.procInfo = opts.procInfo ?? ((pid) => readProcInfo(pid));
    this.killPid =
      opts.killPid ??
      (process.platform === 'win32'
        ? (pid, proc) => killWithConsoleReset(pid, proc.fileTime ?? '', () => this.stillSame(pid, proc))
        : (pid) => void process.kill(pid, 'SIGTERM'));
    this.forceKill = opts.forceKill ?? ((pid) => void process.kill(pid, 'SIGKILL'));
    this.readSession = opts.readSession ?? ((dir, pid) => JSON.parse(readFileSync(join(dir, 'sessions', `${pid}.json`), 'utf8')));
    this.hasConversation = opts.hasConversation ?? conversationExists;
    this.sessionPids = opts.sessionPids ?? sessionPidsIn;
    this.parents = opts.parents ?? (() => readParents());
    this.createScreen = opts.createScreen ?? (() => rawScreen());
    this.isAlive = opts.isAlive ?? pidAlive;
    // unref: a procura do PID (adopt) não segura o processo aberto sozinha.
    this.sleep = opts.sleep ?? ((ms) => new Promise((ok) => setTimeout(ok, ms).unref()));
  }

  status(): PtyStatus {
    return this.opts.spawn ? { enabled: true } : { enabled: false, reason: this.opts.disabledReason ?? tr('indisponível') };
  }

  /** Terminais que ficaram vivos no hospedeiro enquanto o servidor estava fora: voltam com a mesma tela. */
  restore(terms: { proc: PtyProcess; cols: number; rows: number; meta?: unknown; screen: string; exitCode?: number }[]): number {
    let count = 0;
    for (const t of terms) {
      const info = t.meta as PtyInfo | undefined;
      if (!info?.id || !info.account) {
        t.proc.kill();
        continue;
      }
      // pid 0: o servidor caiu antes de saber o PID. Com um intermediário (adopt), o PID guardado é o do Claude Code.
      const restored: PtyInfo = info.pid ? { ...info } : { ...info, pid: t.proc.pid, agentId: `${info.account}:${t.proc.pid}` };
      const screen = this.createScreen(t.cols, t.rows);
      screen.write(t.screen);
      this.seq = Math.max(this.seq, Number(/^p(\d+)-/.exec(info.id)?.[1] ?? 0));
      if (t.exitCode !== undefined) {
        restored.exitCode = t.exitCode;
        restored.exitedAt ??= this.now();
      }
      const pty: Pty = { info: restored, proc: t.proc, screen, clients: new Set(), pending: new Map() };
      this.ptys.set(info.id, pty);
      this.wire(pty);
      count++;
    }
    if (count) this.opts.onChange();
    return count;
  }

  /** Um terminal daqui, vivo, já está com esta conversa? (A retomada ao subir não pode abrir uma segunda.) */
  holds(accountId: string, sessionId: string): boolean {
    const dir = this.opts.accounts().find((a) => a.id === accountId)?.dir;
    return [...this.ptys.values()].some((t) => {
      if (t.info.account !== accountId || t.info.exitedAt !== undefined) return false;
      if (t.info.resumed === sessionId) return true;
      try {
        return !!dir && (this.readSession(dir, t.info.pid) as { sessionId?: unknown }).sessionId === sessionId;
      } catch {
        return false;
      }
    });
  }

  /** Os dados do terminal depois de o processo abrir de verdade (com o PID); falha se ele não abriu. */
  async settled(id: string): Promise<PtyInfo> {
    const pty = this.get(id);
    try {
      await pty.proc.ready;
    } catch (err) {
      this.drop(id);
      this.opts.onChange();
      throw new PtyError(500, tr('não consegui abrir o {0}: {1}', ['Claude Code', errMsg(err)]));
    }
    return { ...pty.info };
  }

  list(): PtyInfo[] {
    const now = this.now();
    for (const [id, t] of this.ptys) {
      if (t.info.exitedAt !== undefined && now - t.info.exitedAt > EXITED_KEEP_MS) this.drop(id);
    }
    return [...this.ptys.values()].map((t) => ({ ...t.info }));
  }

  /** Abre uma sessão nova do Claude Code na pasta (`cwd` absoluto), na conta pedida (ou na padrão). */
  create(p: { cwd: unknown; account?: unknown; cols?: unknown; rows?: unknown; model?: unknown }): PtyInfo {
    return this.spawn(this.plan(p, this.takeovers.size));
  }

  /**
   * Abre o Codex (terminal interativo) na pasta, com o primeiro pedido já passado ao `codex`. Conta = pasta do Codex
   * (CODEX_HOME); sem conta pedida, a primeira. O agente aparece no escritório pelos arquivos de sessão do Codex.
   */
  createCodex(p: { cwd: unknown; account?: unknown; prompt?: unknown; cols?: unknown; rows?: unknown }): PtyInfo {
    if (!this.opts.spawn) throw new PtyError(503, tr('terminal desligado: {0}', [this.opts.disabledReason ?? tr('indisponível')]));
    if (!this.opts.codexBin) throw new PtyError(503, tr('o Codex não está instalado neste servidor'));
    if (typeof p.cwd !== 'string' || !isAbsolute(p.cwd)) throw new PtyError(400, tr('informe a pasta do projeto (caminho absoluto)'));
    const cwd = resolve(p.cwd);
    let isDir = false;
    try {
      isDir = statSync(cwd).isDirectory();
    } catch {
      // tratado abaixo
    }
    if (!isDir) throw new PtyError(400, tr('pasta não encontrada: {0}', [cwd]));
    const list = this.opts.codexAccounts?.() ?? [];
    const account = typeof p.account === 'string' && p.account ? list.find((a) => a.id === p.account) : list[0];
    if (!account) throw new PtyError(400, tr('Conecte uma conta do Codex antes (Contas › Conectar conta).'));
    const running = [...this.ptys.values()].filter((t) => t.info.exitedAt === undefined).length;
    if (running + this.takeovers.size >= MAX_PTYS) throw new PtyError(429, tr('limite de {0} terminais abertos', [MAX_PTYS]));
    const prompt = typeof p.prompt === 'string' && p.prompt.trim() && p.prompt.length <= 20_000 ? p.prompt : undefined;
    return this.spawn({ cwd, account, cols: clampInt(p.cols, 20, 400, 100), rows: clampInt(p.rows, 5, 200, 30) }, { codex: true, ...(prompt ? { prompt } : {}) });
  }

  /** Retoma a conversa de uma sessão (`claude --resume`) na pasta e conta dela: o escritório volta a ver o agente. */
  resume(p: { cwd: string; account: string; sessionId: string }): PtyInfo {
    if (!/^[\w-]{8,64}$/.test(p.sessionId)) throw new PtyError(400, tr('sessão inválida'));
    return this.spawn(this.plan({ cwd: p.cwd, account: p.account }, this.takeovers.size), { resume: p.sessionId });
  }

  /** Histórico: retoma uma conversa encerrada (`claude --resume`) na conta dela e na pasta gravada no histórico. */
  resumeClosed(p: { account: unknown; sessionId: unknown }): PtyInfo {
    if (typeof p.sessionId !== 'string' || !SESSION_ID.test(p.sessionId)) throw new PtyError(400, tr('sessão inválida'));
    const account = this.opts.accounts().find((a) => a.id === p.account);
    if (!account) throw new PtyError(400, tr('conta desconhecida'));
    if (this.opts.sessionOpen?.(account.id, p.sessionId) || this.resumedElsewhere(p.sessionId, '')) throw new PtyError(409, tr('esta conversa ainda está aberta'));
    const projects = join(account.dir, 'projects');
    let cwd: string | undefined;
    try {
      for (const dir of readdirSync(projects)) {
        const file = join(projects, dir, `${p.sessionId}.jsonl`);
        if (existsSync(file)) {
          cwd = transcriptCwd(file, 16 * 1024 * 1024);
          break;
        }
      }
    } catch {
      // sem pasta de projetos
    }
    if (!cwd) throw new PtyError(404, tr('não achei o histórico desta conversa na conta de origem'));
    return this.resume({ cwd, account: account.id, sessionId: p.sessionId });
  }

  /**
   * Encerra um agente principal. Aberto aqui: fecha o pty. Aberto noutro terminal: encerra o processo, mas só
   * se o registro de sessões da conta confirmar que aquele PID é aquela sessão do Claude Code (e o processo vivo
   * com esse PID começou quando o registro diz e é o Claude Code).
   */
  async stop(agentId: string): Promise<void> {
    const own = this.byAgent(agentId);
    if (own) {
      this.kill(own);
      return;
    }
    const ext = await this.external(agentId);
    try {
      await this.killPid(ext.pid, ext.proc);
    } catch (err) {
      throw new PtyError(500, tr('não consegui encerrar a sessão: {0}', [errMsg(err)]));
    }
    log.info(tr('Agente {0} encerrado pelo escritório.', [agentId]));
  }

  /**
   * Limite da conta estourado: leva a conversa (mesma sessão e mesmo histórico) para outra conta do Claude e retoma lá.
   * Confere tudo antes de encerrar o agente de agora; o histórico é copiado para a conta nova (pty/transcript-copy.ts).
   */
  /** Encerra todos os terminais desta conta e espera saírem. false = algum continuou vivo. */
  async closeAccount(accountId: string, waitMs = 8_000): Promise<boolean> {
    const alive = () => [...this.ptys.values()].filter((t) => t.info.account === accountId && t.info.exitedAt === undefined);
    for (const t of alive()) this.kill(t);
    for (const end = Date.now() + waitMs; alive().length && Date.now() < end; ) await new Promise((r) => setTimeout(r, 200));
    return !alive().length;
  }

  async switchAccount(agentId: string, accountId: unknown, prompt?: string): Promise<PtyInfo> {
    const agent = this.mainAgent(agentId);
    if (typeof accountId !== 'string' || !accountId || accountId === agent.account) throw new PtyError(400, tr('escolha outra conta'));
    if (!SESSION_ID.test(agent.sessionId)) throw new PtyError(409, tr('sessão sem id válido para retomar'));
    if (!agent.cwd) throw new PtyError(409, tr('não sei a pasta desta sessão'));
    const accounts = this.opts.accounts();
    const from = accounts.find((a) => a.id === agent.account);
    const to = accounts.find((a) => a.id === accountId);
    if (!from || !to) throw new PtyError(400, tr('conta desconhecida'));
    // Clique repetido (ou o app reabriu a sessão na conta antiga): a conversa já continua num terminal daqui.
    const dup = this.resumedElsewhere(agent.sessionId, agentId);
    if (dup) throw new PtyError(409, tr('esta conversa já continua na conta {0}, num terminal do DevLand', [dup.info.account]));
    // Sessão do app do Claude: não encerra lá (o app reabriria na conta antiga e a conversa ficaria em dobro); a conversa
    // segue na conta nova num terminal daqui e a do app fica parada.
    const keepOrigin = !this.byAgent(agentId) && appOwned((await this.external(agentId)).entrypoint);
    const plan = this.plan({ cwd: agent.cwd, account: to.id }, this.takeovers.size);
    if (!copyTranscript(from.dir, to.dir, agent.sessionId)) throw new PtyError(409, tr('não achei o histórico desta conversa na conta de origem'));
    // Sem isso a sessão retomada para na pergunta "você confia nesta pasta?" da conta nova e não continua.
    if (!copyTrust(claudeConfigFile(from.dir, from.isDefault), claudeConfigFile(to.dir, to.isDefault), agent.cwd)) log.warn(tr('A {0} ainda não confia na pasta {1}: o Claude Code vai perguntar antes de continuar.', [to.id, agent.cwd]));
    if (!keepOrigin) await this.stop(agentId);
    const info = await this.settled(this.spawn(plan, { resume: agent.sessionId, ...(keepOrigin ? {} : { from: agentId }), ...(prompt ? { prompt } : {}) }).id);
    log.info(tr('Agente {0} passou da conta {1} para a {2} (sessão {3}).', [agentId, from.id, to.id, agent.sessionId]));
    return info;
  }

  /**
   * Assume uma sessão aberta noutro terminal: encerra o processo de lá, espera ele sair e continua a mesma
   * conversa aqui (`claude --resume <sessão>`, na pasta e na conta originais). O que pode impedir a sessão nova
   * (pasta, conta, limite) é conferido antes de encerrar a de lá; pedidos repetidos esperam o primeiro.
   */
  takeover(agentId: string, size: { cols?: unknown; rows?: unknown; model?: unknown } = {}, prompt?: string): Promise<PtyInfo> {
    const pending = this.takeovers.get(agentId);
    if (pending) return pending;
    const run = this.doTakeover(agentId, size, prompt).finally(() => this.takeovers.delete(agentId));
    this.takeovers.set(agentId, run);
    return run;
  }

  /**
   * Mensagem para uma sessão sem o plugin de mensagens (ex.: sessão de segundo plano parada): se ela já está num
   * terminal daqui, cola o texto e aperta Enter; senão assume a sessão com o texto como primeiro pedido
   * (`claude --resume <sessão> -- <texto>`).
   */
  async sendMessage(agentId: string, text: string): Promise<PtyInfo> {
    const own = this.byAgent(agentId);
    if (own) {
      own.proc.write(`\u001b[200~${text}\u001b[201~`);
      setTimeout(() => {
        try {
          own.proc.write('\r');
        } catch {
          // terminal fechou no meio
        }
      }, 150);
      return { ...own.info };
    }
    return this.takeover(agentId, {}, text);
  }

  private async doTakeover(agentId: string, size: { cols?: unknown; rows?: unknown; model?: unknown }, prompt?: string): Promise<PtyInfo> {
    // Um tique: o pedido já está em this.takeovers (conta no limite abaixo como "esta" tomada).
    await Promise.resolve();
    if (!this.opts.spawn) throw new PtyError(503, tr('terminal desligado: {0}', [this.opts.disabledReason ?? tr('indisponível')]));
    const own = this.byAgent(agentId);
    if (own) return { ...own.info };
    const agent = this.mainAgent(agentId);
    if (!SESSION_ID.test(agent.sessionId)) throw new PtyError(409, tr('sessão sem id válido para retomar'));
    if (!agent.cwd) throw new PtyError(409, tr('não sei a pasta desta sessão'));
    // As outras tomadas em andamento já têm uma vaga prometida.
    const plan = this.plan({ cwd: agent.cwd, account: agent.account, cols: size.cols, rows: size.rows, model: size.model }, this.takeovers.size - 1);
    const ext = await this.external(agentId);
    if (appOwned(ext.entrypoint)) throw new PtyError(409, tr('esta sessão é do app do Claude: continue por lá (encerrar aqui faria o app reabri-la)'));
    const dup = this.resumedElsewhere(agent.sessionId, agentId);
    if (dup) return { ...dup.info };
    try {
      await this.killPid(ext.pid, ext.proc);
    } catch (err) {
      throw new PtyError(500, tr('não consegui encerrar a sessão no outro terminal: {0}', [errMsg(err)]));
    }
    if (!(await this.waitExit(ext.pid, TAKEOVER_WAIT_MS))) {
      // Não saiu a tempo: encerra à força (se ainda for o mesmo processo) e espera mais um pouco.
      log.warn(tr('Agente {0} não encerrou em {1} s: encerrando à força.', [agentId, TAKEOVER_WAIT_MS / 1000]));
      try {
        if (await this.stillSame(ext.pid, ext.proc)) this.forceKill(ext.pid);
      } catch (err) {
        log.warn(tr('Falha ao encerrar à força o processo {0}: {1}', [ext.pid, errMsg(err)]));
      }
      if (!(await this.waitExit(ext.pid, FORCE_WAIT_MS))) {
        throw new PtyError(500, tr('a sessão no outro terminal não encerrou nem à força; ela continua aberta lá'));
      }
    }
    let info: PtyInfo;
    try {
      // Sessão que ainda não recebeu nenhuma mensagem: não há o que retomar (nada se perde abrindo uma nova).
      const resume = this.hasConversation(plan.account.dir, agent.sessionId) ? agent.sessionId : undefined;
      if (!resume) log.info(tr('Agente {0} ainda não tinha conversa: abrindo uma sessão nova na mesma pasta.', [agentId]));
      info = await this.settled(this.spawn(plan, { resume, from: agentId, prompt }).id);
    } catch (err) {
      // A sessão de lá já foi encerrada: dizer como continuar a conversa.
      throw new PtyError(500, tr('a sessão foi encerrada no outro terminal, mas não abriu aqui ({0}); para continuar: claude --resume {1}', [errMsg(err), agent.sessionId]));
    }
    log.info(tr('Agente {0} assumido pelo escritório (sessão {1}).', [agentId, agent.sessionId]));
    return info;
  }

  /** Conecta um cliente SSE: a tela atual primeiro, depois a saída ao vivo. */
  attach(id: string, req: IncomingMessage, res: ServerResponse): void {
    const pty = this.get(id);
    req.socket.setTimeout(0);
    req.socket.setNoDelay(true);
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write('retry: 2000\n\n');
    // A saída que chega enquanto a tela termina de processar o que veio antes vai para a fila deste cliente.
    const queue: string[] = [];
    pty.pending.set(res, queue);
    const drop = () => {
      pty.pending.delete(res);
      pty.clients.delete(res);
    };
    req.on('close', drop);
    res.on('close', drop);
    res.on('error', drop);
    pty.screen.write('', () => {
      if (!pty.pending.delete(res) || res.writableEnded) return;
      res.write(frame('reset', pty.screen.serialize()));
      for (const data of queue) res.write(frame('data', data));
      if (pty.info.exitedAt !== undefined) res.write(frame('exit', { code: pty.info.exitCode ?? 0 }));
      pty.clients.add(res);
    });
  }

  /** Texto da tela (sem as sequências de controle): serve para achar o link de login que o Claude Code imprime. */
  screenText(id: string): string {
    return stripAnsi(this.get(id).screen.serialize());
  }

  input(id: string, data: unknown): void {
    if (typeof data !== 'string' || data.length > 64 * 1024) throw new PtyError(400, tr('entrada inválida'));
    this.running(id).proc.write(data);
  }

  resize(id: string, cols: unknown, rows: unknown): void {
    const pty = this.running(id);
    const c = clampInt(cols, 20, 400, 100);
    const r = clampInt(rows, 5, 200, 30);
    pty.proc.resize(c, r);
    pty.screen.resize(c, r);
  }

  /** Encerra o processo (ainda rodando) ou tira da lista (já encerrado). */
  close(id: string): void {
    const pty = this.get(id);
    if (pty.info.exitedAt === undefined) this.kill(pty);
    else {
      this.drop(id);
      this.opts.onChange();
    }
  }

  stopAll(): void {
    for (const t of this.ptys.values()) {
      for (const c of t.clients) c.end();
      for (const c of t.pending.keys()) c.end();
      t.screen.dispose();
      // No hospedeiro os agentes seguem trabalhando; o próximo servidor os recebe de volta (restore).
      if (t.info.exitedAt === undefined && !t.proc.persistent) {
        try {
          t.proc.kill();
        } catch {
          // encerrando o servidor: nada a fazer
        }
      }
    }
    this.ptys.clear();
  }

  /** Valida o pedido de uma sessão nova (`reserved`: vagas já prometidas a tomadas em andamento). */
  private plan(p: { cwd: unknown; account?: unknown; cols?: unknown; rows?: unknown; model?: unknown }, reserved = 0): SpawnPlan {
    if (!this.opts.spawn) throw new PtyError(503, tr('terminal desligado: {0}', [this.opts.disabledReason ?? tr('indisponível')]));
    // Antes de tudo (o "assumir" encerra a sessão de lá depois daqui): um claude que não roda abriria um terminal que
    // sai na hora.
    if (!isExecutableFile(this.opts.claudeBin)) throw new PtyError(503, tr('o executável do Claude Code não roda: {0} (confira o DEVLAND_CLAUDE_BIN)', [this.opts.claudeBin]));
    if (typeof p.cwd !== 'string' || !isAbsolute(p.cwd)) throw new PtyError(400, tr('informe a pasta do projeto (caminho absoluto)'));
    const cwd = resolve(p.cwd);
    let isDir = false;
    try {
      isDir = statSync(cwd).isDirectory();
    } catch {
      // tratado abaixo
    }
    if (!isDir) throw new PtyError(400, tr('pasta não encontrada: {0}', [cwd]));
    const accounts = this.opts.accounts();
    const picked = typeof p.account === 'string' ? undefined : this.opts.pickAccount?.(accounts);
    const account = typeof p.account === 'string' ? accounts.find((a) => a.id === p.account) : ((picked ? accounts.find((a) => a.id === picked) : undefined) ?? accounts.find((a) => a.isDefault) ?? accounts[0]);
    if (!account) throw new PtyError(400, tr('conta desconhecida'));
    const running = [...this.ptys.values()].filter((t) => t.info.exitedAt === undefined).length;
    if (running + Math.max(0, reserved) >= MAX_PTYS) throw new PtyError(429, tr('limite de {0} terminais abertos', [MAX_PTYS]));
    return { cwd, account, cols: clampInt(p.cols, 20, 400, 100), rows: clampInt(p.rows, 5, 200, 30), ...(isModelId(p.model) ? { model: p.model } : {}) };
  }

  private spawn(plan: SpawnPlan, p: { resume?: string; from?: string; prompt?: string; codex?: boolean } = {}): PtyInfo {
    const spawn = this.opts.spawn;
    if (!spawn) throw new PtyError(503, tr('terminal desligado: {0}', [this.opts.disabledReason ?? tr('indisponível')]));
    const { cwd, account, cols, rows, model } = plan;
    const env: NodeJS.ProcessEnv = { ...(this.opts.env ?? process.env), TERM: 'xterm-256color', COLORTERM: 'truecolor' };
    for (const k of INHERITED_SESSION_VARS) delete env[k];
    if (p.codex) env.CODEX_HOME = account.dir;
    else if (account.isDefault) delete env.CLAUDE_CONFIG_DIR;
    else env.CLAUDE_CONFIG_DIR = account.dir;

    let proc: PtyProcess;
    try {
      const args = p.codex ? [] : [...(p.resume ? ['--resume', p.resume] : []), ...(model ? ['--model', model] : [])];
      // Primeiro pedido já na abertura (mensagem para sessão sem o plugin); `--` para um texto que comece com "-".
      if (p.prompt) args.push('--', p.prompt);
      // Lançadores do npm/bun viram o programa de verdade; um .cmd desconhecido vai pelo cmd.exe com a linha já
      // escapada (em texto, para o node-pty não reescapar as aspas).
      const run = p.codex ? { file: this.opts.codexBin!, args, verbatim: false } : claudeLaunch(this.opts.claudeBin, args, env);
      proc = spawn(run.file, run.verbatim ? run.args.join(' ') : run.args, { cwd, cols, rows, env });
    } catch (err) {
      throw new PtyError(500, tr('não consegui abrir o {0}: {1}', [p.codex ? 'Codex' : 'Claude Code', errMsg(err)]));
    }
    const id = `p${++this.seq}-${proc.pid || this.now().toString(36)}`;
    const info: PtyInfo = { id, pid: proc.pid, cwd, account: account.id, agentId: `${account.id}:${proc.pid}`, startedAt: this.now() };
    if (p.resume) info.resumed = p.resume;
    if (p.from) info.fromAgent = p.from;
    const pty: Pty = { info, proc, screen: this.createScreen(cols, rows), clients: new Set(), pending: new Map() };
    this.ptys.set(id, pty);
    this.wire(pty);
    proc.meta?.(info);
    log.info(p.resume ? tr('Terminal {0} aberto em {1} (conta {2}, retomando {3}).', [id, cwd, account.id, p.resume]) : tr('Terminal {0} aberto em {1} (conta {2}).', [id, cwd, account.id]));
    this.opts.onChange();
    void this.adopt(pty, account);
    return { ...info };
  }

  /** Liga a saída e o fim do processo ao terminal. */
  private wire(pty: Pty): void {
    pty.proc.onData((data) => {
      pty.screen.write(data);
      for (const queue of pty.pending.values()) queue.push(data);
      this.broadcast(pty, 'data', data);
    });
    pty.proc.onExit(({ exitCode }) => {
      pty.info.exitedAt ??= this.now();
      pty.info.exitCode = exitCode;
      pty.proc.meta?.(pty.info);
      this.broadcast(pty, 'exit', { code: exitCode });
      this.opts.onChange();
    });
  }

  /**
   * O agente deste terminal é `<conta>:<pid do Claude Code>`. Normalmente o processo aberto é o próprio Claude Code;
   * com um intermediário (um .bat, um wrapper), quem grava `<conta>/sessions/<pid>.json` é um processo filho dele.
   * Aí o terminal passa a ser do primeiro PID novo no registro que descenda do processo aberto.
   */
  private async adopt(pty: Pty, account: PtyAccount): Promise<void> {
    // Antes do primeiro await: os registros que já existiam não são deste terminal.
    const known = new Set(this.sessionPids(account.dir));
    if (pty.proc.ready) {
      try {
        await pty.proc.ready;
      } catch {
        return;
      }
      pty.info.pid = pty.proc.pid;
      pty.info.agentId = `${account.id}:${pty.proc.pid}`;
      pty.proc.meta?.(pty.info);
      this.opts.onChange();
    }
    const own = pty.proc.pid;
    for (let i = 0; i < ADOPT_TRIES && pty.info.exitedAt === undefined; i++) {
      await this.sleep(ADOPT_EVERY_MS);
      const pids = this.sessionPids(account.dir);
      if (pids.includes(own)) return;
      const fresh = pids.filter((pid) => !known.has(pid));
      if (!fresh.length) continue;
      for (const pid of fresh) known.add(pid);
      const parents = await this.parents();
      const child = fresh.find((pid) => descendsFrom(pid, own, parents));
      if (child === undefined || pty.info.exitedAt !== undefined) continue;
      pty.info.pid = child;
      pty.info.agentId = `${account.id}:${child}`;
      pty.proc.meta?.(pty.info);
      log.info(tr('Terminal {0}: o Claude Code é o processo {1} (aberto por um intermediário).', [pty.info.id, child]));
      this.opts.onChange();
      return;
    }
  }

  /** Terminal daqui, vivo, que já continua esta conversa (outro agente que não `agentId`). */
  private resumedElsewhere(sessionId: string, agentId: string): Pty | undefined {
    for (const t of this.ptys.values()) if (t.info.resumed === sessionId && t.info.exitedAt === undefined && t.info.agentId !== agentId) return t;
    return undefined;
  }

  private byAgent(agentId: string): Pty | undefined {
    for (const t of this.ptys.values()) if (t.info.agentId === agentId && t.info.exitedAt === undefined) return t;
    return undefined;
  }

  private mainAgent(agentId: string): PtyAgentRef {
    const agent = this.opts.agent(agentId);
    if (!agent) throw new PtyError(404, tr('agente não encontrado'));
    if (agent.kind !== 'main') throw new PtyError(400, tr('só dá para encerrar ou assumir o agente principal de uma sessão'));
    return agent;
  }

  /**
   * Agente principal aberto fora do DevLand, confirmado pelo registro de sessões da conta (mesma sessão) e pelo
   * sistema (o processo com esse PID começou quando o registro diz e é o Claude Code).
   */
  private async external(agentId: string): Promise<ExternalProc> {
    const agent = this.mainAgent(agentId);
    const m = MAIN_ID.exec(agent.id);
    const pid = m ? Number(m[2]) : NaN;
    if (!m || m[1] !== agent.account || !Number.isSafeInteger(pid) || pid <= 0) throw new PtyError(400, tr('agente sem processo conhecido'));
    const account = this.opts.accounts().find((a) => a.id === agent.account);
    if (!account) throw new PtyError(400, tr('conta desconhecida'));
    let registered: unknown;
    try {
      registered = this.readSession(account.dir, pid);
    } catch {
      throw new PtyError(409, tr('a sessão não está mais aberta'));
    }
    const r = (registered ?? {}) as { sessionId?: unknown; startedAt?: unknown; procStart?: unknown; entrypoint?: unknown };
    if (r.sessionId !== agent.sessionId) throw new PtyError(409, tr('o processo não é mais desta sessão'));
    if (!this.isAlive(pid)) throw new PtyError(409, tr('a sessão não está mais aberta'));
    const reg: RegisteredProc = {
      startedAt: typeof r.startedAt === 'number' ? r.startedAt : undefined,
      procStart: typeof r.procStart === 'string' ? r.procStart : undefined,
    };
    const proc = await this.procInfo(pid);
    if (!proc) throw new PtyError(409, tr('não consegui conferir o processo desta sessão (talvez já tenha encerrado)'));
    if (!sameProcess(reg, proc)) throw new PtyError(409, tr('o processo {0} não é mais esta sessão do Claude Code (registro antigo?)', [pid]));
    return { pid, proc, ...(typeof r.entrypoint === 'string' ? { entrypoint: r.entrypoint } : {}) };
  }

  /** O processo `pid` ainda é o mesmo de `proc` (vivo, mesmo executável e mesmo início)? */
  private async stillSame(pid: number, proc: ProcInfo): Promise<boolean> {
    if (!this.isAlive(pid)) return false;
    const now = await this.procInfo(pid);
    if (!now || now.name !== proc.name) return false;
    return proc.fileTime && now.fileTime ? now.fileTime === proc.fileTime : Math.abs(now.startMs - proc.startMs) < 1_000;
  }

  /** Espera `pid` sair (true) ou o tempo acabar (false). */
  private async waitExit(pid: number, ms: number): Promise<boolean> {
    for (let waited = 0; this.isAlive(pid) && waited < ms; waited += 100) await this.sleep(100);
    return !this.isAlive(pid);
  }

  private kill(pty: Pty): void {
    try {
      pty.proc.kill();
    } catch (err) {
      log.warn(tr('Falha ao encerrar o terminal {0}: {1}', [pty.info.id, errMsg(err)]));
    }
  }

  private get(id: string): Pty {
    const pty = this.ptys.get(id);
    if (!pty) throw new PtyError(404, tr('terminal não encontrado'));
    return pty;
  }

  private running(id: string): Pty {
    const pty = this.get(id);
    if (pty.info.exitedAt !== undefined) throw new PtyError(409, tr('o terminal já foi encerrado'));
    return pty;
  }

  private drop(id: string): void {
    const t = this.ptys.get(id);
    if (!t) return;
    for (const c of t.clients) c.end();
    for (const c of t.pending.keys()) c.end();
    t.screen.dispose();
    t.proc.forget?.();
    this.ptys.delete(id);
  }

  private broadcast(pty: Pty, event: string, data: unknown): void {
    const f = frame(event, data);
    for (const c of pty.clients) c.write(f);
  }
}

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback;
  return Math.min(max, Math.max(min, n));
}

/** Alguma pasta de projeto da conta tem a conversa `<sessão>.jsonl`? (Não depende de como o Claude Code nomeia a pasta.) */
export function conversationExists(accountDir: string, sessionId: string): boolean {
  const projects = join(accountDir, 'projects');
  let dirs: string[];
  try {
    dirs = readdirSync(projects);
  } catch {
    return false;
  }
  return dirs.some((d) => {
    try {
      return statSync(join(projects, d, `${sessionId}.jsonl`)).size > 0;
    } catch {
      return false;
    }
  });
}

/**
 * Carrega o node-pty (dependência opcional) e confere que ele abre um terminal. Devolve null + motivo se não der:
 * sem isso, "Assumir" encerraria a sessão de lá e só depois descobriria que não consegue abrir a de cá.
 */
export async function loadPty(): Promise<{ spawn: SpawnPty | null; reason?: string }> {
  let ptySpawn: ((file: string, args: string[] | string, o: Record<string, unknown>) => PtyProcess) | undefined;
  try {
    const mod = (await import('node-pty')) as unknown as {
      spawn?: (file: string, args: string[] | string, o: Record<string, unknown>) => PtyProcess;
      default?: { spawn: (file: string, args: string[] | string, o: Record<string, unknown>) => PtyProcess };
    };
    ptySpawn = mod.spawn ?? mod.default?.spawn;
  } catch (err) {
    return { spawn: null, reason: tr('node-pty não instalado ({0})', [errMsg(err)]) };
  }
  if (!ptySpawn) return { spawn: null, reason: tr('node-pty sem spawn()') };
  const nativeSpawn = ptySpawn;
  // DevLand Cloud: o processo roda como o usuário dos agentes (spawn/runas.ts), sem acesso a /data.
  const spawn: SpawnPty = (file, args, o) => nativeSpawn(file, args, { name: 'xterm-256color', cwd: o.cwd, cols: o.cols, rows: o.rows, ...runAsOptions(o.env) });
  // No Windows não há spawn-helper; o teste de spawn foi pensado para o macOS e o Linux.
  if (process.platform === 'win32') return { spawn };
  const dir = nodePtyDir();
  if (dir) fixSpawnHelper(dir);
  const problem = await spawnProblem(spawn);
  return problem ? { spawn: null, reason: problem } : { spawn };
}

/** Pasta do pacote node-pty (undefined se não der para achar). */
function nodePtyDir(): string | undefined {
  try {
    return dirname(createRequire(import.meta.url).resolve('node-pty/package.json'));
  } catch {
    return undefined;
  }
}

/**
 * O node-pty 1.1.0 publica o `spawn-helper` do macOS (prebuilds/darwin-*) sem permissão de execução, e nenhum script
 * de instalação a devolve: sem ela, todo terminal falha com "posix_spawnp failed". Devolve a permissão nas pastas em
 * que o node-pty procura o binário nativo (o spawn-helper usado é o que fica ao lado dele).
 */
export function fixSpawnHelper(ptyDir: string, platform: NodeJS.Platform = process.platform, arch: string = process.arch): void {
  for (const sub of ['build/Release', 'build/Debug', `prebuilds/${platform}-${arch}`]) {
    const file = join(ptyDir, sub, 'spawn-helper');
    try {
      const mode = statSync(file).mode;
      if (!(mode & 0o100)) chmodSync(file, (mode & 0o777) | 0o111);
    } catch {
      // não existe (ou não deu para mudar): o teste de spawn diz se o terminal abre
    }
  }
}

/** Abre um terminal de teste (o próprio Node, que sai na hora): null se deu certo, senão o motivo. */
export function spawnProblem(spawn: SpawnPty, timeoutMs = 5_000): Promise<string | null> {
  let proc: PtyProcess;
  try {
    proc = spawn(process.execPath, ['-e', ''], { cwd: process.cwd(), cols: 80, rows: 24, env: process.env });
  } catch (err) {
    return Promise.resolve(tr('node-pty não consegue abrir terminais ({0})', [errMsg(err)]));
  }
  return new Promise((ok) => {
    // Abriu e não saiu a tempo: o spawn funciona, que é o que interessa aqui.
    const timer = setTimeout(() => {
      try {
        proc.kill();
      } catch {
        // já saiu
      }
      ok(null);
    }, timeoutMs);
    proc.onExit(({ exitCode }) => {
      clearTimeout(timer);
      ok(exitCode === 0 ? null : tr('node-pty abriu o terminal de teste, mas ele saiu com o código {0}', [exitCode]));
    });
  });
}

/** PIDs com registro em `<conta>/sessions/<pid>.json`. */
function sessionPidsIn(accountDir: string): number[] {
  try {
    return readdirSync(join(accountDir, 'sessions')).flatMap((f) => (/^\d+\.json$/.test(f) ? [Number(f.slice(0, -5))] : []));
  } catch {
    return [];
  }
}
