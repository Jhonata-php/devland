// DevLand Cloud: os agentes (claude, codex) rodam com outro usuário do Linux, sem acesso a /data (usuários, segredo
// das sessões). Ligado por DEVLAND_AGENT_UID + DEVLAND_AGENT_GID (o Dockerfile.cloud cria o usuário "dev"); exige
// o servidor como root no container. Sem as duas variáveis, tudo roda como o próprio servidor (o DevLand no Mac).
import { userInfo } from 'node:os';

export interface RunAs {
  uid: number;
  gid: number;
  home: string;
  user: string;
}

export function agentRunAs(env: NodeJS.ProcessEnv = process.env): RunAs | undefined {
  const uid = Number.parseInt(env.DEVLAND_AGENT_UID ?? '', 10);
  const gid = Number.parseInt(env.DEVLAND_AGENT_GID ?? '', 10);
  if (!Number.isInteger(uid) || !Number.isInteger(gid) || uid <= 0 || gid <= 0) return undefined;
  let user = env.DEVLAND_AGENT_USER?.trim() || 'dev';
  let home = env.DEVLAND_AGENT_HOME?.trim() || `/home/${user}`;
  try {
    const info = userInfo({ encoding: 'utf8' });
    if (info.uid === uid) ({ username: user, homedir: home } = info);
  } catch {
    // sem passwd: fica o que veio do ambiente
  }
  return { uid, gid, home, user };
}

/** Segredos e ajustes que são do servidor: os agentes (e quem usa o terminal) não os recebem. */
const SERVER_ONLY = /^(NODE_ENV|OPENAI_API_KEY|SMTP_\w+|(DEVLAND|HABBLAUD)_(VELIX_\w+|SETUP_CODE|LINK_TOKEN|AI_TOKEN))$/;

export function agentEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(env).filter(([k]) => !SERVER_ONLY.test(k)));
}

/** Opções do child_process/node-pty para rodar como o usuário dos agentes (vazio sem ele). */
export function runAsOptions(env: NodeJS.ProcessEnv, runAs: RunAs | undefined = agentRunAs()): { uid?: number; gid?: number; env: NodeJS.ProcessEnv } {
  if (!runAs) return { env };
  return { uid: runAs.uid, gid: runAs.gid, env: { ...agentEnv(env), HOME: runAs.home, USER: runAs.user, LOGNAME: runAs.user } };
}
