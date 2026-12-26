import { expect, it } from 'vitest';
import type { Face } from '../scoring/score.ts';
import { tappedDice } from './dice.ts';
import { newGame, reduce, type Action, type GameState } from './engine.ts';
import { hint, nameOf, news, throwCount } from './news.ts';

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
  expect(news(run(start(), [1, 1]))).toEqual(['Anna is now the Knight']);
  expect(news(run(start(), [1, 1], [5, 5]))).toEqual(['Anna is the Knight and drinks 5 sips']);
  expect(news(run(start(), [1, 1], done, [1, 1]))).toEqual([
    'Anna is no longer the Knight and drinks 1 sip',
    'Bob is now the Knight',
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
  expect(hint(run(start(), [5, 2]))).toBe('You may keep the 2');
  expect(hint(run(start(), [2, 2]))).toBe('You may keep one of the dice');
  expect(hint(run(start(), [6, 5]))).toBe('Throw both dice again, or stop');
  expect(hint(run(start(), [3, 2]))).toBe('Quick, grab both dice!');
  expect(hint(run(start(), [3, 1]))).toBe('Anna, point with your elbow! At whom?');
  expect(hint(run(start(), [3, 1], { type: 'point', targetId: 'b' }))).toBe(
    'Throw both dice again',
  );
  expect(hint(run(start(), [6, 5], done, [6, 4], done))).toBe('Bob starts the next round');
  expect(throwCount(run(start(), [6, 5]))).toBe('throw 2 of 3');
  expect(nameOf(start(), null)).toBe('');
});
