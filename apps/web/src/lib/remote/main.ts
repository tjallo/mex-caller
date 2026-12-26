/** The main phone's side: keeps the remotes up to date, and handles what they ask. */
import { MAX_REMOTES, PROTOCOL_VERSION, type ServerMessage } from '@mex-caller/protocol';
import type { Direct, DirectEvents } from './direct.ts';
import { HELLO, NUMBERED, openHello, sealAnswer } from './hello.ts';
import { parseToMain, type RemoteView, type Request, type ToRemote } from './messages.ts';
import { Channel, newNonce, type Keys } from './secure.ts';
import type { Signal, SignalEvents } from './signal.ts';

export interface MainState {
  /** The server is reachable, so new remotes can connect. */
  isOnline: boolean;
  remotes: number;
  /** A remote sees the camera picture. */
  isViewed: boolean;
  /** This session was opened in another tab or on another phone. */
  isReplaced: boolean;
}

export interface MainOptions {
  keys: Keys;
  connect: (events: SignalEvents) => Signal;
  /** Null when this browser can't connect directly. */
  connectDirectly: ((stun: readonly string[], events: DirectEvents) => Direct) | null;
  view: (remote: string) => Omit<RemoteView, 'camera'>;
  /** Does what a remote asks. Returns whether that was possible. */
  onrequest: (remote: string, rev: number, request: Request) => boolean;
  /** A remote left. */
  ongone: (remote: string) => void;
  onstate: (state: MainState) => void;
}

interface Link {
  readonly id: string;
  /** Its name at the server, or null when it isn't connected there. */
  peer: string | null;
  channel: Channel | null;
  direct: Direct | null;
  attempt: number;
  failures: number;
  retry: ReturnType<typeof setTimeout> | undefined;
  leaving: ReturnType<typeof setTimeout> | undefined;
  /** Replies to the last requests. A remote asks again when it hears nothing. */
  replies: Map<number, boolean>;
  lastView: string;
}

/** A phone that changes networks is back within this time. */
const LEAVE_MS = 10_000;
const RETRY_MS = [3000, 10_000, 30_000, 60_000];
const REMEMBERED_REPLIES = 50;

export class RemoteMain {
  private readonly options: MainOptions;
  private readonly signal: Signal;
  private readonly id = newNonce();
  private readonly links = new Map<string, Link>();
  private stun: readonly string[] = [];
  private isOnline = false;
  private isReplaced = false;
  private isClosed = false;
  private viewer: string | null = null;
  private stream: MediaStream | null = null;
  private count = 0;
  /** Hellos are handled one by one. */
  private greeting = Promise.resolve();

  constructor(options: MainOptions) {
    this.options = options;
    this.signal = options.connect({
      onmessage: (message) => this.onServer(message),
      ondown: (code) => {
        this.isOnline = false;
        this.isReplaced = code === 'replaced';
        for (const link of this.links.values()) this.lost(link);
        this.report();
      },
    });
  }

  private report() {
    if (this.isClosed) return;
    const { isOnline, isReplaced } = this;
    const isViewed = this.viewer !== null;
    this.options.onstate({ isOnline, isReplaced, isViewed, remotes: this.links.size });
  }

  private onServer(message: ServerMessage) {
    if (message.type === 'welcome') {
      this.stun = message.stun;
      this.isOnline = true;
      this.report();
    } else if (message.type === 'leave') {
      const link = this.linkOf(message.from);
      if (link) this.lost(link);
    } else if (message.type === 'data') {
      const { from, data } = message;
      if (data.startsWith(HELLO)) {
        this.greeting = this.greeting.then(() => this.greet(from, data));
      } else if (data.startsWith(NUMBERED)) this.linkOf(from)?.channel?.receive(data.slice(1));
    }
  }

  private linkOf(peer: string): Link | undefined {
    return [...this.links.values()].find((link) => link.peer === peer);
  }

  private async greet(peer: string, text: string) {
    const { key } = this.options.keys;
    const hello = await openHello(key, text);
    if (!hello || this.isClosed) return;
    const nonce = newNonce();
    const answer = await sealAnswer(key, hello.nonce, this.id, nonce);
    if (this.isClosed) return;
    this.signal.send(answer, peer);
    // The remote reads the version in the answer, and says what to do.
    if (hello.version !== PROTOCOL_VERSION) return;

    const link = this.links.get(hello.id) ?? this.newLink(hello.id);
    if (!link) return;
    clearTimeout(link.leaving);
    link.channel?.close();
    link.peer = peer;
    link.channel = new Channel({
      key,
      context: `${hello.nonce} ${nonce}`,
      role: 'main',
      transmit: (sealed) => this.signal.send(NUMBERED + sealed, peer),
      onvalue: (value) => this.onValue(link, value),
      onbroken: () => this.signal.restart(),
    });
    this.sendView(link, true);
    link.failures = 0;
    if (!link.direct?.isOpen) this.startDirect(link);
    this.report();
  }

  private newLink(id: string): Link | null {
    if (this.links.size >= MAX_REMOTES) {
      // A remote that was reloaded comes back with another id, before the old one is given up.
      const gone = [...this.links.values()].find((link) => !link.channel && !link.direct?.isOpen);
      if (!gone) return null;
      this.drop(gone);
    }
    const link: Link = {
      id,
      peer: null,
      channel: null,
      direct: null,
      attempt: 0,
      failures: 0,
      retry: undefined,
      leaving: undefined,
      replies: new Map(),
      lastView: '',
    };
    this.links.set(id, link);
    return link;
  }

  /** The remote is no longer connected to the server. A direct connection may still work. */
  private lost(link: Link) {
    link.peer = null;
    link.channel?.close();
    link.channel = null;
    this.leaveSoon(link);
  }

  private leaveSoon(link: Link) {
    clearTimeout(link.leaving);
    if (link.channel || link.direct?.isOpen) return;
    link.leaving = setTimeout(() => this.drop(link), LEAVE_MS);
  }

  private drop(link: Link) {
    if (!this.links.delete(link.id)) return;
    clearTimeout(link.leaving);
    clearTimeout(link.retry);
    link.channel?.close();
    link.direct?.close();
    if (this.viewer === link.id) this.setViewer(null);
    this.options.ongone(link.id);
    this.report();
  }

  private startDirect(link: Link) {
    clearTimeout(link.retry);
    link.direct?.close();
    link.direct = null;
    const { connectDirectly } = this.options;
    if (!connectDirectly || !link.channel) return;
    const attempt = (link.attempt += 1);
    const isCurrent = () => link.attempt === attempt && this.links.get(link.id) === link;
    link.direct = connectDirectly(this.stun, {
      onpart: (part) => isCurrent() && this.send(link, { type: 'rtc', attempt, ...part }),
      onmessage: (value) => isCurrent() && this.onValue(link, value),
      onchange: () => {
        if (!isCurrent()) return;
        if (link.direct?.isOpen) {
          clearTimeout(link.leaving);
          link.failures = 0;
        } else this.leaveSoon(link);
        // What was sent over the other path may be lost.
        this.sendView(link, true);
      },
      onfail: () => {
        if (!isCurrent()) return;
        link.direct = null;
        if (this.viewer === link.id) this.setViewer(null);
        this.leaveSoon(link);
        this.sendView(link, true);
        const wait = RETRY_MS[Math.min(link.failures, RETRY_MS.length - 1)];
        link.failures += 1;
        link.retry = setTimeout(() => this.startDirect(link), wait);
      },
    });
  }

  private send(link: Link, message: ToRemote) {
    if (link.direct?.isOpen) link.direct.send(message);
    else link.channel?.send(message);
  }

  private onValue(link: Link, value: unknown) {
    const message = parseToMain(value);
    if (message?.type === 'rtc') {
      if (message.attempt === link.attempt) link.direct?.handle(message);
    } else if (message) {
      const { id, rev, request } = message;
      let ok = link.replies.get(id);
      if (ok === undefined) {
        ok =
          request.type === 'camera'
            ? this.onCamera(link, request.on)
            : this.options.onrequest(link.id, rev, request);
        link.replies.set(id, ok);
        const [oldest] = link.replies.keys();
        if (link.replies.size > REMEMBERED_REPLIES && oldest !== undefined) {
          link.replies.delete(oldest);
        }
      }
      // First the new table, so the remote never shows the old one after a reply.
      this.sendView(link);
      this.send(link, { type: 'reply', id, ok });
    }
  }

  private onCamera(link: Link, on: boolean): boolean {
    if (!on) {
      if (this.viewer === link.id) this.setViewer(null);
      return true;
    }
    // The picture only goes over a direct connection.
    if (!link.direct?.isOpen) return false;
    this.setViewer(link.id);
    return true;
  }

  private setViewer(id: string | null) {
    this.viewer = id;
    this.showStream();
    this.publish();
    this.report();
  }

  private showStream() {
    for (const link of this.links.values()) {
      link.direct?.show(link.id === this.viewer ? this.stream : null);
    }
  }

  /** The picture of the camera, or null while it is off. */
  setStream(stream: MediaStream | null): void {
    this.stream = stream;
    this.showStream();
  }

  private sendView(link: Link, always = false) {
    const camera = this.viewer === null ? null : this.viewer === link.id ? 'you' : 'other';
    const view: RemoteView = { ...this.options.view(link.id), camera };
    const text = JSON.stringify(view);
    if (!always && text === link.lastView) return;
    link.lastView = text;
    this.send(link, { type: 'view', count: (this.count += 1), view });
  }

  /** Sends the table to every remote, if something changed for it. */
  publish(): void {
    for (const link of this.links.values()) this.sendView(link);
  }

  close(): void {
    this.isClosed = true;
    for (const link of [...this.links.values()]) this.drop(link);
    this.signal.close();
  }
}
