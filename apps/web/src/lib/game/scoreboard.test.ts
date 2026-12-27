import { describe, expect, it } from 'vitest';
import type { Face } from '../scoring/score.ts';
import { tappedDice } from './dice.ts';
import { newGame, reduce, type Action, type GameState } from './engine.ts';
import { keepsScore, playOrder } from './scoreboard.ts';

const start = newGame(['Anna', 'Bob', 'Cas'].map((name) => ({ id: name, name })));
const run = (state: GameState, ...steps: ([Face, Face] | Action)[]) =>
  steps.reduce(
    (before, step) =>
      reduce(before, Array.isArray(step) ? { type: 'throw', dice: tappedDice(step) } : step),
    state,
  );
const done = { type: 'done' } as const;
const names = (state: GameState) => playOrder(state).map((player) => player.name);

describe('the order of the players', () => {
  it('begins with who starts the round', () => {
    expect(names(start)).toEqual(['Anna', 'Bob', 'Cas']);
    const over = run(start, [6, 5], done, [4, 1], done, [6, 4], done);
    expect(names(over)).toEqual(['Anna', 'Bob', 'Cas']);
    expect(names(run(over, { type: 'nextRound' }))).toEqual(['Bob', 'Cas', 'Anna']);
  });

  it('works when the starter has left', () => {
    const over = run(start, [6, 5], done, [4, 1], done, [6, 4], done);
    const players = over.players.slice(1);
    expect(names(run(over, { type: 'players', players }))).toEqual(['Bob', 'Cas']);
  });
});

describe('the last score', () => {
  const after = (before: GameState, step: [Face, Face] | Action, was = true) =>
    keepsScore(before, run(before, step), was);

  it('stays large when a throw ended the turn', () => {
    expect(after(run(start, [6, 5], [6, 4]), [6, 1])).toBe(true);
    expect(after(start, [2, 1])).toBe(true);
  });

  it("makes room for the next name after I'm done and Stuck", () => {
    expect(after(run(start, [6, 5]), done)).toBe(false);
    expect(after(run(start, [3, 2]), { type: 'stuck' })).toBe(false);
  });

  it('makes room when a new round starts, and after undo', () => {
    const over = run(start, [2, 1], [4, 1], [6, 4]);
    expect(after(over, { type: 'nextRound' })).toBe(false);
    expect(keepsScore(run(start, [2, 1]), start, true)).toBe(false);
  });

  it('does not change with a throw, or when nothing changed', () => {
    expect(after(start, [6, 5])).toBe(true);
    const next = run(start, [6, 5], done);
    expect(keepsScore(next, next, false)).toBe(false);
    expect(keepsScore(next, next, true)).toBe(true);
    expect(keepsScore(null, next, false)).toBe(true);
  });
});
