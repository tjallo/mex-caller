import { expect, it } from 'vitest';
import { readDice, tappedDice } from './dice.ts';

const brief = (dice: ReturnType<typeof readDice>) =>
  dice.map((die) => `${die.id}:${die.face}${die.keptBefore ? ' kept' : ''}`);

it('marks the die that was kept', () => {
  const previous = tappedDice([5, 2]);
  expect(brief(previous)).toEqual(['0:5', '1:2']);
  expect(brief(readDice(previous, [6, 2], [false, true]))).toEqual(['0:6', '1:2 kept']);
  expect(brief(readDice(tappedDice([1, 6]), [1, 3], [true, false]))).toEqual(['0:1 kept', '1:3']);
});

it('also marks a die that stayed from the turn before', () => {
  expect(brief(readDice(null, [6, 2], [false, true]))).toEqual(['0:6', '1:2 kept']);
});

it('keeps a correction of the kept die', () => {
  // The camera read 5-3 and was corrected to 5-2. It still reads the kept die as a 3.
  expect(brief(readDice(tappedDice([5, 2]), [6, 3], [false, true]))).toEqual(['0:6', '1:2 kept']);
});

it('finds the kept die when the camera numbers them the other way round', () => {
  expect(brief(readDice(tappedDice([2, 5]), [6, 2], [false, true]))).toEqual(['0:2 kept', '1:6']);
  expect(brief(readDice(tappedDice([5, 2]), [2, 6], [true, false]))).toEqual(['0:6', '1:2 kept']);
});
