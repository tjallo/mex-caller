import { expect, it } from 'vitest';
import type { Face } from '../scoring/score.ts';
import { tappedDice } from './dice.ts';
import { newGame, reduce, type Action, type GameState } from './engine.ts';
import { endingReached, hint, nameOf, news, roundTitle, throwCount, throwsText } from './news.ts';

const start = () =>
  newGame([
    { id: 'a', name: 'Anna' },
    { id: 'b', name: 'Bob' },
  ]);
const run = (state: GameState, ...steps: ([Face, Face] | Action)[]) =>
  steps.reduce(
    (before, step) =>
      reduce(before, Array.isArray(step) ? { type: 'throw', dice: tappedDice(step) } : step),
    state,
  );
const done = { type: 'done' } as const;

it('tells what happened', () => {
  expect(news(run(start(), [1, 1]))).toEqual([
    'Anna is now the Knight, and drinks at every double',
  ]);
  expect(news(run(start(), [1, 1], [5, 5]))).toEqual(['Double 5: Anna, the Knight, drinks 5 sips']);
  expect(news(run(start(), [1, 1], done, [1, 1]))).toEqual([
    'Anna, no longer the Knight, drinks 1 sip',
    'Bob is now the Knight, and drinks at every double',
  ]);
  expect(news(run(start(), [3, 1], { type: 'point', targetId: 'b' }))).toEqual([
    'Bob drinks 1 sip',
  ]);
  expect(news(run(start(), [2, 1]))).toEqual(['Everyone gets 1 throw this round', 'Anna has MEX']);
  expect(news(run(start(), [6, 5], [2, 1]))[0]).toBe('Everyone gets 2 throws this round');
  expect(news(run(start(), [2, 1], [6, 5]))).toEqual(['Bob has 65', 'Bob loses and drinks 2 sips']);
  const kept = tappedDice([6, 5]).map((die) => ({ ...die, keptBefore: true }));
  const illegal = run(start(), { type: 'throw', dice: [kept[0], kept[1]] as never });
  expect(news(illegal)).toEqual(['That die was not allowed to stay on the table']);
});

it('tells what to do next', () => {
  expect(hint(start())).toBe('Throw both dice');
  expect(hint(run(start(), [5, 2]))).toBe('You may keep the 2, or stop with 52');
  expect(hint(run(start(), [2, 2]))).toBe('You may keep one of the dice, or stop with 200');
  expect(hint(run(start(), [6, 5]))).toBe('Throw both dice, or stop with 65');
  expect(hint(run(start(), [3, 2]))).toBe('Quick, grab both dice!');
  expect(hint(run(start(), [3, 1]))).toBe('Anna, point with your elbow! At whom?');
  expect(hint(run(start(), [3, 1], { type: 'point', targetId: 'b' }))).toBe(
    'Throw both dice again',
  );
  expect(hint(run(start(), [6, 5], done, [6, 4], done))).toBe('Bob starts the next round');
  expect(throwCount(run(start(), [6, 5]))).toBe('throw 2 of 3');
  expect(throwsText(start())).toBe('Throw 1 of 3');
  expect(throwsText(run(start(), [6, 5]))).toBe('2 throws left');
  expect(throwsText(run(start(), [6, 5], [6, 4]))).toBe('1 throw left');
  expect(nameOf(start(), null)).toBe('');
});

it('tells how far the game is, and why it has finished', () => {
  const players = start().players;
  expect(roundTitle(start())).toBe('Round 1');
  const rounds = newGame(players, { type: 'rounds', count: 2 });
  expect(roundTitle(rounds)).toBe('Round 1 of 2');
  const last = run(rounds, [6, 5], done, [6, 4], done, [6, 5]);
  expect(roundTitle(last)).toBe('Round 2, the last one');
  expect(endingReached(last)).toBe('You played 2 rounds');
  const sips = newGame(players, { type: 'sips', count: 5 });
  expect(roundTitle(sips)).toBe('Round 1, until 5 sips');
  expect(endingReached(run(sips, [1, 1], [5, 5]))).toBe('Anna reached 5 sips');
  const many = newGame(
    ['a', 'b', 'c', 'd'].map((name) => ({ id: name, name })),
    { type: 'sips', count: 1 },
  );
  const all = run(many, [6, 5], done, [6, 5], done, [6, 5], done, [6, 5], done);
  expect(endingReached(all)).toBe('4 players reached 1 sip');
});
