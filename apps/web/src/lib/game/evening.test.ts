import { expect, it } from 'vitest';
import { goingOn, withGame } from './evening.ts';
import type { Tally } from './tally.ts';

const HOUR = 60 * 60 * 1000;
const tally = (sips: Record<string, number>): Tally => ({
  players: Object.entries(sips).map(([name, count], index) => ({
    id: `${name}-${index}-${count}`,
    name,
    sips: count,
    mexes: 0,
    knightTurns: 0,
  })),
  worst: null,
});

it('adds up the sips of players with the same name', () => {
  const first = withGame(null, tally({ Anna: 3, Bob: 1 }), 5);
  expect(first).toEqual({
    games: 1,
    endedAt: 5,
    players: [
      { name: 'Anna', sips: 3 },
      { name: 'Bob', sips: 1 },
    ],
  });
  const second = withGame(first, tally({ 'anna ': 2, Cas: 4 }), 9);
  expect(second).toEqual({
    games: 2,
    endedAt: 9,
    players: [
      { name: 'Anna', sips: 5 },
      { name: 'Bob', sips: 1 },
      { name: 'Cas', sips: 4 },
    ],
  });
  expect(first.players[0]?.sips).toBe(3);
});

it('goes on until there is a pause of twelve hours', () => {
  const evening = withGame(null, tally({ Anna: 3 }), 100 * HOUR);
  expect(goingOn(evening, 111 * HOUR)).toBe(evening);
  expect(goingOn(evening, 112 * HOUR)).toBeNull();
  // The clock of the phone was wrong.
  expect(goingOn(evening, 10 * HOUR)).toBeNull();
  expect(goingOn(null, 0)).toBeNull();
});
