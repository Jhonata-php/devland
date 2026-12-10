import { describe, expect, it } from 'vitest';
import { BrowserService, normalizeUrl } from './service';

describe('navegador do DevLand', () => {
  it('completa endereços digitados', () => {
    expect(normalizeUrl('3000')).toBe('http://localhost:3000');
    expect(normalizeUrl('localhost:5173/x')).toBe('http://localhost:5173/x');
    expect(normalizeUrl('fsresumo.localhost:3121/?reg=1')).toBe('http://fsresumo.localhost:3121/?reg=1');
    expect(normalizeUrl('127.0.0.1:8080')).toBe('http://127.0.0.1:8080');
    expect(normalizeUrl('exemplo.com')).toBe('https://exemplo.com');
    expect(normalizeUrl('http://x.test/a')).toBe('http://x.test/a');
    expect(normalizeUrl('about:blank')).toBe('about:blank');
    expect(() => normalizeUrl('  ')).toThrow();
  });

  it('sem navegador instalado, diz o que instalar e não abre nada', async () => {
    const b = new BrowserService({ profileDir: '/tmp/x', dataDir: '/nao/existe', env: { DEVLAND_BROWSER_BIN: '/nao/existe/chrome' } });
    const st = b.state();
    expect(st.available).toBe(false);
    expect(st.reason).toMatch(/Chrome/);
    expect(st.tabs).toEqual([]);
    await expect(b.open('localhost:3000')).rejects.toThrow(/Chrome/);
  });
});
