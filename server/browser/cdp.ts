// Cliente mínimo do Chrome DevTools Protocol (CDP) por WebSocket (o WebSocket nativo do Node 22+, sem dependências).
// Uma conexão com o navegador inteiro; as abas falam por sessões "flatten" (sessionId em cada mensagem).

export type CdpListener = (method: string, params: Record<string, unknown>, sessionId?: string) => void;

export class CdpError extends Error {}

export class Cdp {
  private next = 0;
  private readonly pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  private readonly listeners = new Set<CdpListener>();
  private closed = false;
  onClose?: () => void;

  private constructor(private readonly ws: WebSocket) {
    ws.addEventListener('message', (ev) => this.onMessage(String(ev.data)));
    ws.addEventListener('close', () => this.shutdown());
    ws.addEventListener('error', () => this.shutdown());
  }

  static connect(url: string, timeoutMs = 10_000): Promise<Cdp> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      const timer = setTimeout(() => {
        ws.close();
        reject(new CdpError('o navegador não respondeu'));
      }, timeoutMs);
      ws.addEventListener('open', () => {
        clearTimeout(timer);
        resolve(new Cdp(ws));
      }, { once: true });
      ws.addEventListener('error', () => {
        clearTimeout(timer);
        reject(new CdpError('não deu para conectar ao navegador'));
      }, { once: true });
    });
  }

  get isClosed(): boolean {
    return this.closed;
  }

  send<T = Record<string, unknown>>(method: string, params: Record<string, unknown> = {}, sessionId?: string, timeoutMs = 30_000): Promise<T> {
    if (this.closed) return Promise.reject(new CdpError('navegador fechado'));
    const id = ++this.next;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new CdpError(`${method}: sem resposta do navegador`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (v) => {
          clearTimeout(timer);
          resolve(v as T);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        },
      });
      this.ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
    });
  }

  on(cb: CdpListener): () => void {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  }

  close(): void {
    try {
      this.ws.close();
    } catch {
      // já fechado
    }
    this.shutdown();
  }

  private onMessage(raw: string): void {
    let msg: { id?: number; result?: unknown; error?: { message?: string }; method?: string; params?: Record<string, unknown>; sessionId?: string };
    try {
      msg = JSON.parse(raw) as typeof msg;
    } catch {
      return;
    }
    if (typeof msg.id === 'number') {
      const p = this.pending.get(msg.id);
      if (!p) return;
      this.pending.delete(msg.id);
      if (msg.error) p.reject(new CdpError(msg.error.message ?? 'erro do navegador'));
      else p.resolve(msg.result ?? {});
      return;
    }
    if (msg.method) for (const cb of this.listeners) cb(msg.method, msg.params ?? {}, msg.sessionId);
  }

  private shutdown(): void {
    if (this.closed) return;
    this.closed = true;
    for (const p of this.pending.values()) p.reject(new CdpError('navegador fechado'));
    this.pending.clear();
    this.onClose?.();
  }
}
