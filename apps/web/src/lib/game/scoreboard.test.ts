import { describe, expect, it } from 'vitest';
import type { Face } from '../scoring/score.ts';
import { tappedDice } from './dice.ts';
import { newGame, reduce, type Action, type GameState } from './engine.ts';
import { keepsScore, lowestSoFar, playOrder, summaryOf } from './scoreboard.ts';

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

describe('the lowest score so far', () => {
  it('is of everybody who would lose now', () => {
    expect(lowestSoFar(start)).toEqual([]);
    expect(lowestSoFar(run(start, [2, 1]))).toEqual([]);
    expect(lowestSoFar(run(start, [6, 5], done))).toEqual(['Anna']);
    expect(lowestSoFar(run(start, [6, 5], done, [4, 1], done))).toEqual(['Bob']);
    expect(lowestSoFar(run(start, [4, 1], done, [4, 1], done))).toEqual(['Anna', 'Bob']);
  });
});

describe('the summary of a round', () => {
  const rowsOf = (state: GameState) =>
    summaryOf(state).rows.map(({ name, score, hasLost, drank, total }) => [
      name,
      score?.key,
      hasLost,
      drank,
      total,
    ]);
  /** Anna is the Knight and drinks 5 for Bob. Cas loses. */
  const first = run(start, [1, 1], done, [5, 5], done, [4, 1], done);

  it('tells who lost and why, and what everybody drank', () => {
    expect(summaryOf(first)).toMatchObject({
      names: 'Cas',
      verdict: 'loses and drinks 1 sip',
      reasons: [
        '41 was the lowest score.',
        'Nobody threw mex, so it costs 1 sip.',
        'The other sips are from the Knight or a 3-1.',
      ],
    });
    expect(rowsOf(first)).toEqual([
      ['Anna', '100', false, 5, 5],
      ['Bob', '500', false, 0, 0],
      ['Cas', '41', true, 1, 1],
    ]);
  });

  it('counts each round from zero, also when a throw starts it', () => {
    // Cas throws a double as the first throw of round 2.
    const second = run(first, [6, 6], done, [6, 5], done, [6, 4], done);
    expect(rowsOf(second)).toEqual([
      ['Cas', '600', false, 0, 1],
      ['Anna', '65', false, 6, 11],
      ['Bob', '64', true, 1, 1],
    ]);
  });

  it('explains the doubling, and names everybody who lost', () => {
    const one = run(start, [2, 1], [4, 1], [4, 1]);
    expect(summaryOf(one)).toMatchObject({
      names: 'Bob and Cas',
      verdict: 'lose and drink 2 sips each',
      reasons: ['41 was the lowest score.', '1 mex, so the sip doubled.'],
    });
    const two = summaryOf(run(start, [2, 1], [2, 1], [4, 1]));
    expect(two.reasons[1]).toBe('2 mexes, so the sip doubled twice.');
    const three = summaryOf(run(start, [2, 1], [2, 1], [2, 1]));
    expect(three.reasons).toEqual([
      'MEX was the lowest score.',
      '3 mexes, so the sip doubled 3 times.',
    ]);
  });

  it('still names a loser who has left, and does not name everybody', () => {
    const left = run(first, { type: 'players', players: first.players.slice(0, 2) });
    expect(summaryOf(left).names).toBe('Cas');
    const many = newGame(['a', 'b', 'c', 'd'].map((name) => ({ id: name, name })));
    const all = run(many, [6, 5], done, [6, 5], done, [6, 5], done, [6, 5], done);
    expect(summaryOf(all).names).toBe('4 players');
  });

  it('works for a game of an older version, without totals', () => {
    const { tally, ...old } = first;
    expect(tally).toBeDefined();
    expect(rowsOf(old)[0]).toEqual(['Anna', '100', false, null, null]);
    const left = { ...old, players: old.players.slice(0, 2) };
    expect(summaryOf(left).names).toBe('');
  });
});
