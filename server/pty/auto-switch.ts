// Troca automática de conta: quando a conta de um agente principal do Claude Code estoura o limite (uma janela de uso em
// 100% que ainda não reiniciou), a conversa vai sozinha para a conta do Claude com mais folga — o mesmo caminho do botão
// "Continuar na <conta>" (PtyManager.switchAccount), sem precisar clicar. DEVLAND_AUTO_SWITCH=0 desliga.
import type { AccountInfo, AccountUsage, AgentInfo, UsageWindow } from '../../shared/types';
import { pickAccountByLoad } from './pick-account';

/** Pedido mandado à sessão retomada na conta nova: continua se parou no meio, senão só espera. */
export const AUTO_SWITCH_PROMPT =
  'A conta anterior atingiu o limite de uso e esta conversa foi movida para outra conta. Se você estava no meio de uma tarefa, continue exatamente de onde parou; se já tinha terminado, apenas aguarde a próxima instrução.';

/** Até quando a conta está sem limite (uma janela em 100% que ainda não reiniciou), ou undefined. */
export function usageLimitedUntil(usage: AccountUsage | undefined, now: number): number | undefined {
  const until = [usage?.fiveHour, usage?.sevenDay, usage?.sevenDayOpus, usage?.sevenDaySonnet]
    .filter((w): w is UsageWindow & { resetsAt: number } => !!w && w.utilization >= 100 && (w.resetsAt ?? 0) > now)
    .map((w) => w.resetsAt);
  return until.length ? Math.max(...until) : undefined;
}

function isClaudeAccount(a: AccountInfo): boolean {
  return a.provider !== 'codex' && !a.configDir.endsWith('.claude-ollama');
}

/** Status em que dá para tirar o agente da conta sem cortar nada no meio (trabalhando ou esperando um shell: não). */
const MOVABLE: ReadonlySet<AgentInfo['status']> = new Set(['idle', 'waiting']);

export interface SwitchPlan {
  agentId: string;
  from: string;
  to: string;
}

/** Quais agentes trocar agora, e para qual conta (pura: testável). */
export function planAutoSwitches(agents: readonly AgentInfo[], accounts: readonly AccountInfo[], now: number, skip: (agentId: string) => boolean = () => false, connected: (accountId: string) => boolean = () => true): SwitchPlan[] {
  const claude = accounts.filter(isClaudeAccount);
  const limited = new Set(claude.filter((a) => usageLimitedUntil(a.usage, now)).map((a) => a.id));
  if (!limited.size) return [];
  const free = claude.filter((a) => !limited.has(a.id) && !a.off && connected(a.id));
  if (!free.length) return [];
  const to = pickAccountByLoad(free.map((a) => ({ id: a.id, connected: true, fiveHour: a.usage?.fiveHour?.utilization, sevenDay: a.usage?.sevenDay?.utilization })));
  if (!to) return [];
  const plans: SwitchPlan[] = [];
  for (const ag of agents) {
    if (ag.kind !== 'main' || ag.provider === 'codex' || !limited.has(ag.account) || !MOVABLE.has(ag.status) || skip(ag.id)) continue;
    plans.push({ agentId: ag.id, from: ag.account, to });
  }
  return plans;
}

export interface AutoSwitchOptions {
  switchAccount: (agentId: string, accountId: string, prompt: string) => Promise<unknown>;
  onSwitched?: (plan: SwitchPlan) => void;
  onFailed?: (plan: SwitchPlan, err: unknown) => void;
  /**
   * Só agentes de terminais abertos pelo DevLand trocam sozinhos: os de outro terminal ou do app do Claude seriam encerrados
   * lá (e o app reabre a sessão na conta antiga). Para esses fica o aviso e o botão "Continuar na <conta>".
   */
  eligible?: (agentId: string) => boolean;
  /** A conta tem login? Sem isso a conversa iria parar na tela de entrar. */
  connected?: (accountId: string) => boolean;
  /** Agente sem limite que não pode trocar sozinho (avisado uma vez por agente). */
  onBlocked?: (plan: SwitchPlan) => void;
  /** Depois de uma falha, quanto esperar antes de tentar o mesmo agente de novo (ms). */
  retryMs?: number;
}

/** Recebe os snapshots do escritório e troca de conta quem ficou sem limite (uma troca por agente por vez). */
export class AutoSwitcher {
  private readonly busy = new Set<string>();
  private readonly failedAt = new Map<string, number>();
  /** Já trocados: o id antigo ainda aparece no escritório por alguns instantes depois da troca. */
  private readonly moved = new Set<string>();
  private readonly warned = new Set<string>();

  constructor(private readonly opts: AutoSwitchOptions) {}

  check(agents: readonly AgentInfo[], accounts: readonly AccountInfo[], now: number): void {
    const retry = this.opts.retryMs ?? 5 * 60_000;
    const skip = (id: string) => this.busy.has(id) || this.moved.has(id) || now - (this.failedAt.get(id) ?? -Infinity) < retry;
    for (const plan of planAutoSwitches(agents, accounts, now, skip, this.opts.connected)) {
      if (this.opts.eligible && !this.opts.eligible(plan.agentId)) {
        if (!this.warned.has(plan.agentId)) {
          this.warned.add(plan.agentId);
          this.opts.onBlocked?.(plan);
        }
        continue;
      }
      this.busy.add(plan.agentId);
      this.opts
        .switchAccount(plan.agentId, plan.to, AUTO_SWITCH_PROMPT)
        .then(() => {
          this.failedAt.delete(plan.agentId);
          this.moved.add(plan.agentId);
          this.opts.onSwitched?.(plan);
        })
        .catch((err: unknown) => {
          this.failedAt.set(plan.agentId, now);
          this.opts.onFailed?.(plan, err);
        })
        .finally(() => this.busy.delete(plan.agentId));
    }
  }
}
