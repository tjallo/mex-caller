import type { Face } from '../scoring/score.ts';
import { toFrameBox, type Letterbox } from './letterbox.ts';
import type { Box, Die } from './types.ts';

/** Values per row of the model output: x1, y1, x2, y2, score, class. */
const ROW = 6;
/** Two boxes that overlap more than this are the same die. */
const SAME_DIE = 0.5;

function overlap(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / (a.w * a.h + b.w * b.h - w * h);
}

/**
 * Turns model output into dice, most confident first. Overlapping boxes are dropped whatever their
 * class, so one die can't be read as both 5 and 6.
 */
export function toDice(rows: ArrayLike<number>, fit: Letterbox, minConfidence: number): Die[] {
  const candidates: Die[] = [];
  for (let i = 0; i + ROW <= rows.length; i += ROW) {
    const [x1, y1, x2, y2, confidence, index] = Array.from(
      { length: ROW },
      (_, j) => rows[i + j],
    ) as [number, number, number, number, number, number];
    // Class 0 is face 1.
    if (confidence < minConfidence || index < 0 || index > 5) continue;
    candidates.push({
      face: (index + 1) as Face,
      confidence,
      box: toFrameBox(fit, x1, y1, x2, y2),
    });
  }
  candidates.sort((a, b) => b.confidence - a.confidence);

  const dice: Die[] = [];
  for (const candidate of candidates) {
    if (dice.every((die) => overlap(die.box, candidate.box) <= SAME_DIE)) dice.push(candidate);
  }
  return dice;
}
