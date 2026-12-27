/** Counts what everybody did, for the overview. Part of the game state, so undo and corrections count. */
import type { GameState, Player, PlayerId } from './engine.ts';

export interface PlayerTotal {
  id: PlayerId;
  name: string;
  sips: number;
  mexes: number;
  /** Turns, of anybody, that ended while this player was the Knight. */
  knightTurns: number;
}

export interface Tally {
  /** Everybody who played, also those who left. */
  players: readonly PlayerTotal[];
  /** The round that cost its losers the most. */
  worst: { round: number; sips: number; names: readonly string[] } | null;
}

export function withPlayers(tally: Tally, players: readonly Player[]): Tally {
  const added = players
    .filter(({ id }) => !tally.players.some((total) => total.id === id))
    .map(({ id, name }) => ({ id, name, sips: 0, mexes: 0, knightTurns: 0 }));
  return added.length ? { ...tally, players: [...tally.players, ...added] } : tally;
}

export const newTally = (players: readonly Player[]): Tally =>
  withPlayers({ players: [], worst: null }, players);

/** Adds the events of one step. */
export function count(tally: Tally, { events, knightId, round }: GameState): Tally {
  const totals = tally.players.map((total) => ({ ...total }));
  const change = (id: PlayerId | null, key: 'sips' | 'mexes' | 'knightTurns', by = 1) => {
    const total = totals.find((each) => each.id === id);
    if (total) total[key] += by;
  };
  for (const event of events) {
    if (event.type === 'drink') change(event.playerId, 'sips', event.sips);
    if (event.type === 'turnOver') {
      change(knightId, 'knightTurns');
      if (event.score.kind === 'mex') change(event.playerId, 'mexes');
    }
  }
  const lost = events.filter((event) => event.type === 'drink' && event.reason === 'round');
  const sips = lost[0]?.type === 'drink' ? lost[0].sips : 0;
  const names = totals
    .filter(({ id }) => lost.some((event) => event.type === 'drink' && event.playerId === id))
    .map(({ name }) => name);
  const worst = sips > (tally.worst?.sips ?? 0) ? { round, sips, names } : tally.worst;
  return { players: totals, worst };
}
