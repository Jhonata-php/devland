import { describe, expect, it, vi } from 'vitest';
import type { AccountInfo, AgentInfo } from '../../shared/types';
import { AutoSwitcher, planAutoSwitches, usageLimitedUntil } from './auto-switch';

const NOW = 1_000_000;
const acc = (id: string, five: number, extra: Partial<AccountInfo> = {}): AccountInfo =>
  ({ id, name: id, configDir: `/h/${id}`, usage: { fiveHour: { utilization: five, resetsAt: NOW + 3600_000 } }, ...extra }) as AccountInfo;
const agent = (id: string, account: string, status: AgentInfo['status'], extra: Partial<AgentInfo> = {}): AgentInfo =>
  ({ id, kind: 'main', account, status, sessionId: 's', statusSince: 0, ...extra }) as AgentInfo;

describe('troca automática de conta no limite', () => {
  it('limite só conta com janela em 100% que ainda não reiniciou', () => {
    expect(usageLimitedUntil({ source: "statusline", fetchedAt: 0, fiveHour: { utilization: 100, resetsAt: NOW + 1 } } as AccountInfo["usage"], NOW)).toBe(NOW + 1);
    expect(usageLimitedUntil({ source: "statusline", fetchedAt: 0, fiveHour: { utilization: 100, resetsAt: NOW - 1 } } as AccountInfo["usage"], NOW)).toBeUndefined();
    expect(usageLimitedUntil({ source: "statusline", fetchedAt: 0, fiveHour: { utilization: 99, resetsAt: NOW + 1 } } as AccountInfo["usage"], NOW)).toBeUndefined();
  });

  it('move agentes parados da conta sem limite para a com mais folga', () => {
    const accounts = [acc('C', 100), acc('D', 40), acc('E', 10)];
    const agents = [agent('C:1', 'C', 'idle'), agent('C:2', 'C', 'waiting'), agent('C:3', 'C', 'working'), agent('C:4', 'C', 'shell'), agent('D:1', 'D', 'idle')];
    expect(planAutoSwitches(agents, accounts, NOW)).toEqual([
      { agentId: 'C:1', from: 'C', to: 'E' },
      { agentId: 'C:2', from: 'C', to: 'E' },
    ]);
  });

  it('não mexe em subagente, Codex, Ollama nem quando todas estão sem limite', () => {
    const agents = [agent('C:1', 'C', 'idle', { kind: 'sub' }), agent('C:2', 'C', 'idle', { provider: 'codex' })];
    expect(planAutoSwitches(agents, [acc('C', 100), acc('D', 0)], NOW)).toEqual([]);
    expect(planAutoSwitches([agent('C:1', 'C', 'idle')], [acc('C', 100), acc('D', 100)], NOW)).toEqual([]);
    expect(planAutoSwitches([agent('C:1', 'C', 'idle')], [acc('C', 100), acc('O', 0, { configDir: '/h/.claude-ollama' })], NOW)).toEqual([]);
  });

  it('não repete a troca em andamento e espera antes de tentar de novo após falha', async () => {
    let fail = true;
    const switchAccount = vi.fn(() => (fail ? Promise.reject(new Error('x')) : Promise.resolve()));
    const s = new AutoSwitcher({ switchAccount, retryMs: 1000 });
    const accounts = [acc('C', 100), acc('D', 0)];
    const agents = [agent('C:1', 'C', 'idle')];
    s.check(agents, accounts, NOW);
    s.check(agents, accounts, NOW);
    expect(switchAccount).toHaveBeenCalledTimes(1);
    await new Promise((r) => setTimeout(r, 0));
    s.check(agents, accounts, NOW + 500);
    expect(switchAccount).toHaveBeenCalledTimes(1);
    fail = false;
    s.check(agents, accounts, NOW + 1500);
    expect(switchAccount).toHaveBeenCalledTimes(2);
    expect(switchAccount).toHaveBeenLastCalledWith('C:1', 'D', expect.stringContaining('continue'));
  });

  it('não tenta de novo um agente que já trocou', async () => {
    const switchAccount = vi.fn(() => Promise.resolve());
    const s = new AutoSwitcher({ switchAccount });
    const args = [[agent('C:1', 'C', 'idle')], [acc('C', 100), acc('D', 0)]] as const;
    s.check(...args, NOW);
    await new Promise((r) => setTimeout(r, 0));
    s.check(...args, NOW + 60_000);
    expect(switchAccount).toHaveBeenCalledTimes(1);
  });

  it('sessão fora do DevLand não troca sozinha: só avisa, uma vez', () => {
    const switchAccount = vi.fn(() => Promise.resolve());
    const onBlocked = vi.fn();
    const s = new AutoSwitcher({ switchAccount, onBlocked, eligible: (id) => id === 'C:2' });
    const agents = [agent('C:1', 'C', 'idle'), agent('C:2', 'C', 'idle')];
    s.check(agents, [acc('C', 100), acc('D', 0)], NOW);
    s.check(agents, [acc('C', 100), acc('D', 0)], NOW + 1);
    expect(switchAccount).toHaveBeenCalledTimes(1);
    expect(switchAccount).toHaveBeenCalledWith('C:2', 'D', expect.any(String));
    expect(onBlocked).toHaveBeenCalledTimes(1);
  });
});
