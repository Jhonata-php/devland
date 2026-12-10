import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { claudeConfigFile, copyTrust, isTrusted } from './trust';

describe('confiança na pasta ao trocar de conta', () => {
  it('arquivo de configuração: ~/.claude.json na padrão, <pasta>/.claude.json nas outras', () => {
    expect(claudeConfigFile('/h/.claude', true, '/h')).toBe('/h/.claude.json');
    expect(claudeConfigFile('/h/.claude-2', false, '/h')).toBe('/h/.claude-2/.claude.json');
  });

  it('copia a confiança da origem e mantém o resto da configuração', () => {
    const d = mkdtempSync(join(tmpdir(), 'trust-'));
    const from = join(d, 'a.json');
    const to = join(d, 'b.json');
    writeFileSync(from, JSON.stringify({ projects: { '/p': { hasTrustDialogAccepted: true } } }));
    writeFileSync(to, JSON.stringify({ userID: 'x', projects: { '/p': { allowedTools: [] } } }));
    expect(copyTrust(from, to, '/p')).toBe(true);
    expect(isTrusted(to, '/p')).toBe(true);
    const cfg = JSON.parse(readFileSync(to, 'utf8'));
    expect(cfg.userID).toBe('x');
    expect(cfg.projects['/p'].allowedTools).toEqual([]);
  });

  it('não marca como confiável uma pasta em que a origem não confiava', () => {
    const d = mkdtempSync(join(tmpdir(), 'trust-'));
    const from = join(d, 'a.json');
    const to = join(d, 'b.json');
    writeFileSync(from, JSON.stringify({ projects: {} }));
    writeFileSync(to, JSON.stringify({}));
    expect(copyTrust(from, to, '/p')).toBe(false);
    expect(isTrusted(to, '/p')).toBe(false);
  });
});
