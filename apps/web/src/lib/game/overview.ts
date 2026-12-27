/** What a game comes down to: who drank how much, and who stood out. */
import { currentPlayer, type Ending, type GameState, type Player } from './engine.ts';
import { isSameName, withGame, type Evening } from './evening.ts';
import { sips } from './news.ts';
import type { PlayerTotal, Tally } from './tally.ts';

export interface Overview {
  /** Finished rounds. */
  rounds: number;
  /** For a rematch: in the order of the table, and whoever would start now comes first. */
  players: readonly Player[];
  tally: Tally;
  /** For a rematch. */
  ending?: Ending | undefined;
  /** Including this game. Missing in the first game of an evening. */
  evening?: Evening | undefined;
}

/** Null when nothing has happened yet, or for a game that an older version started. */
export function overviewOf(state: GameState, before: Evening | null = null): Overview | null {
  const { tally, players, phase, ending } = state;
  if (!tally) return null;
  const isOver = phase === 'roundOver';
  const rounds = isOver ? state.round : state.round - 1;
  if (rounds === 0 && tally.players.every((total) => total.sips === 0)) return null;
  const starterId = isOver ? currentPlayer(state).id : state.starterId;
  const start = players.findIndex((player) => player.id === starterId);
  return {
    rounds,
    players: [...players.slice(start), ...players.slice(0, start)],
    tally,
    ending,
    evening: before ? withGame(before, tally, before.endedAt) : undefined,
  };
}

/** Who drank the most comes first. */
export const ranking = ({ tally }: Overview): PlayerTotal[] =>
  tally.players.toSorted((a, b) => b.sips - a.sips);

export interface OverviewRow {
  id: string;
  name: string;
  /** Null for who only played earlier this evening. */
  sips: number | null;
  /** Null when there is no evening to show. */
  evening: number | null;
}

/** Who drank the most in this game comes first. Then who only played before. */
export function rowsOf(overview: Overview): OverviewRow[] {
  const all = overview.evening?.players ?? [];
  const rows = ranking(overview).map(({ id, name, sips: count }) => ({
    id,
    name,
    sips: count,
    evening: all.find((player) => isSameName(player.name, name))?.sips ?? null,
  }));
  const absent = all
    .filter(({ name }) => !rows.some((row) => isSameName(row.name, name)))
    .toSorted((a, b) => b.sips - a.sips)
    .map(({ name, sips: count }) => ({ id: `before-${name}`, name, sips: null, evening: count }));
  return [...rows, ...absent];
}

const join = (names: readonly string[]): string =>
  names.length > 3 ? `${names.length} players` : names.join(' and ');

export interface Fact {
  label: string;
  value: string;
}

export function factsOf({ tally, evening }: Overview): Fact[] {
  const facts: Fact[] = [];
  const add = (label: string, key: 'mexes' | 'knightTurns', unit: string) => {
    const most = Math.max(...tally.players.map((total) => total[key]));
    if (most === 0) return;
    const names = tally.players.filter((total) => total[key] === most).map(({ name }) => name);
    facts.push({ label, value: `${join(names)}, ${most}${unit && ` ${unit}`}` });
  };
  add('Most mexes', 'mexes', '');
  add('Longest Knight', 'knightTurns', 'turns');
  const { worst } = tally;
  if (worst) {
    const value = `${join(worst.names)}, ${sips(worst.sips)} in round ${worst.round}`;
    facts.push({ label: 'Worst round', value });
  }
  const most = Math.max(0, ...(evening?.players.map((player) => player.sips) ?? []));
  if (evening && most > 0) {
    const names = evening.players.filter((player) => player.sips === most).map(({ name }) => name);
    facts.push({
      label: 'Most this evening',
      value: `${join(names)}, ${sips(most)} in ${evening.games} games`,
    });
  }
  return facts;
}

export const roundsOf = ({ rounds }: Overview): string =>
  `${rounds} ${rounds === 1 ? 'round' : 'rounds'}`;
