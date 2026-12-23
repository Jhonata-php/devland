// DevLand Cloud: o servidor roda como root e as pastas dos agentes são deles. Escrever, ler ou copiar ali como root é
// perigoso: basta um link simbólico (ex.: ~/.devland -> /data) para o root entregar ou sobrescrever arquivos do
// servidor. asAgent() faz o trecho com o usuário dos agentes; o sistema então barra o que ele não poderia fazer.
// O trecho TEM de ser síncrono: a troca vale para o processo inteiro e volta antes de o Node atender outra coisa.
// ponytail: um I/O assíncrono do servidor que já esteja na fila pode rodar nesta janela e falhar com EACCES; se isso
// aparecer, passar estas operações para um processo filho.
import { agentRunAs, type RunAs } from './runas';

export type Identity = Pick<NodeJS.Process, 'getuid' | 'getegid' | 'getgroups' | 'setgroups' | 'setegid' | 'seteuid'>;

export function asAgent<T>(fn: () => T, who: RunAs | undefined = agentRunAs(), proc: Identity = process): T {
  // Sem usuário separado, fora do root (ou já dentro de outro asAgent): roda como está.
  if (!who || proc.getuid?.() !== 0 || (process.geteuid !== undefined && proc === process && process.geteuid() !== 0)) return fn();
  const gid = proc.getegid!();
  const groups = proc.getgroups!();
  proc.setgroups!([who.gid]);
  proc.setegid!(who.gid);
  proc.seteuid!(who.uid);
  try {
    return fn();
  } finally {
    proc.seteuid!(0);
    proc.setegid!(gid);
    proc.setgroups!(groups);
  }
}
