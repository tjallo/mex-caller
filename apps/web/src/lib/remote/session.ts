/** The remotes of this phone: the secret, the address in the QR code, and the connections. */
import { canConnectDirectly, DirectLink } from './direct.ts';
import { RemoteMain, type MainOptions, type MainState } from './main.ts';
import { isSecret, keysOf } from './secure.ts';
import { SignalSocket } from './signal.ts';

export type SessionState = MainState;
type Handlers = Pick<MainOptions, 'view' | 'onrequest' | 'ongone' | 'onstate'>;

const KEY = 'mex-caller.remote';
/** Remotes come back after a reload, but not to a game of another day. */
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

function save(secret: string | null) {
  try {
    if (secret) localStorage.setItem(KEY, JSON.stringify({ secret, at: Date.now() }));
    else localStorage.removeItem(KEY);
  } catch {
    // Then a reload ends the session.
  }
}

export const addressFor = (secret: string): string =>
  new URL(`#/remote/${secret}`, new URL(import.meta.env.BASE_URL, location.href)).href;

export class MainSession {
  readonly address: string;
  private main: RemoteMain | null = null;
  private stream: MediaStream | null = null;
  private isEnded = false;

  /** The secret of a session that was open when the page was reloaded. */
  static saved(): string | null {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
      const isRecent = typeof saved.at === 'number' && Date.now() - saved.at < MAX_AGE_MS;
      return isRecent && isSecret(saved.secret) ? saved.secret : null;
    } catch {
      return null;
    }
  }

  constructor(secret: string, handlers: Handlers) {
    this.address = addressFor(secret);
    save(secret);
    void keysOf(secret).then((keys) => {
      if (this.isEnded) return;
      this.main = new RemoteMain({
        ...handlers,
        keys,
        connect: (events) => new SignalSocket(keys.room, 'main', events),
        connectDirectly: canConnectDirectly()
          ? (stun, events) => new DirectLink('main', stun, events)
          : null,
        onstate: (state) => {
          if (state.remotes > 0) save(secret);
          handlers.onstate(state);
        },
      });
      this.main.setStream(this.stream);
    });
  }

  publish(): void {
    this.main?.publish();
  }

  setStream(stream: MediaStream | null): void {
    this.stream = stream;
    this.main?.setStream(stream);
  }

  /** Disconnects all remotes. The QR code no longer works. */
  end(): void {
    this.isEnded = true;
    save(null);
    this.main?.close();
  }
}
