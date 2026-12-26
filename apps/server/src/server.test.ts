import type { AddressInfo } from 'node:net';
import { CLOSE, type ServerMessage } from '@mex-caller/protocol';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { Budget } from './budget.ts';
import { createSignalServer } from './server.ts';

const ROOM = 'a'.repeat(32);
let server: ReturnType<typeof createSignalServer>;
let host = '';

beforeEach(async () => {
  server = createSignalServer({ stun: ['stun:stun.test'], pingMs: 50, maxPhonesPerAddress: 8 });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterEach(() => new Promise((resolve) => server.close(resolve)));

class Phone {
  readonly socket: WebSocket;
  readonly closed: Promise<number>;
  private readonly messages: ServerMessage[] = [];
  private wake = () => {};

  constructor(role: string, room = ROOM, origin = `http://${host}`) {
    this.socket = new WebSocket(`ws://${host}/signal?room=${room}&role=${role}`, { origin });
    this.socket.on('message', (data) => {
      this.messages.push(JSON.parse(String(data)) as ServerMessage);
      this.wake();
    });
    this.socket.on('error', () => {});
    this.closed = new Promise((resolve) => this.socket.on('close', resolve));
  }
  async next(): Promise<ServerMessage> {
    while (this.messages.length === 0) await new Promise<void>((resolve) => (this.wake = resolve));
    return this.messages.shift() as ServerMessage;
  }
  say(message: unknown) {
    this.socket.send(JSON.stringify(message));
  }
}

it('passes messages between the main phone and its remotes', async () => {
  const main = new Phone('main');
  expect(await main.next()).toEqual({
    type: 'welcome',
    stun: ['stun:stun.test'],
    mainOnline: true,
  });
  const [one, two] = [new Phone('remote'), new Phone('remote')];
  expect(await one.next()).toMatchObject({ type: 'welcome', mainOnline: true });
  await two.next();
  one.say({ data: 'hello' });
  const hello = await main.next();
  expect(hello).toMatchObject({ type: 'data', data: 'hello' });
  const from = (hello as { from: string }).from;
  main.say({ to: 'nobody', data: 'lost' });
  main.say({ to: from, data: 'answer' });
  expect(await one.next()).toEqual({ type: 'data', from: 'main', data: 'answer' });
  one.socket.close();
  expect(await main.next()).toEqual({ type: 'leave', from });
});

it('keeps rooms apart', async () => {
  const main = new Phone('main');
  await main.next();
  const other = new Phone('remote', 'b'.repeat(32));
  expect(await other.next()).toMatchObject({ mainOnline: false });
});

it('tells remotes when the main phone comes, reloads and goes', async () => {
  const remote = new Phone('remote');
  expect(await remote.next()).toMatchObject({ mainOnline: false });
  const main = new Phone('main');
  expect(await remote.next()).toEqual({ type: 'main', online: true });
  const reloaded = new Phone('main');
  expect(await main.closed).toBe(CLOSE.replaced);
  expect(await remote.next()).toEqual({ type: 'main', online: true });
  reloaded.socket.close();
  expect(await remote.next()).toEqual({ type: 'main', online: false });
});

it('allows four remotes, and another one after somebody left', async () => {
  const remotes = [1, 2, 3, 4].map(() => new Phone('remote'));
  for (const remote of remotes) await remote.next();
  expect(await new Phone('remote').closed).toBe(CLOSE.full);
  const main = new Phone('main');
  await main.next();
  remotes[0]?.socket.close();
  await main.next();
  expect(await new Phone('remote').next()).toMatchObject({ type: 'welcome' });
});

it('refuses other websites, bad rooms and bad roles', async () => {
  for (const phone of [
    new Phone('main', ROOM, 'https://evil.test'),
    new Phone('main', ROOM, ''),
    new Phone('main', 'short'),
    new Phone('boss'),
  ]) {
    expect(await phone.closed).toBe(1006);
  }
});

it('closes phones that send nonsense or too much', async () => {
  const nonsense = new Phone('remote');
  await nonsense.next();
  nonsense.socket.send('nonsense');
  expect(await nonsense.closed).toBe(CLOSE.badMessage);
  const fast = new Phone('remote');
  await fast.next();
  for (let i = 0; i < 300; i += 1) fast.say({ data: '' });
  expect(await fast.closed).toBe(CLOSE.tooFast);
  const large = new Phone('remote');
  await large.next();
  large.say({ data: 'x'.repeat(70_000) });
  expect(await large.closed).toBe(1009);
});

it('notices a phone that is gone without saying so', async () => {
  const main = new Phone('main');
  await main.next();
  const remote = new Phone('remote');
  await remote.next();
  remote.socket.pause(); // no longer answers
  expect(await main.next()).toMatchObject({ type: 'leave' });
});

it('limits the phones per address', async () => {
  const phones = Array.from({ length: 8 }, (_, i) => new Phone('main', String(i).repeat(32)));
  for (const phone of phones) await phone.next();
  expect(await new Phone('main').closed).toBe(1006);
});

it('says over HTTP what it is', async () => {
  const response = await fetch(`http://${host}/signal`);
  expect(await response.json()).toEqual({ service: 'mex-caller-signal', version: 1 });
  expect((await fetch(`http://${host}/other`)).status).toBe(404);
});

it('refills the budget over time', () => {
  const budget = new Budget(2, 1, 0);
  expect([budget.spend(0), budget.spend(0), budget.spend(0)]).toEqual([true, true, false]);
  expect([budget.spend(1000), budget.spend(1000)]).toEqual([true, false]);
});
