import { expect, it } from 'vitest';
import { tappedDice } from './dice.ts';
import { newGame } from './engine.ts';
import { play, startOf } from './history.ts';
import { loadEvening, loadGame, loadNames, saveEvening, saveGame, savePlayers } from './storage.ts';

const memory = (start: Record<string, string> = {}) => {
  const data = new Map(Object.entries(start));
  return () => ({
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  });
};
const blocked = () => {
  throw new Error('blocked');
};
const players = ['Anna', 'Bob'].map((name) => ({ id: name, name }));

it('restores a game with its last fifty steps', () => {
  const store = memory();
  let game = startOf(newGame(players));
  for (let i = 0; i < 60; i += 1) game = play(game, { type: 'throw', dice: tappedDice([6, 5]) });
  saveGame(game, store);
  expect(loadGame(store)).toEqual({ state: game.state, steps: game.steps.slice(-50) });
  saveGame(null, store);
  expect(loadGame(store)).toBeNull();
});

it('remembers the names', () => {
  const store = memory();
  expect(loadNames(store)).toEqual([]);
  savePlayers(players, store);
  expect(loadNames(store)).toEqual(['Anna', 'Bob']);
});

it('remembers the evening', () => {
  const store = memory();
  const evening = { games: 2, endedAt: 5, players: [{ name: 'Anna', sips: 3 }] };
  expect(loadEvening(store)).toBeNull();
  saveEvening(evening, store);
  expect(loadEvening(store)).toEqual(evening);
  saveEvening(null, store);
  expect(loadEvening(store)).toBeNull();
  for (const broken of [
    '{',
    '{}',
    '{"games":1,"endedAt":1}',
    '{"games":1,"endedAt":1,"players":[{}]}',
  ]) {
    expect(loadEvening(memory({ 'mex-caller.evening.1': broken }))).toBeNull();
  }
  expect(loadEvening(blocked)).toBeNull();
  expect(() => saveEvening(evening, blocked)).not.toThrow();
});

it('ignores broken or blocked storage', () => {
  const broken = memory({ 'mex-caller.game.1': '{"steps":[]}', 'mex-caller.players': '{}' });
  expect(loadGame(broken)).toBeNull();
  expect(loadGame(memory({ 'mex-caller.game.1': '{"steps":1}' }))).toBeNull();
  expect(loadNames(broken)).toEqual([]);
  expect(loadGame(blocked)).toBeNull();
  expect(loadNames(blocked)).toEqual([]);
  expect(() => saveGame(null, blocked)).not.toThrow();
  expect(() => savePlayers(players, blocked)).not.toThrow();
});
