// Chamadas à API do terminal interativo (server/http/pty.ts). Erros viram Error com a mensagem do servidor.
import { isDemoId } from '../../../shared/timeline';
import type { AgentInfo, PtyInfo } from '../../../shared/types';
import { providerOf } from './provider';
import { tr } from '../../../shared/i18n';

/**
 * Dá para encerrar ou assumir este agente pelo escritório? Só o agente principal de uma sessão do Claude Code: o
 * Codex não tem registro de sessões nem `--resume` aqui, e os agentes do demo não existem de verdade.
 */
export function ptyControllable(a: Pick<AgentInfo, 'id' | 'kind' | 'provider'> | null | undefined): boolean {
  return !!a && a.kind === 'main' && providerOf(a) === 'claude' && !isDemoId(a.id);
}

export async function postPty<T = unknown>(url: string, body: unknown): Promise<T | undefined> {
  let res: Response;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
  } catch {
    throw new Error(tr('o DevLand não respondeu'));
  }
  if (res.status === 204) return undefined;
  const j = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(j.error ?? tr('erro {0}', [res.status]));
  return j as T;
}

const SIZE = { cols: 120, rows: 32 };

/** Sessão nova do Claude Code na pasta (e conta) indicada. */
export function createPty(cwd: string, account?: string): Promise<PtyInfo | undefined> {
  return postPty<PtyInfo>('/api/pty', { cwd, account, ...SIZE });
}

/** Sessão nova do Codex na pasta (conta = a pasta do Codex; sem conta, a primeira), já com o primeiro pedido. */
export function createCodexPty(cwd: string, prompt?: string, account?: string): Promise<PtyInfo | undefined> {
  return postPty<PtyInfo>('/api/pty/codex', { cwd, ...(prompt ? { prompt } : {}), ...(account ? { account } : {}), ...SIZE });
}

/** Digita no terminal interativo (como se a pessoa teclasse). */
export function sendPtyInput(id: string, data: string): Promise<unknown> {
  return postPty(`/api/pty/${encodeURIComponent(id)}/input`, { data });
}

/** Texto que está na tela do terminal interativo (para achar o link de login do conector). */
export async function ptyScreen(id: string): Promise<string> {
  const res = await fetch(`/api/pty/${encodeURIComponent(id)}/screen`, { credentials: 'same-origin' });
  if (!res.ok) return '';
  return ((await res.json().catch(() => ({}))) as { text?: string }).text ?? '';
}

/** Encerra a sessão noutro terminal e continua a mesma conversa aqui. */
export function takeoverAgent(agentId: string, model?: string): Promise<PtyInfo | undefined> {
  return postPty<PtyInfo>(`/api/agents/${encodeURIComponent(agentId)}/takeover`, { ...SIZE, ...(model ? { model } : {}) });
}

/** Limite da conta: leva a conversa (mesma sessão) para outra conta do Claude e retoma lá. */
export function switchAgentAccount(agentId: string, account: string): Promise<PtyInfo | undefined> {
  return postPty<PtyInfo>(`/api/agents/${encodeURIComponent(agentId)}/switch`, { account });
}

/** Histórico: retoma uma conversa encerrada (`claude --resume`) na conta e na pasta dela. */
export function resumeClosedSession(account: string, sessionId: string): Promise<PtyInfo | undefined> {
  return postPty<PtyInfo>('/api/pty/resume', { account, sessionId });
}

/** Encerra o agente (aqui ou noutro terminal). */
export async function stopAgent(agentId: string): Promise<void> {
  await postPty(`/api/agents/${encodeURIComponent(agentId)}/stop`, {});
}

export async function closePty(id: string): Promise<void> {
  await postPty(`/api/pty/${encodeURIComponent(id)}/close`, {});
}
