import { describe, expect, it } from 'vitest';
import { installHint } from './install';

const phone = { phone: true, standalone: false, dismissed: false, ios: false, canPrompt: false };

describe('convite para instalar o app', () => {
  it('só no celular, fora do app instalado e antes de "Agora não"', () => {
    expect(installHint({ ...phone, canPrompt: true })).toBe('button');
    expect(installHint({ ...phone, ios: true })).toBe('ios');
    expect(installHint(phone)).toBeUndefined();
    expect(installHint({ ...phone, canPrompt: true, phone: false })).toBeUndefined();
    expect(installHint({ ...phone, canPrompt: true, standalone: true })).toBeUndefined();
    expect(installHint({ ...phone, ios: true, dismissed: true })).toBeUndefined();
  });
});
