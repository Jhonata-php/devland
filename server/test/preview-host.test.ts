import { once } from 'node:events';
import net from 'node:net';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import type { Preview } from '../http/preview';
import { startPreviewHost } from '../http/preview-host';

const ask = (port: number, path: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const socket = net.connect(port, '127.0.0.1', () => socket.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`));
    let out = '';
    socket.on('data', (d) => (out += d));
    socket.on('end', () => resolve(out));
    socket.on('error', reject);
  });

describe('prévia em domínio próprio', () => {
  it('endereço inválido responde 400 sem derrubar o servidor', async () => {
    const server = startPreviewHost({ port: 0, host: '127.0.0.1', preview: { portOfToken: () => undefined } as unknown as Preview });
    await once(server, 'listening');
    const { port } = server.address() as AddressInfo;
    expect(await ask(port, '//')).toMatch(/^HTTP\/1\.1 400/);
    expect(await ask(port, '/')).toMatch(/^HTTP\/1\.1 403/);
    server.close();
  });
});
