// npm run link:setup — liga o DevLand deste computador ao da nuvem: os agentes daqui passam a aparecer lá.
//
// Pergunta o endereço da nuvem e a chave (Contas → "Seu computador", só o admin vê), confere a chave com um envio
// vazio e grava DEVLAND_LINK_URL e DEVLAND_LINK_TOKEN (e DEVLAND_LINK_NAME, o nome do computador lá):
// - no serviço do macOS (~/Library/LaunchAgents/com.devland.server.plist), que é reiniciado;
// - senão, no .env desta pasta (o `npm start` lê).
// `npm run link:setup -- --off` desliga a ligação.
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { updateEnv } from '../server/remote/envfile';
import { defaultMachine } from '../server/link/uplink';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ENV_FILE = join(ROOT, '.env');
const PLIST = join(homedir(), 'Library', 'LaunchAgents', 'com.devland.server.plist');
const KEYS = ['DEVLAND_LINK_URL', 'DEVLAND_LINK_TOKEN', 'DEVLAND_LINK_NAME'] as const;

function ask(question: string, fallback?: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((ok) =>
    rl.question(fallback ? `${question} [${fallback}]: ` : `${question}: `, (a) => {
      rl.close();
      ok(a.trim() || fallback || '');
    }),
  );
}

/** Pergunta sem ecoar o que é digitado. */
function askHidden(question: string): Promise<string> {
  const stdin = process.stdin;
  if (!stdin.isTTY) return ask(question);
  return new Promise((ok) => {
    process.stdout.write(`${question}: `);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let buf = '';
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n' || ch === '\u0004') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          process.stdout.write('\n');
          ok(buf.trim());
          return;
        }
        if (ch === '\u0003') {
          stdin.setRawMode(false);
          process.stdout.write('\n');
          process.exit(130);
        }
        if (ch === '\u007f' || ch === '\b') buf = buf.slice(0, -1);
        else if (ch >= ' ') buf += ch;
      }
    };
    stdin.on('data', onData);
  });
}

function plistSet(key: string, value: string | null): void {
  const path = `EnvironmentVariables.${key}`;
  if (value === null) spawnSync('plutil', ['-remove', path, PLIST], { stdio: 'ignore' });
  else {
    const r = spawnSync('plutil', ['-replace', path, '-string', value, PLIST], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`plutil: ${r.stderr || r.stdout}`);
  }
}

function save(values: Record<(typeof KEYS)[number], string | null>): string {
  if (process.platform === 'darwin' && existsSync(PLIST)) {
    for (const k of KEYS) plistSet(k, values[k]);
    const r = spawnSync('launchctl', ['kickstart', '-k', `gui/${process.getuid?.() ?? userInfo().uid}/com.devland.server`], { encoding: 'utf8' });
    return r.status === 0 ? 'o serviço do DevLand (reiniciado; os agentes voltam sozinhos)' : `${PLIST} (reinicie o DevLand)`;
  }
  const current = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, 'utf8') : '';
  writeFileSync(ENV_FILE, updateEnv(current, values), { mode: 0o600 });
  chmodSync(ENV_FILE, 0o600);
  return `${ENV_FILE} (reinicie o DevLand)`;
}

async function main(): Promise<void> {
  if (process.argv.includes('--off')) {
    const where = save({ DEVLAND_LINK_URL: null, DEVLAND_LINK_TOKEN: null, DEVLAND_LINK_NAME: null });
    console.log(`Ligação com a nuvem desligada em ${where}.`);
    return;
  }
  console.log('Ligar este DevLand ao da nuvem: os agentes daqui passam a aparecer lá.\n');
  const raw = await ask('Endereço do DevLand na nuvem', 'https://devland.needbr.com');
  let origin: string;
  try {
    const u = new URL(/^https?:\/\//.test(raw) ? raw : `https://${raw}`);
    if (u.protocol !== 'https:' && u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') throw new Error('use https://');
    origin = u.origin;
  } catch (err) {
    console.error(`Endereço inválido: ${(err as Error).message}`);
    process.exit(1);
  }
  const token = await askHidden('Chave (em Contas → "Seu computador" → Mostrar a chave; não aparece ao digitar)');
  if (!token) {
    console.error('Sem chave, nada mudou.');
    process.exit(1);
  }
  const name = await ask('Nome deste computador lá', defaultMachine());
  process.stdout.write('Conferindo a chave... ');
  try {
    const r = await fetch(`${origin}/api/link/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, Origin: origin },
      body: JSON.stringify({ events: [] }),
      signal: AbortSignal.timeout(15_000),
    });
    if (r.status === 401) throw new Error('a nuvem recusou a chave (confira em Contas → "Seu computador")');
    if (r.status === 404 || r.status === 405) throw new Error('esse DevLand ainda não tem a ligação: atualize a nuvem para a versão mais nova');
    if (!r.ok) throw new Error(`a nuvem respondeu ${r.status}`);
  } catch (err) {
    console.log('falhou.');
    console.error((err as Error).message);
    process.exit(1);
  }
  console.log('ok.');
  const where = save({ DEVLAND_LINK_URL: origin, DEVLAND_LINK_TOKEN: token, DEVLAND_LINK_NAME: name });
  console.log(`\nPronto: gravado em ${where}. Em alguns segundos os agentes daqui aparecem em ${origin}.`);
}

void main();
