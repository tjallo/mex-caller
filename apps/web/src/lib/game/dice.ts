import type { Face } from '../scoring/score.ts';
import type { Dice, DieState } from './engine.ts';

/**
 * The dice of a throw that the camera read. `previous` is the last throw of the same turn.
 * A kept die has the face that it had, also when that was corrected by hand.
 */
export function readDice(
  previous: Dice | null,
  faces: readonly [Face, Face],
  kept: readonly [boolean, boolean],
): Dice {
  const make = (id: 0 | 1, face: Face, keptBefore: boolean): DieState => ({ id, face, keptBefore });
  const index = kept.indexOf(true) as 0 | 1 | -1;
  if (!previous || index === -1) return [make(0, faces[0], kept[0]), make(1, faces[1], kept[1])];

  const other = index === 0 ? 1 : 0;
  // After a throw that was filled in by hand, the camera may number the dice the other way round.
  const isSwapped = previous[index].face !== faces[index] && previous[other].face === faces[index];
  const id = isSwapped ? other : index;
  const keptDie = make(id, previous[id].face, true);
  const thrown = make(id === 0 ? 1 : 0, faces[other], false);
  return id === 0 ? [keptDie, thrown] : [thrown, keptDie];
}

/** Dice that were tapped in. The app then doesn't know which one was kept. */
export const tappedDice = (faces: readonly [Face, Face]): Dice =>
  readDice(null, faces, [false, false]);
