/** The main phone and its remotes together, with a server and direct connections made of memory. */
import type { Request, RtcPart, ServerMessage } from '@mex-caller/protocol';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RemoteClient, type RemoteState } from './client.ts';
import type { Direct, DirectEvents } from './direct.ts';
import { RemoteMain, type MainState } from './main.ts';
import { MAIN, tableOf, viewOf } from '../table/table.ts';
import { keysOf, newSecret, type Keys } from './secure.ts';
import type { SignalEvents } from './signal.ts';

/** The server. Every message that it sees is kept, to check that it can't read them. */
class Hub {
  main: SignalEvents | null = null;
  remotes = new Map<string, SignalEvents>();
  seen: string[] = [];
  remoteSignals: { restart(): void }[] = [];
  /** Changes or drops messages. */
  tamper = (data: string): string | null => data;
  private nextId = 0;

  private give(events: SignalEvents | null | undefined, message: ServerMessage) {
    queueMicrotask(() => events?.onmessage(message));
  }
  connectMain = (events: SignalEvents) => {
    const up = () => {
      this.main = events;
      this.give(events, { type: 'welcome', stun: ['stun:x'], mainOnline: true });
      for (const remote of this.remotes.values()) this.give(remote, { type: 'main', online: true });
    };
    const down = () => {
      this.main = null;
      for (const remote of this.remotes.values())
        this.give(remote, { type: 'main', online: false });
    };
    up();
    return {
      send: (data: string, to = '') => {
        this.seen.push(data);
        const changed = this.tamper(data);
        if (changed !== null)
          this.give(this.remotes.get(to), { type: 'data', from: 'main', data: changed });
      },
      restart: () => {
        down();
        events.ondown(null);
        up();
      },
      close: down,
    };
  };
  connectRemote = (events: SignalEvents) => {
    let id = '';
    const up = () => {
      id = String((this.nextId += 1));
      this.remotes.set(id, events);
      this.give(events, { type: 'welcome', stun: [], mainOnline: this.main !== null });
    };
    const down = () => {
      this.remotes.delete(id);
      this.give(this.main, { type: 'leave', from: id });
    };
    up();
    const signal = {
      send: (data: string) => {
        this.seen.push(data);
        const changed = this.tamper(data);
        if (changed !== null) this.give(this.main, { type: 'data', from: id, data: changed });
      },
      restart: () => {
        down();
        events.ondown(null);
        up();
      },
      close: down,
    };
    this.remoteSignals.push(signal);
    return signal;
  };
}

/** Direct connections that open when both sides have heard from each other. */
class Wire implements Direct {
  static works = true;
  static all: Wire[] = [];
  isOpen = false;
  shown: MediaStream | null = null;
  other: Wire | undefined;
  readonly name = String(Wire.all.length);
  readonly events: DirectEvents;
  constructor(isMain: boolean, events: DirectEvents) {
    this.events = events;
    Wire.all.push(this);
    if (isMain) queueMicrotask(() => events.onpart(this.part('offer')));
  }
  private part = (type: 'offer' | 'answer'): RtcPart => ({ description: { type, sdp: this.name } });
  handle({ description }: RtcPart) {
    this.other = Wire.all[Number(description?.sdp)];
    if (description?.type === 'offer') this.events.onpart(this.part('answer'));
    else if (Wire.works) for (const wire of [this, this.other]) wire?.open();
    else this.events.onfail();
  }
  private open() {
    this.isOpen = true;
    this.events.onchange();
  }
  send(value: unknown) {
    const { other } = this;
    const text = JSON.stringify(value);
    queueMicrotask(() => other?.isOpen && other.events.onmessage(JSON.parse(text)));
  }
  show(stream: MediaStream | null) {
    this.shown = stream;
    if (stream) this.other?.events.onstream?.(stream);
  }
  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    const { other } = this;
    queueMicrotask(() => {
      if (!other?.isOpen) return;
      other.isOpen = false;
      other.events.onfail();
    });
  }
}

let hub: Hub;
let keys: Keys;
const open: { close(): void }[] = [];
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  hub = new Hub();
  keys = await keysOf(newSecret());
  Wire.works = true;
  Wire.all = [];
});
afterEach(() => {
  for (const each of open.splice(0)) each.close();
  vi.useRealTimers();
});

/** Encryption runs on another thread. This counts what is still running. */
let running = 0;
const count = async (work: Promise<ArrayBuffer>) => {
  running += 1;
  return work.finally(() => (running -= 1));
};
const { subtle } = crypto;
const encrypt = subtle.encrypt.bind(subtle);
const decrypt = subtle.decrypt.bind(subtle);
subtle.encrypt = (...args) => count(encrypt(...args));
subtle.decrypt = (...args) => count(decrypt(...args));

/** Lets encryption and messages finish, without letting the timers run. */
const settle = async () => {
  for (let quiet = 0; quiet < 10; quiet += 1) {
    await new Promise((resolve) => setImmediate(resolve));
    if (running > 0) quiet = 0;
  }
};
const wait = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await settle();
};

function startMain() {
  const asked: { remote: string; rev: number; request: Request }[] = [];
  const gone: string[] = [];
  const box = { rev: 1, state: null as MainState | null, asked, gone };
  const main = new RemoteMain({
    keys,
    connect: hub.connectMain,
    connectDirectly: (_, events) => new Wire(true, events),
    view: () => ({
      started: true,
      muted: false,
      names: [],
      table: { ...viewOf(tableOf(null), MAIN), rev: box.rev },
    }),
    onrequest: (remote, rev, request) => {
      asked.push({ remote, rev, request });
      if (rev !== box.rev) return false;
      box.rev += 1;
      return true;
    },
    ongone: (remote) => gone.push(remote),
    onstate: (state) => (box.state = state),
  });
  open.push(main);
  return Object.assign(box, { main });
}
function startRemote() {
  const box = { state: null as RemoteState | null };
  const client = new RemoteClient({
    keys,
    connect: hub.connectRemote,
    connectDirectly: (_, events) => new Wire(false, events),
    onstate: (state) => (box.state = state),
  });
  open.push(client);
  return Object.assign(box, { client });
}

it('connects directly, shows the table and changes it', async () => {
  const main = startMain();
  const remote = startRemote();
  await settle();
  expect(main.state).toEqual({ isOnline: true, remotes: 1, isViewed: false, isReplaced: false });
  expect(remote.state).toMatchObject({ status: 'direct', view: { started: true, camera: null } });
  const before = hub.seen.length;
  expect(await remote.client.request({ type: 'undo' })).toBe('done');
  expect(remote.state?.view?.table.rev).toBe(2);
  expect(hub.seen.length).toBe(before);
  expect(hub.seen.join()).not.toContain('started');
});

it('uses the server when a direct connection fails, and keeps trying', async () => {
  Wire.works = false;
  const main = startMain();
  const remote = startRemote();
  await settle();
  expect(remote.state?.status).toBe('server');
  expect(await remote.client.request({ type: 'undo' })).toBe('done');
  expect(main.asked).toHaveLength(1);
  expect(await remote.client.request({ type: 'camera', on: true })).toBe('refused');
  Wire.works = true;
  await wait(3000);
  expect(remote.state?.status).toBe('direct');
});

it('refuses a tap on an older table', async () => {
  const main = startMain();
  const remote = startRemote();
  await settle();
  main.rev = 5; // changed, but the remote doesn't know yet
  expect(await remote.client.request({ type: 'undo' })).toBe('refused');
  expect(remote.state?.view?.table.rev).toBe(5);
  expect(await remote.client.request({ type: 'undo' })).toBe('done');
});

it('stays connected directly when the server is gone', async () => {
  const main = startMain();
  const remote = startRemote();
  await settle();
  const old = hub.main;
  hub.main = null;
  hub.remotes.clear();
  old?.ondown(null);
  await wait(20_000);
  expect(main.state).toMatchObject({ isOnline: false, remotes: 1 });
  expect(remote.state?.status).toBe('direct');
  expect(await remote.client.request({ type: 'undo' })).toBe('done');
});

it('does a request once, also when the reply was lost', async () => {
  Wire.works = false;
  const main = startMain();
  const remote = startRemote();
  await settle();
  Wire.works = true;
  await wait(3000);
  // The direct connection looks open, but nothing arrives any more.
  const [mine] = Wire.all.filter((wire) => wire.isOpen);
  expect(mine).toBeDefined();
  for (const wire of Wire.all) wire.send = () => {};
  const reply = remote.client.request({ type: 'undo' });
  await wait(1500);
  expect(main.asked).toHaveLength(1);
  await wait(6000);
  expect(await reply).toBe('lost');
  expect(main.asked).toHaveLength(1);
});

it('gives the camera picture to one remote at a time', async () => {
  const main = startMain();
  const [one, two] = [startRemote(), startRemote()];
  await settle();
  const stream = { id: 'picture' } as unknown as MediaStream;
  main.main.setStream(stream);
  expect(one.state?.stream).toBeNull();
  expect(await one.client.request({ type: 'camera', on: true })).toBe('done');
  expect(one.state).toMatchObject({ stream, view: { camera: 'you' } });
  expect(two.state).toMatchObject({ stream: null, view: { camera: 'other' } });
  expect(main.state?.isViewed).toBe(true);

  await two.client.request({ type: 'camera', on: true });
  await settle();
  expect(one.state).toMatchObject({ stream: null, view: { camera: 'other' } });
  expect(Wire.all.filter((wire) => wire.shown === stream)).toHaveLength(1);

  await one.client.request({ type: 'camera', on: false }); // not its picture
  expect(main.state?.isViewed).toBe(true);
  two.client.close();
  await settle();
  expect(main.state?.isViewed).toBe(false);
  expect(Wire.all.filter((wire) => wire.isOpen && wire.shown)).toHaveLength(0);
});

it('gives up a remote that stays away, but not one that comes back', async () => {
  Wire.works = false;
  const main = startMain();
  const remote = startRemote();
  await settle();
  hub.remoteSignals[0]?.restart();
  await settle();
  await wait(11_000);
  expect(main.gone).toEqual([]);
  expect(remote.state?.status).toBe('server');

  remote.client.close();
  await wait(9000);
  expect(main.gone).toEqual([]);
  await wait(1000);
  expect(main.gone).toHaveLength(1);
  expect(main.state?.remotes).toBe(0);
});

it('comes back after a reload of the main phone', async () => {
  const first = startMain();
  const remote = startRemote();
  await settle();
  await remote.client.request({ type: 'undo' });
  first.main.close();
  await settle();
  expect(remote.state?.status).toBe('waiting');
  const second = startMain();
  await settle();
  expect(remote.state).toMatchObject({ status: 'direct', view: { table: { rev: 1 } } });
  expect(await remote.client.request({ type: 'undo' })).toBe('done');
  expect(second.asked).toHaveLength(1);
});

it('recovers when the server changes a message', async () => {
  Wire.works = false;
  startMain();
  const remote = startRemote();
  await settle();
  hub.tamper = (data) => {
    hub.tamper = (same) => same;
    return `${data.slice(0, 5)}AAAA${data.slice(9)}`;
  };
  const reply = remote.client.request({ type: 'undo' });
  await settle();
  await wait(1500);
  expect(await reply).toBe('done');
  expect(remote.state?.status).toBe('server');
});

it('ignores phones with another secret', async () => {
  const main = startMain();
  keys = { ...keys, key: (await keysOf(newSecret())).key };
  const stranger = startRemote();
  await settle();
  expect(main.state?.remotes).toBe(0);
  expect(stranger.state?.status).toBe('connecting');
});
