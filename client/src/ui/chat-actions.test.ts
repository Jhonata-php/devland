import { describe, expect, it } from 'vitest';
import { actionLook } from './chat-actions';

describe('ações na conversa', () => {
  it('separa o nome do alvo e usa palavras comuns', () => {
    expect(actionLook('Shell(npm test)')).toEqual({ icon: '⌨️', label: 'Comando', detail: 'npm test' });
    expect(actionLook('Edit(src/a.ts)').label).toBe('Editou');
    expect(actionLook('mcp__velix__list_projects').label).toBe('velix · list_projects');
    expect(actionLook('Compactando')).toEqual({ icon: '🔧', label: 'Compactando', detail: '' });
  });
});
