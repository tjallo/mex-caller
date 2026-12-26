import type { Face } from '../scoring/score.ts';
import type { ThrowEvent } from '../throws/throwDetector.ts';

/** What the score display shows. */
export interface Board {
  /** The last throw, or null before the first one. */
  faces: readonly [Face, Face] | null;
  /** Hides the last throw for as long as something is unclear. */
  notice: 'unsure' | 'tooManyDice' | null;
}

export const EMPTY_BOARD: Board = { faces: null, notice: null };

/** The display after one camera reading. */
export function afterReading(board: Board, event: ThrowEvent | null, diceInView: number): Board {
  switch (event?.type) {
    case 'settled':
      return { faces: event.faces, notice: null };
    case 'unchanged':
      return { ...board, notice: null };
    case 'unsure':
    case 'tooManyDice':
      return { ...board, notice: event.type };
  }
  // The extra dice are gone. A "?" stays until the dice are read or filled in.
  if (board.notice === 'tooManyDice' && diceInView <= 2) return { ...board, notice: null };
  return board;
}
