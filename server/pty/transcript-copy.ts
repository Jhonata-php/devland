// Troca de conta no meio da conversa: o Claude Code guarda o histórico em <conta>/projects/<pasta>/<sessão>.jsonl, e o
// `--resume` só enxerga o da própria conta. Copia o histórico para a conta nova (mesma pasta de projeto, mesma sessão).
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { asAgent } from '../spawn/asagent';

/** Copia a sessão de uma conta para a outra. Devolve false se a conta de origem não tem o histórico. */
export function copyTranscript(fromDir: string, toDir: string, sessionId: string): boolean {
  // Lê e grava como o usuário dos agentes: um link no lugar do histórico não dá acesso a arquivos do servidor.
  return asAgent(() => {
    const file = `${sessionId}.jsonl`;
    let project: string | undefined;
    try {
      project = readdirSync(join(fromDir, 'projects')).find((p) => existsSync(join(fromDir, 'projects', p, file)));
    } catch {
      return false;
    }
    if (!project) return false;
    const dest = join(toDir, 'projects', project);
    mkdirSync(dest, { recursive: true });
    copyFileSync(join(fromDir, 'projects', project, file), join(dest, file));
    return true;
  });
}
