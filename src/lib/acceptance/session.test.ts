import { describe, expect, it } from 'vitest';
import {
  addCall,
  addMissed,
  markRepeat,
  markWrong,
  reportText,
  summarize,
  type Entry,
} from './session.ts';

const calls = (count: number, delayMs = 700): Entry[] =>
  Array.from({ length: count }, () => ({ outcome: 'right', called: '54', delayMs }));
const about = { version: '1.2.3', userAgent: 'Test browser', device: 'GPU, 640 px' };

describe('the acceptance test', () => {
  it('counts every call as right until told otherwise', () => {
    const entries = markWrong(addCall(calls(1), '65', 800));
    expect(entries.map((each) => each.outcome)).toEqual(['right', 'wrong']);
    expect(markWrong([])).toEqual([]);
  });

  it('counts a missed throw', () => {
    const entries = addMissed(calls(1));
    expect(summarize(entries)).toMatchObject({ throws: 2, right: 1, missed: 1 });
    expect(markWrong(entries)).toEqual(entries);
  });

  it('counts a throw that was called twice once, as wrong', () => {
    const entries = markRepeat(calls(3));
    expect(entries.map((each) => each.outcome)).toEqual(['right', 'repeat']);
    expect(markRepeat(calls(1))).toEqual(calls(1));
  });

  it('counts a late call as wrong', () => {
    expect(summarize(calls(1, 1000)).right).toBe(1);
    expect(summarize(calls(1, 1001))).toMatchObject({ right: 0, late: 1 });
  });

  it('passes with 95 of 100, and stops there', () => {
    let entries = calls(95);
    expect(summarize(entries).passed).toBe(false);
    for (let i = 0; i < 5; i += 1) entries = addMissed(entries);
    expect(summarize(entries)).toMatchObject({ throws: 100, right: 95, passed: true });
    expect(addCall(entries, '54', 1)).toHaveLength(100);
    expect(addMissed(entries)).toHaveLength(100);
    expect(summarize(markWrong([...entries.slice(5), ...calls(5)])).passed).toBe(false);
  });

  it('reports the mistakes in plain text', () => {
    const text = reportText([...calls(1, 600), ...calls(1, 1500), ...addMissed([])], about);
    expect(text).toContain('mex-caller 1.2.3 acceptance test: not finished');
    expect(text).toContain('right 1 of 3 throws');
    expect(text).toContain('delay: median 1500 ms, slowest 1500 ms');
    expect(text).toContain('throw 2: late, called 54, 1500 ms');
    expect(text).toContain('throw 3: missed, called nothing, -');
    expect(reportText([], about)).toContain('median -');
  });
});
