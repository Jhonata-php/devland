import { describe, expect, it } from 'vitest';
import { asAgent, type Identity } from './asagent';
import { runAsOptions } from './runas';

const who = { uid: 1001, gid: 1001, home: '/home/dev', user: 'dev' };

function fake(uid = 0) {
  const calls: string[] = [];
  const proc = {
    getuid: () => uid,
    getegid: () => 0,
    getgroups: () => [0],
    setgroups: (g: number[]) => calls.push(`groups ${g}`),
    setegid: (g: number) => calls.push(`gid ${g}`),
    seteuid: (u: number) => calls.push(`uid ${u}`),
  } as unknown as Identity;
  return { proc, calls };
}

describe('asAgent', () => {
  it('troca para o usuário dos agentes e volta, mesmo com erro', () => {
    const { proc, calls } = fake();
    expect(() => asAgent(() => { calls.push('fn'); throw new Error('x'); }, who, proc)).toThrow('x');
    expect(calls).toEqual(['groups 1001', 'gid 1001', 'uid 1001', 'fn', 'uid 0', 'gid 0', 'groups 0']);
  });

  it('não troca nada fora do root ou sem usuário separado', () => {
    const a = fake(501);
    expect(asAgent(() => 1, who, a.proc)).toBe(1);
    const b = fake();
    expect(asAgent(() => 2, undefined, b.proc)).toBe(2);
    expect([...a.calls, ...b.calls]).toEqual([]);
  });
});

describe('ambiente dos agentes', () => {
  it('não leva os segredos nem o NODE_ENV do servidor', () => {
    const env = { PATH: '/bin', NODE_ENV: 'production', SMTP_PASS: 'x', DEVLAND_VELIX_TOKEN: 'x', DEVLAND_SETUP_CODE: 'x', OPENAI_API_KEY: 'x', DEVLAND_PORT: '4747' };
    expect(runAsOptions(env, who).env).toEqual({ PATH: '/bin', DEVLAND_PORT: '4747', HOME: '/home/dev', USER: 'dev', LOGNAME: 'dev' });
    // Sem usuário separado (no próprio computador) o ambiente é o da pessoa.
    expect(runAsOptions(env, undefined).env).toEqual(env);
  });
});
