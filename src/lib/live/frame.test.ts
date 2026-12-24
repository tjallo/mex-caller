import { expect, it } from 'vitest';
import { throwingArea } from './frame.ts';

it('takes the largest square in the middle', () => {
  expect(throwingArea(1280, 720)).toEqual({ x: 280, y: 0, size: 720 });
  expect(throwingArea(720, 1280)).toEqual({ x: 0, y: 280, size: 720 });
  expect(throwingArea(500, 500)).toEqual({ x: 0, y: 0, size: 500 });
});
