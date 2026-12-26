import { expect, it } from 'vitest';
import { isRoom, parseClientMessage, parseServerMessage, type ServerMessage } from './index.ts';

it('reads every message of the server', () => {
  const messages: ServerMessage[] = [
    { type: 'welcome', stun: ['stun:example.com'], mainOnline: true },
    { type: 'leave', from: '1' },
    { type: 'data', from: '1', data: 'x' },
    { type: 'main', online: false },
  ];
  for (const message of messages)
    expect(parseServerMessage(JSON.stringify(message))).toEqual(message);
});

it('reads messages of a phone', () => {
  expect(parseClientMessage('{"data":"x","extra":1}')).toEqual({ data: 'x' });
  expect(parseClientMessage('{"to":"1","data":"x"}')).toEqual({ to: '1', data: 'x' });
});

it('refuses anything else', () => {
  for (const text of ['', 'null', '1', '{}', '{"data":1}', '{"to":1,"data":"x"}']) {
    expect(parseClientMessage(text)).toBeNull();
    expect(parseServerMessage(text)).toBeNull();
  }
  for (const type of ['welcome', 'leave', 'data', 'main', 'other']) {
    expect(parseServerMessage(JSON.stringify({ type }))).toBeNull();
  }
});

it('knows a room name', () => {
  expect(isRoom('0123456789abcdef0123456789abcdef')).toBe(true);
  for (const value of [null, '', '0123', 'g'.repeat(32), 'a'.repeat(33)]) {
    expect(isRoom(value)).toBe(false);
  }
});
