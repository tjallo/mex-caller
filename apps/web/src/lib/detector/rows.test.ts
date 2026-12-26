import { describe, expect, it } from 'vitest';
import { letterbox } from './letterbox.ts';
import { toDice } from './rows.ts';

const fit = letterbox(100, 100, 100);

describe('toDice', () => {
  it('reads class 0 as face 1 and class 5 as face 6, most confident first', () => {
    const rows = [0, 0, 10, 10, 0.7, 0, 50, 50, 60, 60, 0.9, 5];
    expect(toDice(rows, fit, 0.5).map((die) => [die.face, die.confidence])).toEqual([
      [6, 0.9],
      [1, 0.7],
    ]);
  });

  it('drops unsure rows and classes that are not a face', () => {
    const rows = [0, 0, 10, 10, 0.4, 0, 20, 20, 30, 30, 0.9, 6, 0, 0, 0, 0, 0, 0];
    expect(toDice(rows, fit, 0.5)).toEqual([]);
  });

  it('keeps one reading per die, also across faces', () => {
    const rows = [0, 0, 10, 10, 0.8, 4, 1, 0, 11, 10, 0.9, 5];
    expect(toDice(rows, fit, 0.5).map((die) => die.face)).toEqual([6]);
  });

  it('keeps two dice that touch or overlap a little', () => {
    const rows = [0, 0, 10, 10, 0.8, 4, 10, 0, 20, 10, 0.9, 4, 0, 8, 10, 18, 0.7, 4];
    expect(toDice(rows, fit, 0.5)).toHaveLength(3);
  });
});
