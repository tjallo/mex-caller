import type { Command } from '@mex-caller/protocol';
import { describe, expect, it } from 'vitest';
import { losers } from '../game/engine.ts';
import type { ThrowEvent } from '../throws/throwDetector.ts';
import { MAIN, read, release, tableOf, tap, viewOf, type Table } from './table.ts';

const players = ['Anna', 'Bob', 'Cas'].map((name) => ({ id: name[0] as string, name }));
const settled = (a: number, b: number): ThrowEvent =>
  ({ type: 'settled', faces: [a, b], kept: [false, false], stillSinceMs: 0, timeMs: 0 }) as never;
const run = (table: Table, ...commands: Command[]) =>
  commands.reduce((before, command) => tap(before, command, MAIN).table, table);
const dice = (a: number, b: number, correcting = false): Command =>
  ({ type: 'dice', faces: [a, b], correcting }) as Command;
const done: Command = { type: 'action', action: { type: 'done' } };

const started = run(tableOf(null), { type: 'startGame', players });
/** Bob loses with 41. */
const roundOver = run(started, dice(6, 5), done, dice(4, 1), done, dice(5, 4), done);

describe('only calling scores', () => {
  it('calls tapped and thrown dice', () => {
    const first = tap(tableOf(null), dice(2, 1), MAIN);
    expect(first.call).toBe('21');
    expect(first.table.board.faces).toEqual([2, 1]);
    const second = read(first.table, settled(5, 4), 2);
    expect(second.call).toBe('54');
    expect(second.table.rev).toBe(first.table.rev + 1);
  });

  it('ignores what needs a game', () => {
    const table = tableOf(null);
    for (const command of [done, { type: 'undo' }, { type: 'endGame' }, { type: 'edit' }]) {
      expect(tap(table, command as Command, MAIN)).toEqual({ table, call: null });
    }
    for (const type of ['cancelEdit', 'savePlayers'] as const) {
      expect(tap(table, { type, players } as Command, MAIN).table).toBe(table);
    }
  });

  it('shows notices without a new revision', () => {
    const table = tableOf(null);
    const unsure = read(table, { type: 'unsure' } as ThrowEvent, 2);
    expect(unsure).toEqual({
      table: { ...table, board: { faces: null, notice: 'unsure' } },
      call: null,
    });
    expect(read(table, null, 0).table).toBe(table);
  });
});

describe('a game', () => {
  it('starts with at least two players, and not during another game', () => {
    const table = tableOf(null);
    expect(run(table, { type: 'startGame', players: players.slice(0, 1) })).toBe(table);
    expect(run(started, { type: 'startGame', players })).toBe(started);
    expect(started.game?.state.players).toEqual(players);
  });

  it('counts throws of the camera, corrects them and undoes them', () => {
    const thrown = read(started, settled(5, 5), 2);
    expect(thrown.call).toBe('500');
    const corrected = tap(thrown.table, dice(5, 4, true), MAIN);
    expect(corrected.call).toBe('54');
    expect(corrected.table.game?.steps).toHaveLength(1);
    const undone = run(corrected.table, { type: 'undo' });
    expect(undone.board.faces).toBeNull();
    expect(undone.game?.steps).toHaveLength(0);
    expect(run(undone, { type: 'undo' })).toBe(undone);
  });

  it('does not count the dice again that still lie there after a reload', () => {
    const { game } = read(started, settled(6, 4), 2).table;
    const resumed = tableOf(game);
    const same = read(resumed, settled(4, 6), 2);
    expect(same.call).toBeNull();
    expect(same.table.game).toBe(game);
    expect(read(same.table, settled(4, 6), 2).call).toBe('64');
    expect(read(resumed, settled(5, 4), 2).call).toBe('54');
  });

  it('ignores an action that is not possible, and ends', () => {
    expect(run(started, done)).toBe(started);
    expect(run(started, { type: 'endGame' }).game).toBeNull();
  });

  it('shows an overview of a game that ended, until it is closed or a rematch starts', () => {
    const ended = run(roundOver, { type: 'endGame' });
    const { overview } = viewOf(ended, 'remote');
    expect(overview?.rounds).toBe(1);
    expect(overview?.players[0]?.name).toBe('Bob');
    expect(tap(ended, dice(6, 5), MAIN)).toMatchObject({ call: '65', table: { overview } });
    const closed = run(ended, { type: 'closeOverview' });
    expect(closed.overview).toBeNull();
    expect(run(closed, { type: 'closeOverview' })).toBe(closed);
    const rematch = run(ended, { type: 'startGame', players: [...(overview?.players ?? [])] });
    expect(rematch.overview).toBeNull();
    expect(rematch.game?.state).toMatchObject({ round: 1, starterId: overview?.players[0]?.id });
    // Nothing happened yet, so there is nothing to show.
    expect(run(started, { type: 'endGame' }).overview).toBeNull();
  });
});

describe('changing the players', () => {
  const [anna, bob, cas] = players as [
    (typeof players)[0],
    (typeof players)[0],
    (typeof players)[0],
  ];
  const dirk = { id: 'D', name: 'Dirk' };
  const save = (list: typeof players): Command => ({ type: 'savePlayers', players: list });

  it('is only possible between rounds', () => {
    expect(run(started, { type: 'edit' })).toBe(started);
    expect(run(roundOver, { type: 'edit' }).editor).toBe(MAIN);
  });

  it('blocks everything else on every phone', () => {
    const { table } = tap(roundOver, { type: 'edit' }, 'remote');
    const nextRound: Command = { type: 'action', action: { type: 'nextRound' } };
    for (const command of [dice(6, 6), nextRound, { type: 'undo' }, { type: 'endGame' }]) {
      expect(tap(table, command as Command, 'remote').table).toBe(table);
      expect(tap(table, command as Command, MAIN).table).toBe(table);
    }
    expect(tap(table, save([anna, bob]), MAIN).table).toBe(table);
    expect(read(table, settled(6, 6), 2)).toEqual({ table, call: null });
    expect(viewOf(table, 'remote').editor).toBe('you');
    expect(viewOf(table, MAIN).editor).toBe('other');
  });

  it('is freed by any phone, and when the phone is gone', () => {
    const { table } = tap(roundOver, { type: 'edit' }, 'remote');
    expect(tap(table, { type: 'cancelEdit' }, MAIN).table.editor).toBeNull();
    expect(release(table, 'other')).toBe(table);
    expect(release(table, 'remote').editor).toBeNull();
  });

  const change = (list: typeof players) => run(roundOver, { type: 'edit' }, save(list));
  const nextStarter = (table: Table) =>
    run(table, { type: 'action', action: { type: 'nextRound' } }).game?.state.starterId;

  it('adds a player at any seat, and the loser still starts', () => {
    const table = change([anna, dirk, bob, cas]);
    expect(table.editor).toBeNull();
    expect(table.game?.state.players.map((player) => player.name)).toEqual([
      'Anna',
      'Dirk',
      'Bob',
      'Cas',
    ]);
    expect(nextStarter(table)).toBe('B');
    expect(run(table, { type: 'undo' }).game?.state.players).toEqual(players);
  });

  it('lets the next player start when the loser leaves', () => {
    const table = change([anna, cas, dirk]);
    expect(table.game && losers(table.game.state)).toEqual(['B']);
    expect(nextStarter(table)).toBe('C');
    // A throw starts the next round, with the right player.
    expect(read(table, settled(6, 5), 2).table.game?.state.starterId).toBe('C');
    expect(
      table.game?.state.events.every((event) => !('playerId' in event && event.playerId === 'B')),
    ).toBe(true);
    // The round after that follows the loser again.
    const next = run(table, dice(6, 5), done, dice(6, 4), done, dice(4, 1), done);
    expect(nextStarter(next)).toBe('A');
  });

  it('starts with the first player when everybody is new', () => {
    const eve = { id: 'E', name: 'Eve' };
    expect(nextStarter(change([dirk, eve]))).toBe('D');
  });

  it('has no Knight after the Knight left', () => {
    const table = run(started, dice(1, 1), done, dice(6, 5), done, dice(6, 4), done);
    expect(table.game?.state.knightId).toBe('A');
    const kept = run(table, { type: 'edit' }, save([anna, bob]));
    expect(kept.game?.state.knightId).toBe('A');
    const left = run(table, { type: 'edit' }, save([bob, cas]));
    expect(left.game?.state.knightId).toBeNull();
  });

  it('refuses fewer than two players and the same player twice', () => {
    expect(change([anna]).editor).toBe(MAIN);
    expect(change([anna, anna]).editor).toBe(MAIN);
  });
});

describe('a game with an ending', () => {
  const ending = { type: 'rounds', count: 1 } as const;
  const start = run(tableOf(null), { type: 'startGame', players, ending });
  const over = run(start, dice(6, 5), done, dice(4, 1), done, dice(5, 4), done);

  it('ignores new dice after the end, and does not call them', () => {
    expect(tap(over, dice(6, 6), MAIN)).toEqual({ table: over, call: null });
    expect(read(over, settled(6, 6), 2)).toEqual({ table: over, call: null });
    expect(run(over, { type: 'action', action: { type: 'nextRound' } })).toBe(over);
  });

  it('can still be undone and corrected', () => {
    expect(run(over, { type: 'undo' }).game?.state.phase).toBe('throwing');
    const corrected = tap(over, dice(3, 2, true), MAIN);
    expect(corrected.call).toBe('32');
    expect(corrected.table.game?.state.turn.score?.key).toBe('32');
  });

  it('keeps the ending for a rematch', () => {
    const { overview } = run(over, { type: 'endGame' });
    expect(overview?.ending).toEqual(ending);
  });
});

describe('an evening', () => {
  const HOUR = 60 * 60 * 1000;
  const at = (table: Table, now: number, command: Command) => tap(table, command, MAIN, now).table;
  const start: Command = { type: 'startGame', players };
  /** Bob drinks 1 sip. */
  const played = (table: Table) => run(table, dice(6, 5), done, dice(4, 1), done, dice(5, 4), done);
  const one = at(played(at(tableOf(null), 0, start)), HOUR, { type: 'endGame' });

  it('adds up the games, also after closing the overview and a reload', () => {
    expect(one.overview?.evening).toBeUndefined();
    const reloaded = tableOf(null, run(one, { type: 'closeOverview' }).evening);
    const second = played(at(reloaded, 5 * HOUR, start));
    expect(viewOf(second, MAIN).evening?.games).toBe(1);
    const two = at(second, 6 * HOUR, { type: 'endGame' });
    expect(two.overview?.evening).toMatchObject({ games: 2, players: [{}, { sips: 2 }, {}] });
    expect(two.evening).toMatchObject({ games: 2, endedAt: 6 * HOUR });
  });

  it('starts again after a long pause, or when somebody asks for it', () => {
    expect(at(one, 14 * HOUR, start).evening).toBeNull();
    const two = at(played(at(one, 2 * HOUR, start)), 3 * HOUR, { type: 'endGame' });
    const fresh = run(two, { type: 'newEvening' });
    expect(fresh.evening).toBeNull();
    expect(fresh.overview?.rounds).toBe(1);
    expect(fresh.overview?.evening).toBeUndefined();
    expect(run(fresh, { type: 'newEvening' })).toBe(fresh);
    expect(run(run(one, { type: 'closeOverview' }), { type: 'newEvening' }).overview).toBeNull();
  });

  it('does not count a game in which nothing happened, and stays during a game', () => {
    const second = at(one, 2 * HOUR, start);
    expect(run(second, { type: 'newEvening' })).toBe(second);
    expect(at(second, 3 * HOUR, { type: 'endGame' }).evening).toBe(one.evening);
  });
});
