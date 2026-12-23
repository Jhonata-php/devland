// "Você confia nesta pasta?": cada conta do Claude Code guarda a resposta no próprio arquivo de configuração
// (~/.claude.json para a conta padrão, <pasta>/.claude.json para as outras). Ao levar uma conversa para outra conta, uma pasta
// em que a conta de origem já confiava passa a ser confiável também na de destino — senão a sessão retomada fica parada
// na pergunta e não continua o trabalho.
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { asAgent } from '../spawn/asagent';

export function claudeConfigFile(dir: string, isDefault: boolean, home = homedir()): string {
  return isDefault ? join(home, '.claude.json') : join(dir, '.claude.json');
}

type Config = { projects?: Record<string, { hasTrustDialogAccepted?: boolean } & Record<string, unknown>> } & Record<string, unknown>;

function read(file: string): Config | undefined {
  try {
    const v = JSON.parse(readFileSync(file, 'utf8')) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Config) : undefined;
  } catch {
    return undefined;
  }
}

export function isTrusted(file: string, cwd: string): boolean {
  return read(file)?.projects?.[cwd]?.hasTrustDialogAccepted === true;
}

/**
 * Copia a confiança na pasta da conta de origem para a de destino. Devolve true se a pasta ficou (ou já era) confiável no
 * destino; false se a origem não confiava nela ou se o arquivo do destino não pôde ser lido/gravado.
 */
export function copyTrust(fromFile: string, toFile: string, cwd: string): boolean {
  return asAgent(() => copyTrustAs(fromFile, toFile, cwd));
}

function copyTrustAs(fromFile: string, toFile: string, cwd: string): boolean {
  if (isTrusted(toFile, cwd)) return true;
  if (!isTrusted(fromFile, cwd)) return false;
  const cfg = read(toFile);
  if (!cfg) return false;
  const projects = (cfg.projects ??= {});
  projects[cwd] = { ...(projects[cwd] ?? {}), hasTrustDialogAccepted: true };
  try {
    const tmp = `${toFile}.devland-${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(cfg, null, 2), { mode: 0o600 });
    renameSync(tmp, toFile);
    return true;
  } catch {
    return false;
  }
}
