import { describe, expect, it } from 'vitest';
import type { Die } from '../detector/types.ts';
import type { Face } from '../scoring/score.ts';
import { distance, match, ThrowDetector, type ThrowEvent } from './throwDetector.ts';

const SIZE = 0.1;

/** A die with its middle at x, y in die widths. */
const die = (face: Face, x: number, y = 5, confidence = 0.9): Die => ({
  face,
  confidence,
  box: { x: (x - 0.5) * SIZE, y: (y - 0.5) * SIZE, w: SIZE, h: SIZE },
});

const settled = (a: Face, b: Face) => expect.objectContaining({ type: 'settled', faces: [a, b] });

/** Plays a script of dice movements, with a reading every 100 ms. */
class Table {
  readonly detector = new ThrowDetector();
  timeMs = 0;
  private readonly step: number;

  constructor(step = 100) {
    this.step = step;
  }

  show(dice: Die[] | ((reading: number) => Die[]), forMs: number): ThrowEvent[] {
    const events: ThrowEvent[] = [];
    for (let reading = 0; reading * this.step < forMs; reading += 1) {
      const seen = typeof dice === 'function' ? dice(reading) : dice;
      const event = this.detector.observe({ timeMs: this.timeMs, dice: seen });
      if (event) events.push(event);
      this.timeMs += this.step;
    }
    return events;
  }
}

const five = die(5, 2);
const four = die(4, 6);

/** A table on which 5-4 was called. */
const called = () => {
  const table = new Table();
  expect(table.show([five, four], 1000)).toEqual([settled(5, 4)]);
  return table;
};

describe('a normal throw', () => {
  it('is called once, however long the dice lie there', () => {
    const table = new Table();
    expect(table.show([], 1000)).toEqual([]);
    expect(table.show((n) => [die(1, n), die(6, 9 - n, 2)], 400)).toEqual([]);
    expect(table.show([five, four], 10_000)).toEqual([settled(5, 4)]);
  });

  it('is called half a second after the dice lie still', () => {
    const table = new Table();
    table.show((n) => [die(5, 5 - n), four], 300);
    const start = table.timeMs;
    expect(table.show([five, four], 2000)).toEqual([
      {
        type: 'settled',
        faces: [5, 4],
        kept: [false, false],
        timeMs: start + 500,
        stillSinceMs: start,
      },
    ]);
  });

  it('needs at least three readings on a slow phone', () => {
    const table = new Table(400);
    expect(table.show([five, four], 800)).toEqual([]);
    expect(table.show([five, four], 400)).toEqual([settled(5, 4)]);
  });

  it('is not called while a die still rolls', () => {
    const table = new Table();
    expect(table.show((n) => [five, die(4, 4 + n * 0.3)], 3000)).toEqual([]);
  });

  it('is not called while a die slowly slides', () => {
    const table = new Table();
    expect(table.show((n) => [five, die(4, 4 + n * 0.05)], 3000)).toEqual([]);
  });

  it('is still called when the model misses a die for a moment', () => {
    const table = new Table();
    expect(table.show((n) => (n === 2 ? [five] : [five, four]), 700)).toEqual([settled(5, 4)]);
  });

  it('is called in the same way whatever order the dice are reported in', () => {
    const table = new Table();
    expect(table.show((n) => (n % 2 ? [four, five] : [five, four]), 3000)).toHaveLength(1);
  });
});

describe('the same score twice', () => {
  it('is called again when both dice were picked up', () => {
    const table = called();
    expect(table.show([], 1200)).toEqual([]);
    expect(table.show([five, four], 2000)).toEqual([settled(5, 4)]);
  });

  it('is called again when both dice land elsewhere, however quickly', () => {
    const table = called();
    table.show([], 400);
    expect(table.show([die(5, 3, 8), die(4, 7, 8)], 2000)).toEqual([settled(5, 4)]);
  });
});

describe('a kept die', () => {
  it('gives a new call when the other die is rethrown', () => {
    const table = called();
    expect(table.show([five], 1500)).toEqual([]);
    expect(table.show([five, die(2, 8, 7)], 3000)).toEqual([settled(5, 2)]);
  });

  it('gives a new call when the other die shows the same number elsewhere', () => {
    const table = called();
    table.show([five], 1500);
    expect(table.show([five, die(4, 8, 7)], 3000)).toEqual([settled(5, 4)]);
  });

  it('gives a new call when another number lands in the same place', () => {
    const table = called();
    table.show([five], 1500);
    expect(table.show([five, die(1, 6)], 3000)).toEqual([settled(5, 1)]);
  });

  it('gives a new call when the die lands next to where it was', () => {
    const table = called();
    table.show([five], 1500);
    expect(table.show([five, die(4, 6.6)], 3000)).toEqual([settled(5, 4)]);
  });

  it('gives a new call when the kept die was nudged meanwhile', () => {
    const table = called();
    table.show((n) => [die(5, 2 + Math.min(n * 0.2, 1))], 1500);
    expect(table.show([die(5, 3), die(4, 8, 7)], 3000)).toEqual([settled(5, 4)]);
  });

  it('is called right when thrown again and again', () => {
    const table = called();
    for (const [index, face] of ([3, 3, 6, 1] as Face[]).entries()) {
      table.show([five], 800);
      expect(table.show([five, die(face, 6 + index, 7)], 1500)).toEqual([settled(5, face)]);
    }
  });
});

describe('no repeats', () => {
  it('stays silent when a hand covers one die', () => {
    const table = called();
    expect(table.show([five], 2000)).toEqual([]);
    expect(table.show([five, four], 3000)).toEqual([{ type: 'unchanged' }]);
  });

  it('stays silent when a hand passes over both dice', () => {
    const table = called();
    expect(table.show([], 700)).toEqual([]);
    expect(table.show([five, four], 3000)).toEqual([{ type: 'unchanged' }]);
  });

  it('stays silent when a hand moves from one die to the other', () => {
    const table = called();
    table.show([five], 600);
    table.show([], 300);
    table.show([four], 600);
    expect(table.show([five, four], 3000)).toEqual([{ type: 'unchanged' }]);
  });

  it('stays silent when a die is nudged', () => {
    const table = called();
    expect(table.show((n) => [five, die(4, 6 + Math.min(n * 0.4, 2))], 3000)).toEqual([]);
    expect(table.show([five, die(4, 8)], 3000)).toEqual([]);
  });

  it('stays silent when a nudged die is covered afterwards', () => {
    const table = called();
    table.show((n) => [five, die(4, 6 + Math.min(n * 0.4, 2))], 1000);
    table.show([five], 600);
    expect(table.show([five, die(4, 8)], 2000)).toEqual([{ type: 'unchanged' }]);
  });

  it('ignores a number that flickers after the call', () => {
    const table = called();
    expect(table.show((n) => [five, die(n % 3 ? 4 : 6, 6)], 5000)).toEqual([]);
    expect(table.show([five, die(6, 6)], 3000)).toEqual([]);
  });

  it('ignores a die that is missed for a moment', () => {
    const table = called();
    expect(table.show((n) => (n % 4 ? [five, four] : [five]), 5000)).toEqual([]);
  });

  it('stays silent after a pause in the readings, such as another app', () => {
    const table = called();
    table.timeMs += 60_000;
    expect(table.show([five, four], 3000)).toEqual([]);
  });
});

describe('a cup', () => {
  it('gives a new call once it is lifted, even for the same dice', () => {
    const table = called();
    expect(table.show([], 3000)).toEqual([]);
    expect(table.show([five, four], 2000)).toEqual([settled(5, 4)]);
  });
});

describe('when it is unsure', () => {
  it('shows "?" once for a reading that keeps changing', () => {
    const table = new Table();
    expect(table.show((n) => [five, die(n % 2 ? 4 : 6, 6)], 5000)).toEqual([{ type: 'unsure' }]);
  });

  it('shows "?" once for a reading with low confidence, and calls it when it gets clear', () => {
    const table = new Table();
    expect(table.show([five, die(4, 6, 5, 0.4)], 3000)).toEqual([{ type: 'unsure' }]);
    expect(table.show([five, four], 1000)).toEqual([settled(5, 4)]);
  });

  it('does not call a number that was only clear for a moment', () => {
    const table = new Table();
    const events = table.show((n) => [five, die(4, 6, 5, n % 3 ? 0.9 : 0.4)], 5000);
    expect(events).toEqual([{ type: 'unsure' }]);
  });
});

describe('another number of dice', () => {
  it('stays silent with one die', () => {
    expect(new Table().show([five], 5000)).toEqual([]);
  });

  it('reports three dice once, and calls the score when one is removed', () => {
    const table = new Table();
    const three = [five, four, die(2, 4, 8)];
    expect(table.show(three, 3000)).toEqual([{ type: 'tooManyDice' }]);
    expect(table.show([five, four], 1000)).toEqual([settled(5, 4)]);
  });

  it('ignores a third die that is seen for a moment', () => {
    const table = called();
    expect(table.show([five, four, die(2, 4, 8)], 300)).toEqual([]);
    expect(table.show([five, four], 2000)).toEqual([]);
  });

  it('reports a third die after a call, without calling again', () => {
    const table = called();
    const three = [five, four, die(2, 4, 8)];
    expect(table.show(three, 2000)).toEqual([{ type: 'tooManyDice' }]);
    expect(table.show([five, four], 2000)).toEqual([]);
  });
});

describe('a score that was filled in by hand', () => {
  it('stays after a hand passes, because the model reads the same as before', () => {
    const table = called();
    table.detector.accept();
    table.show([five], 600);
    expect(table.show([five, four], 2000)).toEqual([{ type: 'unchanged' }]);
  });

  it('silences dice that could not be read, also when they are read later', () => {
    const table = new Table();
    table.show([five, die(4, 6, 5, 0.4)], 2000);
    table.detector.accept();
    expect(table.detector.state).toBe('called');
    expect(table.show([five, four], 2000)).toEqual([]);
    table.show([five], 600);
    expect(table.show([five, four], 2000)).toEqual([{ type: 'unchanged' }]);
    table.show([five], 600);
    expect(table.show([five, die(4, 8)], 2000)).toEqual([settled(5, 4)]);
  });

  it('changes nothing on an empty table', () => {
    const table = new Table();
    table.detector.accept();
    expect(table.detector.state).toBe('watching');
  });
});

describe('matching dice', () => {
  it('measures distance in die widths, whatever the shape of the frame', () => {
    const wide = { x: 0, y: 0, w: 0.05, h: 0.1 };
    expect(distance(wide, { ...wide, x: 0.1 })).toBeCloseTo(2);
    expect(distance(wide, { ...wide, y: 0.2 })).toBeCloseTo(2);
  });

  it('gives each die to one place only, the nearest first', () => {
    const near = die(1, 2.2);
    expect(match([die(1, 1).box, die(1, 2).box], [near], 5)).toEqual([null, near]);
  });
});

describe('which die was kept', () => {
  const two = die(2, 2);
  const kept = (events: ThrowEvent[]) =>
    events.map((event) => event.type === 'settled' && [event.faces, event.kept]);
  /** A table on which 5-2 was called: the 5 is die 0, the 2 is die 1. */
  const fiveTwo = () => {
    const table = new Table();
    table.show([die(5, 6), two], 1000);
    return table;
  };

  it('is the one that stayed in its place, whatever order the dice are seen in', () => {
    for (const reverse of [false, true]) {
      const table = fiveTwo();
      table.show([two], 1000);
      const dice = [die(6, 8, 7), two];
      expect(kept(table.show(reverse ? dice.reverse() : dice, 1000))).toEqual([
        [
          [6, 2],
          [false, true],
        ],
      ]);
      // Now the other die stays: it was die 0 and still is.
      table.show([die(6, 8, 7)], 1000);
      expect(kept(table.show([die(1, 3, 2), die(6, 8, 7)], 1000))).toEqual([
        [
          [6, 1],
          [true, false],
        ],
      ]);
    }
  });

  it('also when a hand covered it for a moment', () => {
    const table = fiveTwo();
    table.show([], 600);
    expect(kept(table.show([two, die(4, 8, 7)], 1000))).toEqual([
      [
        [4, 2],
        [false, true],
      ],
    ]);
  });

  it('is none when both were thrown', () => {
    const table = fiveTwo();
    table.show([], 1500);
    expect(kept(table.show([die(2, 5, 8), die(5, 9, 2)], 1000))).toEqual([
      [
        [2, 5],
        [false, false],
      ],
    ]);
    // The same places and faces, after a cup covered them.
    table.show([], 1500);
    expect(kept(table.show([die(2, 5, 8), die(5, 9, 2)], 1000))).toEqual([
      [
        [2, 5],
        [false, false],
      ],
    ]);
  });

  it('does not mix up the dice after a hand passed over', () => {
    const table = fiveTwo();
    table.show([], 600);
    expect(table.show([two, die(5, 6)], 1000)).toEqual([{ type: 'unchanged' }]);
    table.show([two], 1000);
    expect(kept(table.show([two, die(4, 8, 7)], 1000))).toEqual([
      [
        [4, 2],
        [false, true],
      ],
    ]);
  });
});

it('does not call a later throw that was filled in by hand', () => {
  const table = called();
  table.show([], 1500);
  const vague = [die(6, 3, 8, 0.4), die(1, 7, 8, 0.4)];
  expect(table.show(vague, 2000)).toEqual([{ type: 'unsure' }]);
  table.detector.accept();
  expect(table.show([die(6, 3, 8), die(1, 7, 8)], 2000)).toEqual([]);
});
