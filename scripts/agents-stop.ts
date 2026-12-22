// `npm run agents:stop`: encerra o processo dos terminais (server/pty/host.ts) e, com ele, os agentes que o DevLand
// abriu. Reiniciar ou fechar o DevLand não os encerra mais.
import '../server/env-compat';
import { connect } from 'node:net';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { tr } from '../shared/i18n';

const socket = connect(join(resolve(process.env.DEVLAND_DATA_DIR?.trim() || join(homedir(), '.devland')), 'pty.sock'));
socket.on('error', () => console.log(tr('Nenhum terminal rodando fora do DevLand.')));
socket.on('connect', () => socket.end(`${JSON.stringify({ t: 'shutdown' })}\n`, () => console.log(tr('Agentes do terminal encerrados.'))));
