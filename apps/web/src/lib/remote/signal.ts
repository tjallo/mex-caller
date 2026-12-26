/** The connection to the server at `/signal`. It comes back by itself. */
import {
  CLOSE,
  parseServerMessage,
  SERVICE,
  SIGNAL_PATH,
  type Role,
  type ServerMessage,
} from '@mex-caller/protocol';

const RETRY_MS = [500, 1000, 2000, 5000, 10_000];
/** After this long in the background, a connection that looks open is often dead. */
const HIDDEN_MS = 10_000;

const addressOf = () => new URL(SIGNAL_PATH, new URL(import.meta.env.BASE_URL, location.href));

/** Whether this site has a server for remotes. Null when there is no internet. */
export async function hasServer(fetchFile: typeof fetch = fetch): Promise<boolean | null> {
  let response: Response;
  try {
    response = await fetchFile(addressOf(), { cache: 'no-store' });
  } catch {
    return null;
  }
  try {
    return ((await response.json()) as { service?: unknown }).service === SERVICE;
  } catch {
    // A site with only static files. A proxy answers with 502 while the server restarts.
    return response.status >= 500 ? null : false;
  }
}

export interface SignalEvents {
  onmessage: (message: ServerMessage) => void;
  /** `code` says why, when the server doesn't want this phone back. */
  ondown: (code: 'full' | 'replaced' | null) => void;
}

export interface Signal {
  send(data: string, to?: string): void;
  restart(): void;
  close(): void;
}

export class SignalSocket implements Signal {
  private socket: WebSocket | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private tries = 0;
  private hiddenAt = 0;
  private readonly url: string;
  private readonly events: SignalEvents;
  private readonly stop = new AbortController();

  constructor(room: string, role: Role, events: SignalEvents) {
    const url = addressOf();
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    url.search = new URLSearchParams({ room, role }).toString();
    this.url = url.href;
    this.events = events;
    const { signal } = this.stop;
    addEventListener('online', () => this.restart(), { signal });
    document.addEventListener('visibilitychange', () => this.onVisibility(), { signal });
    this.connect();
  }

  private onVisibility() {
    if (document.visibilityState === 'hidden') this.hiddenAt = Date.now();
    else if (!this.socket || Date.now() - this.hiddenAt > HIDDEN_MS) this.restart();
  }

  private connect() {
    clearTimeout(this.timer);
    const socket = new WebSocket(this.url);
    this.socket = socket;
    socket.onmessage = (event) => {
      const message = typeof event.data === 'string' ? parseServerMessage(event.data) : null;
      if (this.socket !== socket || !message) return;
      this.tries = 0;
      this.events.onmessage(message);
    };
    socket.onclose = ({ code }) => {
      if (this.socket !== socket) return;
      this.socket = null;
      const isFinal = code === CLOSE.full || code === CLOSE.replaced;
      if (isFinal) {
        this.close();
        this.events.ondown(code === CLOSE.full ? 'full' : 'replaced');
        return;
      }
      this.events.ondown(null);
      this.timer = setTimeout(() => this.connect(), RETRY_MS[this.tries] ?? 10_000);
      this.tries = Math.min(this.tries + 1, RETRY_MS.length);
    };
  }

  send(data: string, to?: string): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ to, data }));
  }

  /** Connects again right away. */
  restart(): void {
    if (this.stop.signal.aborted) return;
    const old = this.socket;
    this.socket = null;
    old?.close();
    if (old) this.events.ondown(null);
    this.connect();
  }

  close(): void {
    this.stop.abort();
    clearTimeout(this.timer);
    const old = this.socket;
    this.socket = null;
    old?.close();
  }
}
