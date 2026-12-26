/** The remote's side: shows what the main phone sends, and asks it to change things. */
import { PROTOCOL_VERSION, type ServerMessage } from '@mex-caller/protocol';
import type { Direct, DirectEvents } from './direct.ts';
import { HELLO, NUMBERED, openAnswer, sealHello } from './hello.ts';
import {
  parseToRemote,
  type RemoteView,
  type Request,
  type RtcMessage,
  type ToMain,
} from './messages.ts';
import { Channel, newNonce, type Keys } from './secure.ts';
import type { Signal, SignalEvents } from './signal.ts';

export type RemoteStatus =
  /** Looking for the server or the main phone. */
  | 'connecting'
  /** The main phone is not there. */
  | 'waiting'
  /** Connected through the server. */
  | 'server'
  /** Connected directly. */
  | 'direct'
  | 'full'
  /** The phones have versions that don't work together. */
  | 'version';

export interface RemoteState {
  status: RemoteStatus;
  view: RemoteView | null;
  /** The camera picture. Only there when it was asked for. */
  stream: MediaStream | null;
}

export type Reply = 'done' | 'refused' | 'lost';

export interface ClientOptions {
  keys: Keys;
  connect: (events: SignalEvents) => Signal;
  connectDirectly: ((stun: readonly string[], events: DirectEvents) => Direct) | null;
  onstate: (state: RemoteState) => void;
}

/** How long to wait for an answer before asking again, and before giving up. */
const HELLO_MS = 3000;
const AGAIN_MS = 1500;
const LOST_MS = 6000;

interface Waiting {
  finish: (reply: Reply) => void;
}

export class RemoteClient {
  private readonly options: ClientOptions;
  private readonly signal: Signal;
  private readonly id = newNonce();
  private stun: readonly string[] = [];
  private isMainOnline = false;
  private isServerUp = false;
  private problem: 'full' | 'version' | null = null;
  private nonce = '';
  private mainId = '';
  private incoming: Promise<void> = Promise.resolve();
  private helloTimer: ReturnType<typeof setTimeout> | undefined;
  private channel: Channel | null = null;
  private direct: Direct | null = null;
  private attempt = 0;
  private view: RemoteView | null = null;
  private stream: MediaStream | null = null;
  private count = 0;
  private nextId = 0;
  private readonly waiting = new Map<number, Waiting>();
  private isClosed = false;

  constructor(options: ClientOptions) {
    this.options = options;
    this.signal = options.connect({
      onmessage: (message) => this.onServer(message),
      ondown: (code) => {
        this.isServerUp = false;
        if (code === 'full') this.problem = 'full';
        this.dropChannel();
        this.report();
      },
    });
  }

  private get status(): RemoteStatus {
    if (this.direct?.isOpen) return 'direct';
    if (this.problem) return this.problem;
    if (this.channel) return 'server';
    return this.isServerUp && !this.isMainOnline ? 'waiting' : 'connecting';
  }

  private report() {
    if (this.isClosed) return;
    const { status, view } = this;
    const stream = view?.camera === 'you' && status === 'direct' ? this.stream : null;
    this.options.onstate({ status, view, stream });
  }

  private dropChannel() {
    clearTimeout(this.helloTimer);
    this.channel?.close();
    this.channel = null;
  }

  private onServer(message: ServerMessage) {
    if (message.type === 'welcome' || message.type === 'main') {
      if (message.type === 'welcome') {
        this.stun = message.stun;
        this.isServerUp = true;
      }
      this.isMainOnline = message.type === 'welcome' ? message.mainOnline : message.online;
      this.dropChannel();
      if (this.isMainOnline) void this.greet();
      this.report();
    } else if (message.type === 'data') {
      const { data } = message;
      // In order: numbered messages follow right after the answer that makes the channel.
      this.incoming = this.incoming.then(() => {
        if (data.startsWith(HELLO)) return this.onAnswer(data);
        if (data.startsWith(NUMBERED)) this.channel?.receive(data.slice(1));
      });
    }
  }

  private async greet() {
    clearTimeout(this.helloTimer);
    this.helloTimer = setTimeout(() => void this.greet(), HELLO_MS);
    this.nonce = newNonce();
    const text = await sealHello(this.options.keys.key, this.id, this.nonce);
    if (!this.isClosed) this.signal.send(text);
  }

  private async onAnswer(text: string) {
    const { key } = this.options.keys;
    const { nonce } = this;
    const answer = await openAnswer(key, nonce, text);
    // It may be an answer to an older hello.
    if (!answer || this.isClosed || this.nonce !== nonce) return;
    clearTimeout(this.helloTimer);
    this.problem = answer.version === PROTOCOL_VERSION ? null : 'version';
    if (!this.problem) {
      if (answer.id !== this.mainId) this.forget();
      this.mainId = answer.id;
      this.channel?.close();
      this.channel = new Channel({
        key,
        context: `${nonce} ${answer.nonce}`,
        role: 'remote',
        transmit: (sealed) => this.signal.send(NUMBERED + sealed),
        onvalue: (value) => this.onValue(value),
        onbroken: () => this.signal.restart(),
      });
    }
    this.report();
  }

  /** The main phone started again, and counts from the beginning. */
  private forget() {
    this.direct?.close();
    this.direct = null;
    this.stream = null;
    this.attempt = 0;
    this.count = 0;
  }

  private onValue(value: unknown) {
    const message = parseToRemote(value);
    if (message?.type === 'rtc') this.onRtc(message);
    else if (message?.type === 'reply') {
      this.waiting.get(message.id)?.finish(message.ok ? 'done' : 'refused');
    } else if (message && message.count > this.count) {
      // An older one can arrive later, over the other path.
      this.count = message.count;
      this.view = message.view;
      this.report();
    }
  }

  private onRtc(message: RtcMessage) {
    const { connectDirectly } = this.options;
    if (!connectDirectly || message.attempt < this.attempt) return;
    if (message.attempt > this.attempt || !this.direct) {
      if (message.attempt === this.attempt) return; // failed here, a new attempt follows
      this.attempt = message.attempt;
      this.direct?.close();
      this.stream = null;
      const { attempt } = this;
      const isCurrent = () => this.attempt === attempt && !this.isClosed;
      this.direct = connectDirectly(this.stun, {
        onpart: (part) => isCurrent() && this.send({ type: 'rtc', attempt, ...part }),
        onmessage: (value) => isCurrent() && this.onValue(value),
        onchange: () => isCurrent() && this.report(),
        onfail: () => {
          if (!isCurrent()) return;
          this.direct = null;
          this.stream = null;
          this.report();
        },
        onstream: (stream) => {
          if (!isCurrent()) return;
          this.stream = stream;
          this.report();
        },
      });
    }
    this.direct?.handle(message);
  }

  private send(message: ToMain, avoidDirect = false) {
    if (this.direct?.isOpen && !(avoidDirect && this.channel)) this.direct.send(message);
    else this.channel?.send(message);
  }

  /** Asks the main phone to do something. It is never done twice. */
  request(request: Request): Promise<Reply> {
    const id = (this.nextId += 1);
    const message: ToMain = { type: 'request', id, rev: this.view?.table.rev ?? 0, request };
    return new Promise((resolve) => {
      const again = setTimeout(() => this.send(message, true), AGAIN_MS);
      const lost = setTimeout(() => {
        this.waiting.get(id)?.finish('lost');
        this.signal.restart();
      }, LOST_MS);
      this.waiting.set(id, {
        finish: (reply) => {
          clearTimeout(again);
          clearTimeout(lost);
          this.waiting.delete(id);
          resolve(reply);
        },
      });
      this.send(message);
    });
  }

  close(): void {
    this.isClosed = true;
    this.dropChannel();
    this.direct?.close();
    this.signal.close();
    for (const { finish } of [...this.waiting.values()]) finish('lost');
  }
}
