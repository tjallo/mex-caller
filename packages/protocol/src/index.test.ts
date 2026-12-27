import { expect, it } from 'vitest';
import {
  ClientMessage,
  parse,
  parseJson,
  Request,
  ServerMessage,
  SignalQuery,
  ToMain,
  ToRemote,
} from './index.ts';

const players = [
  { id: 'a', name: 'Anna' },
  { id: 'b', name: 'Bob' },
];
const requests: Request[] = [
  { type: 'dice', faces: [2, 1], correcting: true },
  { type: 'action', action: { type: 'point', targetId: 'a' } },
  { type: 'action', action: { type: 'done' } },
  { type: 'startGame', players },
  { type: 'startGame', players, ending: { type: 'rounds', count: 10 } },
  { type: 'savePlayers', players },
  { type: 'undo' },
  { type: 'endGame' },
  { type: 'closeOverview' },
  { type: 'newEvening' },
  { type: 'edit' },
  { type: 'cancelEdit' },
  { type: 'mute', muted: true },
  { type: 'camera', on: false },
];

it('reads messages of the server and to the server', () => {
  const messages: ServerMessage[] = [
    { type: 'welcome', stun: ['stun:example.com'], mainOnline: true },
    { type: 'leave', from: '1' },
    { type: 'data', from: '1', data: 'x' },
    { type: 'main', online: false },
  ];
  for (const message of messages) {
    expect(parseJson(ServerMessage, JSON.stringify(message))).toEqual(message);
  }
  expect(parseJson(ClientMessage, '{"data":"x","extra":1}')).toEqual({ data: 'x' });
  expect(parseJson(ClientMessage, '{"to":"1","data":"x"}')).toEqual({ to: '1', data: 'x' });
});

it('reads every request of a remote', () => {
  for (const request of requests) {
    const message = { type: 'request', id: 1, rev: 2, request };
    expect(parse(ToMain, message)).toEqual(message);
  }
});

it('refuses anything else', () => {
  for (const text of ['', 'null', '1', '{}', '{"data":1}', '{"to":1,"data":"x"}']) {
    expect(parseJson(ClientMessage, text)).toBeNull();
    expect(parseJson(ServerMessage, text)).toBeNull();
  }
  for (const value of [
    null,
    { type: 'other' },
    { type: 'dice', faces: [0, 7], correcting: false },
    { type: 'dice' },
    { type: 'action', action: { type: 'throw' } },
    { type: 'action', action: { type: 'point' } },
    { type: 'startGame', players: 'x' },
    { type: 'startGame', players, ending: { type: 'rounds', count: 0 } },
    { type: 'startGame', players, ending: { type: 'other', count: 5 } },
    { type: 'savePlayers', players: [{ id: 'a' }] },
    { type: 'savePlayers', players: [{ id: 'a', name: '  ' }] },
    { type: 'savePlayers', players: [{ id: 'a', name: 'x'.repeat(21) }] },
    { type: 'savePlayers', players: [players[0], players[0]] },
    {
      type: 'startGame',
      players: Array.from({ length: 21 }, (_, i) => ({ id: `${i}`, name: 'x' })),
    },
    { type: 'mute' },
  ]) {
    expect(parse(Request, value)).toBeNull();
    expect(parse(ToMain, { type: 'request', id: 1, rev: 1, request: value })).toBeNull();
    expect(parse(ToRemote, value)).toBeNull();
  }
});

it('knows a room and a role', () => {
  const room = '0123456789abcdef0123456789abcdef';
  expect(parse(SignalQuery, { room, role: 'main' })).toEqual({ room, role: 'main' });
  for (const query of [{}, { room, role: 'boss' }, { room: 'short', role: 'main' }]) {
    expect(parse(SignalQuery, query)).toBeNull();
  }
});
