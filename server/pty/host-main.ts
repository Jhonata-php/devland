// Processo do hospedeiro dos terminais (ver host.ts). Quem o abre é o servidor (host-client.ts), desligado dele:
// `node pty-host.js <caminho do socket>`.
import { errMsg, log } from '../log';
import { startPtyHost } from './host';
import { loadPty, rawScreen } from './manager';
import { loadHeadlessScreen } from './screen';

const path = process.argv[2];
// Um erro solto aqui derrubaria todos os agentes: registra e segue.
process.on('uncaughtException', (err) => log.error(`pty-host: ${errMsg(err)}`));
process.on('unhandledRejection', (err) => log.error(`pty-host: ${errMsg(err)}`));
process.on('SIGHUP', () => {});

const { spawn, reason } = await loadPty();
if (!path || !spawn) {
  log.error(`pty-host: ${reason ?? 'sem caminho do socket'}`);
  process.exit(1);
}
const screen = await loadHeadlessScreen();
try {
  const host = await startPtyHost({ path, spawn, createScreen: screen.create ?? (() => rawScreen()), onExit: () => setTimeout(() => process.exit(0), 200) });
  process.on('SIGTERM', () => host.close());
} catch (err) {
  // Já há um hospedeiro neste socket (dois servidores subindo juntos): fica o que chegou primeiro.
  log.warn(`pty-host: ${errMsg(err)}`);
  process.exit(0);
}
