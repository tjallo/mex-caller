import { describe, expect, it } from 'vitest';
import { byPeriod, median, summarize } from './stats.ts';

describe('median', () => {
  it('takes the middle, or the mean of the middle two', () => {
    expect(median([30, 10, 20])).toBe(20);
    expect(median([40, 10, 20, 30])).toBe(25);
    expect(median([])).toBeNaN();
  });
});

describe('summarize', () => {
  it('gives the count, median and slowest', () => {
    expect(summarize([10, 300, 20])).toEqual({ count: 3, median: 20, slowest: 300 });
  });
});

describe('byPeriod', () => {
  it('summarizes each period that has samples', () => {
    const samples = [
      { atMs: 0, frameMs: 100 },
      { atMs: 900, frameMs: 200 },
      { atMs: 2500, frameMs: 400 },
    ];
    expect(byPeriod(samples, 1000)).toEqual([
      { fromMs: 0, count: 2, median: 150, slowest: 200 },
      { fromMs: 2000, count: 1, median: 400, slowest: 400 },
    ]);
  });
});
