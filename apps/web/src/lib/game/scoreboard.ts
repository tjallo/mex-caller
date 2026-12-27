/** What the scoreboard shows at which moment, as far as it isn't just the state of the game. */
import type { Score } from '../scoring/score.ts';
import { losers, type GameState, type Player, type PlayerId } from './engine.ts';
import { sips } from './news.ts';

/** The players in the order in which they throw this round. */
export function playOrder({ players, starterId }: GameState): readonly Player[] {
  // The starter may have left after the round.
  const start = Math.max(
    0,
    players.findIndex((player) => player.id === starterId),
  );
  return [...players.slice(start), ...players.slice(0, start)];
}

/**
 * Whether the score of the last turn stays large while the next player has not thrown yet.
 * It does when a throw ended that turn, because nobody has seen that score yet. After "I'm done"
 * and "Stuck!" the name of the next player is large instead.
 *
 * `was` is the answer before this change. Throwing the same score again as the last throw of a
 * turn looks like "I'm done".
 */
export function keepsScore(before: GameState | null, after: GameState, was: boolean): boolean {
  if (!before) return true;
  const change = after.round === before.round ? after.results.length - before.results.length : -1;
  if (change === 0) return after.turn.dice || before.turn.dice ? true : was;
  if (change !== 1) return false;
  const seen = before.turn.score;
  return seen === null || seen.key !== after.results.at(-1)?.score.key;
}

/** Who has the lowest score of the turns that are over, and would lose now. Mex is never low. */
export function lowestSoFar({ results }: GameState): PlayerId[] {
  const lowest = Math.min(...results.map((result) => result.score.rank ?? Infinity));
  return results
    .filter(({ score }) => score.rank === lowest && score.kind !== 'mex')
    .map(({ playerId }) => playerId);
}

export interface RoundRow {
  id: PlayerId;
  name: string;
  /** Nobody who joined after the round has one. */
  score: Score | undefined;
  hasLost: boolean;
  /** Everything this player drank in this round. Null in a game that an older version started. */
  drank: number | null;
  total: number | null;
}

export interface RoundSummary {
  names: string;
  /** What the losers do, for example "loses and drinks 2 sips". */
  verdict: string;
  /** Why they lost, and why it is this many sips. */
  reasons: string[];
  rows: RoundRow[];
}

/** A finished round: who lost, why, and where everybody stands. */
export function summaryOf(game: GameState): RoundSummary {
  const lost = losers(game);
  const totals = game.tally?.players;
  const names = lost.map(
    (id) => [...game.players, ...(totals ?? [])].find((player) => player.id === id)?.name ?? '',
  );
  const lowest = game.results.find(({ playerId }) => playerId === lost[0])?.score;
  const score = lowest?.kind === 'mex' ? 'MEX' : lowest?.key;
  const cost = sips(2 ** game.mexes);
  const hasMore = totals?.some(
    ({ id, roundSips = 0 }) => roundSips > (lost.includes(id) ? 2 ** game.mexes : 0),
  );
  const times = game.mexes === 1 ? '' : game.mexes === 2 ? ' twice' : ` ${game.mexes} times`;
  return {
    names: names.length > 3 ? `${names.length} players` : names.join(' and '),
    verdict: lost.length > 1 ? `lose and drink ${cost} each` : `loses and drinks ${cost}`,
    reasons: [
      `${score} was the lowest score.`,
      game.mexes === 0
        ? 'Nobody threw mex, so it costs 1 sip.'
        : `${game.mexes} mex${game.mexes === 1 ? '' : 'es'}, so the sip doubled${times}.`,
      ...(hasMore ? ['The other sips are from the Knight or a 3-1.'] : []),
    ],
    rows: playOrder(game).map(({ id, name }) => {
      const total = totals?.find((each) => each.id === id);
      return {
        id,
        name,
        score: game.results.find((result) => result.playerId === id)?.score,
        hasLost: lost.includes(id),
        drank: total ? (total.roundSips ?? 0) : null,
        total: total?.sips ?? null,
      };
    }),
  };
}
