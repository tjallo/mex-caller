import { describe, expect, it } from 'vitest';
import type { ThrowEvent } from '../throws/throwDetector.ts';
import { afterReading, EMPTY_BOARD, type Board } from './board.ts';

const called: Board = { faces: [5, 4], notice: null };

describe('afterReading', () => {
  it('shows a new throw', () => {
    const event: ThrowEvent = {
      type: 'settled',
      faces: [2, 1],
      kept: [false, false],
      timeMs: 9,
      stillSinceMs: 1,
    };
    const board = afterReading({ ...called, notice: 'unsure' }, event, 2);
    expect(board).toEqual({ faces: [2, 1], notice: null });
  });

  it('keeps showing "?" until the dice are read', () => {
    const unsure = afterReading(called, { type: 'unsure' }, 2);
    expect(unsure.notice).toBe('unsure');
    expect(afterReading(unsure, null, 1)).toBe(unsure);
    expect(afterReading(unsure, { type: 'unchanged' }, 2)).toEqual(called);
  });

  it('shows "too many dice" for as long as there are', () => {
    const many = afterReading(called, { type: 'tooManyDice' }, 3);
    expect(many.notice).toBe('tooManyDice');
    expect(afterReading(many, null, 3)).toBe(many);
    expect(afterReading(many, null, 2)).toEqual(called);
  });

  it('stays the same object when nothing happens', () => {
    expect(afterReading(EMPTY_BOARD, null, 0)).toBe(EMPTY_BOARD);
  });
});
