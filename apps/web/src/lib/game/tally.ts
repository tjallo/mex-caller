/** Counts what everybody did, for the overview. Part of the game state, so undo and corrections count. */
import type { GameState, Player, PlayerId } from './engine.ts';

export interface PlayerTotal {
  id: PlayerId;
  name: string;
  sips: number;
  /** The part of `sips` from this round. A game that an older version saved has none. */
  roundSips?: number | undefined;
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
    .map(({ id, name }) => ({ id, name, sips: 0, roundSips: 0, mexes: 0, knightTurns: 0 }));
  return added.length ? { ...tally, players: [...tally.players, ...added] } : tally;
}

export const newTally = (players: readonly Player[]): Tally =>
  withPlayers({ players: [], worst: null }, players);

/** Adds the events of one step. */
export function count(
  tally: Tally,
  { events, knightId, round }: GameState,
  isNewRound: boolean,
): Tally {
  const totals = tally.players.map((total) => ({
    ...total,
    roundSips: isNewRound ? 0 : (total.roundSips ?? 0),
  }));
  type Key = 'sips' | 'roundSips' | 'mexes' | 'knightTurns';
  const change = (id: PlayerId | null, key: Key, by = 1) => {
    const total = totals.find((each) => each.id === id);
    if (total) total[key] += by;
  };
  for (const event of events) {
    if (event.type === 'drink') {
      change(event.playerId, 'sips', event.sips);
      change(event.playerId, 'roundSips', event.sips);
    }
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
