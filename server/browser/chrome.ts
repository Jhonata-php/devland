// Acha e abre o Chrome (ou Chromium, Brave, Edge) sem janela, com a porta de depuração (CDP) só no 127.0.0.1.
// O perfil é próprio do DevLand (<dados>/browser-profile): não mexe no Chrome do dia a dia nem nos seus logins de lá.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';

const MAC_APPS = [
  'Google Chrome.app/Contents/MacOS/Google Chrome',
  'Chromium.app/Contents/MacOS/Chromium',
  'Brave Browser.app/Contents/MacOS/Brave Browser',
  'Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  'Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
];
const PATH_NAMES = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'brave-browser', 'microsoft-edge'];

/** Chrome for Testing baixado em <pasta> (npx @puppeteer/browsers install chrome-headless-shell@stable --path <pasta>). */
function headlessShellIn(root: string): string | undefined {
  const base = join(root, 'chrome-headless-shell');
  if (!existsSync(base)) return undefined;
  for (const ver of readdirSync(base).sort().reverse()) {
    for (const plat of readdirSync(join(base, ver))) {
      const bin = join(base, ver, plat, 'chrome-headless-shell');
      if (existsSync(bin)) return bin;
    }
  }
  return undefined;
}

export function findBrowser(env: NodeJS.ProcessEnv = process.env, dataDir = join(homedir(), '.devland')): string | undefined {
  const forced = env.DEVLAND_BROWSER_BIN?.trim();
  if (forced) return existsSync(forced) ? forced : undefined;
  if (process.platform === 'darwin') {
    for (const dir of ['/Applications', join(homedir(), 'Applications')]) {
      for (const app of MAC_APPS) {
        const bin = join(dir, app);
        if (existsSync(bin)) return bin;
      }
    }
  }
  for (const dir of (env.PATH ?? '').split(delimiter)) {
    for (const name of PATH_NAMES) {
      const bin = join(dir, name);
      if (dir && existsSync(bin)) return bin;
    }
  }
  return headlessShellIn(join(dataDir, 'browser')) ?? playwrightShell();
}

/** Chromium que o Playwright já baixou (~/Library/Caches/ms-playwright no macOS, ~/.cache/ms-playwright no Linux). */
function playwrightShell(): string | undefined {
  const roots = [join(homedir(), 'Library', 'Caches', 'ms-playwright'), join(homedir(), '.cache', 'ms-playwright')];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    for (const dir of readdirSync(root).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse()) {
      for (const plat of readdirSync(join(root, dir))) {
        const bin = join(root, dir, plat, 'chrome-headless-shell');
        if (existsSync(bin)) return bin;
      }
    }
  }
  return undefined;
}

export interface LaunchedBrowser {
  proc: ChildProcess;
  wsUrl: string;
}

/** Cloud: o navegador roda como o usuário dos agentes (nunca como root) e sem herdar os segredos do servidor. */
export interface BrowserRunAs {
  uid: number;
  gid: number;
  home: string;
}

export function launchBrowser(bin: string, profileDir: string, runAs?: BrowserRunAs, timeoutMs = 30_000): Promise<LaunchedBrowser> {
  // Com outro usuário, o próprio Chrome cria o perfil: o servidor (root) não mexe numa pasta que os agentes controlam
  // (um link simbólico ali faria o root criar ou mudar o dono de arquivos de fora).
  if (!runAs) mkdirSync(profileDir, { recursive: true });
  const shell = /headless-shell/.test(bin);
  const args = [
    ...(shell ? [] : ['--headless=new']),
    '--remote-debugging-port=0',
    '--remote-debugging-address=127.0.0.1',
    `--user-data-dir=${profileDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-features=Translate,MediaRouter',
    '--hide-scrollbars',
    '--mute-audio',
    '--window-size=1280,800',
    // No container não há o isolamento do Chrome (sem user namespaces) e o /dev/shm é pequeno.
    ...(runAs ? ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] : []),
    'about:blank',
  ];
  return new Promise((resolve, reject) => {
    const env = runAs ? { PATH: process.env.PATH, LANG: process.env.LANG, TZ: process.env.TZ, HOME: runAs.home } : undefined;
    const proc = spawn(bin, args, { stdio: ['ignore', 'ignore', 'pipe'], ...(runAs ? { uid: runAs.uid, gid: runAs.gid, env } : {}) });
    let buf = '';
    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error('o navegador não abriu a porta de depuração a tempo'));
    }, timeoutMs);
    proc.stderr?.setEncoding('utf8');
    proc.stderr?.on('data', (chunk: string) => {
      buf += chunk;
      const m = /DevTools listening on (ws:\/\/\S+)/.exec(buf);
      if (m) {
        clearTimeout(timer);
        buf = '';
        proc.stderr?.removeAllListeners('data');
        proc.stderr?.resume();
        resolve({ proc, wsUrl: m[1]! });
      } else if (buf.length > 64_000) buf = buf.slice(-8_000);
    });
    proc.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`o navegador fechou ao abrir (código ${code ?? '?'})`));
    });
  });
}
