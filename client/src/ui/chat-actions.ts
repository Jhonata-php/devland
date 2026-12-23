// Como mostrar na conversa o título de uma ação do agente ("Shell(npm test)"): ícone, nome em palavras comuns e o alvo.
import { tr } from '../../../shared/i18n';

export interface ActionLook {
  icon: string;
  label: string;
  detail: string;
}

const KINDS: [RegExp, string, () => string][] = [
  [/^(bash|shell|exec|powershell|run_terminal)/i, '⌨️', () => tr('Comando')],
  [/^(read|view|cat)/i, '📖', () => tr('Leu')],
  [/^(edit|multiedit|write|notebookedit|apply_patch)/i, '✏️', () => tr('Editou')],
  [/^(grep|glob|search|ls|find)/i, '🔎', () => tr('Procurou')],
  [/^(web|fetch|browser)/i, '🌐', () => tr('Internet')],
  [/^(agent|task|spawn_agent|subagent)/i, '🤖', () => tr('Subagente')],
  [/^(todo|update_plan)/i, '📋', () => tr('Plano')],
];

export function actionLook(title: string): ActionLook {
  const m = /^([A-Za-z_][\w.:-]*)\(([\s\S]*)\)$/.exec(title.trim());
  const name = m ? m[1]! : title.trim();
  const detail = m ? m[2]!.trim() : '';
  const kind = KINDS.find(([re]) => re.test(name));
  if (kind) return { icon: kind[1], label: kind[2](), detail };
  // Conector (mcp__servidor__ferramenta): o nome curto basta.
  return { icon: '🔧', label: name.startsWith('mcp__') ? name.split('__').slice(1).join(' · ') : name, detail };
}
