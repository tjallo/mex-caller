/** What a game comes down to: who drank how much, and who stood out. */
import { currentPlayer, type Ending, type GameState, type Player } from './engine.ts';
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
}

/** Null when nothing has happened yet, or for a game that an older version started. */
export function overviewOf(state: GameState): Overview | null {
  const { tally, players, phase, ending } = state;
  if (!tally) return null;
  const isOver = phase === 'roundOver';
  const rounds = isOver ? state.round : state.round - 1;
  if (rounds === 0 && tally.players.every((total) => total.sips === 0)) return null;
  const starterId = isOver ? currentPlayer(state).id : state.starterId;
  const start = players.findIndex((player) => player.id === starterId);
  return { rounds, players: [...players.slice(start), ...players.slice(0, start)], tally, ending };
}

/** Who drank the most comes first. */
export const ranking = ({ tally }: Overview): PlayerTotal[] =>
  tally.players.toSorted((a, b) => b.sips - a.sips);

const join = (names: readonly string[]): string =>
  names.length > 3 ? `${names.length} players` : names.join(' and ');

export interface Fact {
  label: string;
  value: string;
}

export function factsOf({ tally }: Overview): Fact[] {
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
  return facts;
}

export const roundsOf = ({ rounds }: Overview): string =>
  `${rounds} ${rounds === 1 ? 'round' : 'rounds'}`;
