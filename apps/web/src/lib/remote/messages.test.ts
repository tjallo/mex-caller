import { expect, it } from 'vitest';
import { parseRequest, parseToMain, parseToRemote, type Request } from './messages.ts';

const players = [
  { id: 'a', name: 'Anna' },
  { id: 'b', name: 'Bob' },
];

it('reads every request', () => {
  const requests: Request[] = [
    { type: 'dice', faces: [2, 1], correcting: true },
    { type: 'action', action: { type: 'point', targetId: 'a' } },
    { type: 'action', action: { type: 'done' } },
    { type: 'startGame', players },
    { type: 'savePlayers', players },
    { type: 'undo' },
    { type: 'endGame' },
    { type: 'edit' },
    { type: 'cancelEdit' },
    { type: 'mute', muted: true },
    { type: 'camera', on: false },
  ];
  for (const request of requests) {
    expect(parseRequest(request)).toEqual(request);
    const message = { type: 'request', id: 1, rev: 2, request };
    expect(parseToMain(message)).toEqual(message);
  }
});

it('refuses anything else', () => {
  for (const value of [
    null,
    { type: 'other' },
    { type: 'dice', faces: [0, 7] },
    { type: 'dice' },
    { type: 'action', action: { type: 'throw' } },
    { type: 'action', action: { type: 'point' } },
    { type: 'action' },
    { type: 'startGame', players: 'x' },
    { type: 'savePlayers', players: [{ id: 'a' }] },
    { type: 'savePlayers', players: [{ id: 'a', name: '  ' }] },
    { type: 'savePlayers', players: [players[0], players[0]] },
    {
      type: 'startGame',
      players: Array.from({ length: 21 }, (_, i) => ({ id: `${i}`, name: 'x' })),
    },
    { type: 'mute' },
    { type: 'camera' },
  ]) {
    expect(parseRequest(value)).toBeNull();
    expect(parseToMain({ type: 'request', id: 1, rev: 1, request: value })).toBeNull();
  }
  for (const value of [null, {}, { type: 'rtc' }]) {
    expect(parseToMain(value)).toBeNull();
    expect(parseToRemote(value)).toBeNull();
  }
});

it('shortens long names', () => {
  const request = parseRequest({
    type: 'startGame',
    players: [{ id: 'a', name: ` ${'x'.repeat(30)}` }],
  });
  expect(request).toEqual({ type: 'startGame', players: [{ id: 'a', name: 'x'.repeat(20) }] });
});
