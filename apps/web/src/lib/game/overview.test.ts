import { describe, expect, it } from 'vitest';
import type { Face } from '../scoring/score.ts';
import { tappedDice } from './dice.ts';
import { newGame, type Action, type GameState } from './engine.ts';
import { correct, play, startOf, undo, type Game } from './history.ts';
import { factsOf, overviewOf, ranking, roundsOf, rowsOf, type Overview } from './overview.ts';

const [anna, bob, cas] = ['Anna', 'Bob', 'Cas'].map((name) => ({ id: name, name })) as [
  { id: string; name: string },
  { id: string; name: string },
  { id: string; name: string },
];
const dice = (a: Face, b: Face): Action => ({ type: 'throw', dice: tappedDice([a, b]) });
const done: Action = { type: 'done' };
const run = (game: Game, ...actions: Action[]) => actions.reduce(play, game);
const start = () => startOf(newGame([anna, bob, cas]));
const overview = (game: Game) => overviewOf(game.state) as Overview;
const sipsOf = (game: Game) =>
  Object.fromEntries(game.state.tally?.players.map(({ name, sips }) => [name, sips]) ?? []);

/** Anna throws mex and becomes nothing else, Bob and Cas tie for lowest and drink 2. */
const firstRound = run(start(), dice(2, 1), dice(4, 1), dice(4, 1));

describe('the tally', () => {
  it('counts sips of a round, the Knight and a point', () => {
    expect(sipsOf(firstRound)).toEqual({ Anna: 0, Bob: 2, Cas: 2 });
    // Bob starts: Knight, then a double, then points at Cas.
    const second = run(firstRound, dice(1, 1), dice(5, 5), dice(3, 1), {
      type: 'point',
      targetId: 'Cas',
    });
    expect(sipsOf(second)).toEqual({ Anna: 0, Bob: 7, Cas: 3 });
  });

  it('follows undo and corrections', () => {
    const knight = run(firstRound, dice(1, 1), dice(5, 5));
    expect(sipsOf(undo(knight))).toEqual({ Anna: 0, Bob: 2, Cas: 2 });
    expect(sipsOf(correct(knight, [5, 4]))).toEqual({ Anna: 0, Bob: 2, Cas: 2 });
    expect(sipsOf(undo(run(firstRound, { type: 'nextRound' })))).toEqual(sipsOf(firstRound));
  });

  it('keeps who left, adds who joined, and counts nothing twice', () => {
    const dirk = { id: 'Dirk', name: 'Dirk' };
    const changed = run(firstRound, { type: 'players', players: [anna, cas, dirk] });
    expect(sipsOf(changed)).toEqual({ Anna: 0, Bob: 2, Cas: 2, Dirk: 0 });
    expect(overview(changed).players).toEqual([cas, dirk, anna]);
  });
});

describe('the overview', () => {
  it('ranks by sips, and tells who stood out', () => {
    const game = run(firstRound, dice(1, 1), done, dice(6, 5), done, dice(5, 4), done);
    // Bob has 100, Cas 65 and Anna 54.
    expect(ranking(overview(game)).map(({ name, sips }) => [name, sips])).toEqual([
      ['Bob', 2],
      ['Cas', 2],
      ['Anna', 1],
    ]);
    expect(roundsOf(overview(game))).toBe('2 rounds');
    expect(factsOf(overview(game))).toEqual([
      { label: 'Most mexes', value: 'Anna, 1' },
      { label: 'Longest Knight', value: 'Bob, 3 turns' },
      { label: 'Worst round', value: 'Bob and Cas, 2 sips in round 1' },
    ]);
  });

  it('lets the last loser start a rematch, also when the round was not finished', () => {
    expect(overview(firstRound).players).toEqual([bob, cas, anna]);
    const unfinished = run(firstRound, dice(6, 5), done, dice(6, 5));
    expect(overview(unfinished)).toMatchObject({ rounds: 1, players: [bob, cas, anna] });
    expect(roundsOf(overview(unfinished))).toBe('1 round');
  });

  it('shows the evening next to this game, also for who does not play now', () => {
    expect(rowsOf(overview(firstRound))[0]).toEqual({
      id: 'Bob',
      name: 'Bob',
      sips: 2,
      evening: null,
    });
    const players = [
      { name: 'Anna', sips: 9 },
      { name: 'Eva', sips: 1 },
      { name: 'Dirk', sips: 4 },
    ];
    const both = overviewOf(firstRound.state, { games: 2, endedAt: 1, players }) as Overview;
    expect(rowsOf(both).map(({ name, sips, evening }) => [name, sips, evening])).toEqual([
      ['Bob', 2, 2],
      ['Cas', 2, 2],
      ['Anna', 0, 9],
      ['Dirk', null, 4],
      ['Eva', null, 1],
    ]);
    expect(factsOf(both).at(-1)).toEqual({
      label: 'Most this evening',
      value: 'Anna, 9 sips in 3 games',
    });
  });

  it('leaves out what did not happen', () => {
    const knight = run(start(), dice(1, 1), dice(6, 6));
    expect(overview(knight).rounds).toBe(0);
    expect(factsOf(overview(knight))).toEqual([]);
    expect(overviewOf(start().state)).toBeNull();
  });

  it('does not name everybody', () => {
    const many = ['a', 'b', 'c', 'd'].map((name) => ({ id: name, name }));
    const game = run(startOf(newGame(many)), ...many.flatMap(() => [dice(6, 5), done]));
    expect(factsOf(overview(game))).toEqual([
      { label: 'Worst round', value: '4 players, 1 sip in round 1' },
    ]);
  });

  it('has none for a game of an older version', () => {
    const { tally, ...old } = firstRound.state;
    expect(tally).toBeDefined();
    const next = run(startOf(old as GameState), dice(6, 5), done);
    expect(next.state.tally).toBeUndefined();
    expect(overviewOf(next.state)).toBeNull();
  });
});
