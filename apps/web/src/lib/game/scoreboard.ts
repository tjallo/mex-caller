/** What the scoreboard shows at which moment, as far as it isn't just the state of the game. */
import type { GameState, Player } from './engine.ts';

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
