import { describe, expect, it } from 'vitest';
import { CALL_KEYS, FACES, score, type Face, type Kind } from './score';

const cases: [Face, Face, string, Kind, number | null][] = [
  [2, 1, '21', 'mex', 1000],
  [3, 1, '31', 'point', null],
  [3, 2, '32', 'stuck', 32],
  [4, 1, '41', 'normal', 41],
  [4, 2, '42', 'normal', 42],
  [4, 3, '43', 'normal', 43],
  [5, 1, '51', 'normal', 51],
  [5, 2, '52', 'normal', 52],
  [5, 3, '53', 'normal', 53],
  [5, 4, '54', 'normal', 54],
  [6, 1, '61', 'normal', 61],
  [6, 2, '62', 'normal', 62],
  [6, 3, '63', 'normal', 63],
  [6, 4, '64', 'normal', 64],
  [6, 5, '65', 'normal', 65],
  [1, 1, '100', 'double', 100],
  [2, 2, '200', 'double', 200],
  [3, 3, '300', 'double', 300],
  [4, 4, '400', 'double', 400],
  [5, 5, '500', 'double', 500],
  [6, 6, '600', 'double', 600],
];

describe('score', () => {
  it.each(cases)('%i-%i is %s (%s)', (a, b, key, kind, rank) => {
    expect(score(a, b)).toEqual({ key, kind, rank });
    expect(score(b, a)).toEqual({ key, kind, rank });
  });

  it('covers exactly the 21 call keys', () => {
    const keys = new Set(FACES.flatMap((a) => FACES.map((b) => score(a, b).key)));
    expect([...keys].sort()).toEqual([...CALL_KEYS].sort());
    expect(cases).toHaveLength(21);
  });

  it('ranks every throw as in the rules', () => {
    const ranked = cases
      .map(([a, b]) => score(a, b))
      .filter((s) => s.rank !== null)
      .sort((x, y) => (y.rank ?? 0) - (x.rank ?? 0))
      .map((s) => s.key);

    expect(ranked).toEqual([
      '21', '600', '500', '400', '300', '200', '100', '65', '64', '63', '62', '61',
      '54', '53', '52', '51', '43', '42', '41', '32',
    ]); // prettier-ignore
  });
});
