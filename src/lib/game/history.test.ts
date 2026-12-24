import { describe, expect, it } from 'vitest';
import type { Face } from '../scoring/score.ts';
import { currentPlayer, newGame, type Dice } from './engine.ts';
import { correct, lastDice, play, startOf, undo, type Game } from './history.ts';

const dice = (a: Face, b: Face, keptB = false): Dice => [
  { id: 0, face: a, keptBefore: false },
  { id: 1, face: b, keptBefore: keptB },
];
const start = () =>
  startOf(
    newGame([
      { id: 'a', name: 'Anna' },
      { id: 'b', name: 'Bob' },
    ]),
  );
const thrown = (game: Game, a: Face, b: Face, keptB = false) =>
  play(game, { type: 'throw', dice: dice(a, b, keptB) });

describe('undo', () => {
  it('goes back one step at a time, to the start', () => {
    const first = thrown(start(), 6, 5);
    const done = play(first, { type: 'done' });
    expect(currentPlayer(done.state).id).toBe('b');
    expect(undo(done)).toEqual(first);
    expect(undo(undo(done))).toEqual(start());
    expect(undo(start())).toEqual(start());
  });

  it('does not count an action that was not possible', () => {
    const game = start();
    expect(play(game, { type: 'done' })).toBe(game);
  });
});

describe('correct', () => {
  it('replaces the last throw and forgets what came after', () => {
    const wrong = play(thrown(start(), 5, 2), { type: 'done' });
    const right = correct(wrong, [5, 1]);
    expect(right.state.turn).toMatchObject({ throws: 1, score: { key: '51' } });
    expect(currentPlayer(right.state).id).toBe('a');
    expect(right.steps).toHaveLength(1);
  });

  it('keeps a face with the die that showed it, in whatever order it is tapped', () => {
    const game = thrown(thrown(start(), 5, 2), 6, 2, true);
    for (const faces of [
      [4, 2],
      [2, 4],
    ] as const) {
      expect(lastDice(correct(game, faces))).toEqual(dice(4, 2, true));
    }
    expect(lastDice(correct(game, [1, 6]))).toEqual(dice(6, 1, true));
    expect(lastDice(correct(game, [3, 4]))).toEqual(dice(3, 4, true));
  });

  it('does nothing before the first throw', () => {
    const game = start();
    expect(correct(game, [5, 1])).toBe(game);
    expect(lastDice(game)).toBeNull();
  });
});

it('a scripted game of three rounds with a mex, a Knight change, a tie and an undo', () => {
  let game = startOf(
    newGame([
      { id: 'a', name: 'Anna' },
      { id: 'b', name: 'Bob' },
      { id: 'c', name: 'Cas' },
    ]),
  );
  const throws = (...all: [Face, Face][]) => all.forEach(([a, b]) => (game = thrown(game, a, b)));
  const tap = (type: 'done' | 'stuck' | 'nextRound') => (game = play(game, { type }));
  const events = () => game.state.events;

  // Round 1: Anna becomes Knight and then throws mex on throw 2, so the others get two throws.
  throws([1, 1], [2, 1]);
  expect(game.state).toMatchObject({ knightId: 'a', limit: 2, mexes: 1 });
  throws([1, 1]); // Bob takes over
  expect(events()).toContainEqual({ type: 'drink', playerId: 'a', sips: 1, reason: 'goodbye' });
  throws([6, 4]);
  throws([6, 6]);
  expect(events()).toContainEqual({ type: 'drink', playerId: 'b', sips: 6, reason: 'knight' });
  tap('done');
  expect(events()).toContainEqual({ type: 'drink', playerId: 'b', sips: 2, reason: 'round' });

  // Round 2 starts with Bob. Cas taps "done" by mistake, and undoes it.
  tap('nextRound');
  expect(currentPlayer(game.state).id).toBe('b');
  throws([6, 5]);
  tap('done');
  throws([4, 1]);
  tap('done');
  game = undo(game);
  expect(currentPlayer(game.state).id).toBe('c');
  throws([5, 4]);
  tap('done');
  throws([5, 4]);
  tap('done');
  // Cas and Anna tie. Cas threw first, so Cas starts.
  expect(events().filter((event) => event.type === 'drink')).toHaveLength(2);

  // Round 3: Cas gets stuck.
  tap('nextRound');
  expect(currentPlayer(game.state).id).toBe('c');
  throws([3, 2]);
  tap('stuck');
  throws([6, 5]);
  tap('done');
  throws([6, 4]);
  tap('done');
  expect(game.state).toMatchObject({ round: 3, phase: 'roundOver', knightId: 'b' });
  expect(events().at(-1)).toEqual({ type: 'drink', playerId: 'c', sips: 1, reason: 'round' });
});
