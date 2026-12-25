// Puxar automático (página GitHub): de tempos em tempos traz a última versão da branch principal nos projetos do
// GitHub, com o mesmo pull() do botão (nada é apagado; em conflito a pasta fica como estava). Pasta com agente
// trabalhando fica para a próxima volta, para o código não mudar no meio do serviço. Guardado em <dataDir>/autopull.json.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { tr } from '../../shared/i18n';
import { listProjects, pull, type PullFail } from './projects';

export const AUTOPULL_MINUTES = [0, 15, 30, 60, 360, 1440];

export function pullError(why: PullFail): string {
  return {
    fetch: tr('não deu para falar com o GitHub (confira a conta conectada e o acesso ao repositório)'),
    noremote: tr('o repositório no GitHub não tem branch principal'),
    branch: tr('você está em outra branch, com trabalho que não está na principal'),
    conflict: tr('o que você alterou aqui conflita com o que mudou no GitHub'),
    other: tr('o git recusou a atualização'),
    stay: tr('a pasta está em outra branch, e o automático não troca de branch'),
    busy: tr('há um agente trabalhando nesta pasta'),
  }[why];
}

interface State {
  minutes: number;
  lastRunAt: number;
  failed: { name: string; why: PullFail }[];
  /** Ficaram para depois porque havia agente trabalhando nelas. */
  busy: string[];
}

export interface AutoPullDeps {
  file: string;
  dirs(): string[];
  isBusy(dir: string): boolean;
  now?: () => number;
  /** Só para testes. */
  list?: (dirs: string[]) => Promise<{ name: string; path: string; url?: string }[]>;
  pull?: (dir: string, isBusy: () => boolean) => Promise<PullFail | null>;
}

export class AutoPull {
  private state: State = { minutes: 0, lastRunAt: 0, failed: [], busy: [] };
  private running = false;

  constructor(private readonly deps: AutoPullDeps) {
    try {
      const saved = JSON.parse(readFileSync(deps.file, 'utf8')) as Partial<State>;
      if (AUTOPULL_MINUTES.includes(saved.minutes!)) this.state = { ...this.state, ...saved };
    } catch {
      // sem arquivo: desligado
    }
  }

  view(): { minutes: number; lastRunAt: number; busy: string[]; failed: { name: string; why: string }[] } {
    const { minutes, lastRunAt, busy, failed } = this.state;
    return { minutes, lastRunAt, busy, failed: failed.map((f) => ({ name: f.name, why: pullError(f.why) })) };
  }

  setMinutes(minutes: number): boolean {
    if (!AUTOPULL_MINUTES.includes(minutes)) return false;
    // Ligar (ou mudar o intervalo) já puxa na próxima volta.
    this.state = { minutes, lastRunAt: 0, failed: [], busy: [] };
    this.save();
    return true;
  }

  /** Chamado a cada minuto. */
  async tick(): Promise<void> {
    const now = (this.deps.now ?? Date.now)();
    if (this.running || !this.state.minutes || now - this.state.lastRunAt < this.state.minutes * 60_000) return;
    this.running = true;
    try {
      const failed: State['failed'] = [];
      const busy: string[] = [];
      for (const p of await (this.deps.list ?? listProjects)(this.deps.dirs())) {
        if (!p.url) continue;
        // Desligado no meio da volta: para.
        if (!this.state.minutes) return;
        if (this.deps.isBusy(p.path)) busy.push(p.name);
        else {
          const isBusy = () => this.deps.isBusy(p.path);
          const why = await (this.deps.pull ?? ((dir) => pull(dir, undefined, { auto: { isBusy } })))(p.path, isBusy);
          if (why === 'busy') busy.push(p.name);
          else if (why) failed.push({ name: p.name, why });
        }
      }
      if (!this.state.minutes) return;
      this.state = { ...this.state, lastRunAt: now, failed, busy };
      this.save();
    } finally {
      this.running = false;
    }
  }

  private save(): void {
    mkdirSync(dirname(this.deps.file), { recursive: true });
    writeFileSync(`${this.deps.file}.tmp`, `${JSON.stringify(this.state)}\n`);
    renameSync(`${this.deps.file}.tmp`, this.deps.file);
  }
}
