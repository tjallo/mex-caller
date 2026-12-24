import { describe, expect, it } from 'vitest';
import { letterbox, toFrameBox, toPlanes } from './letterbox.ts';

describe('letterbox', () => {
  it('centres a wide frame', () => {
    expect(letterbox(1280, 720, 640)).toEqual({ size: 640, x: 0, y: 140, w: 640, h: 360 });
  });

  it('centres a tall frame', () => {
    expect(letterbox(720, 1280, 320)).toEqual({ size: 320, x: 70, y: 0, w: 180, h: 320 });
  });
});

describe('toFrameBox', () => {
  const fit = letterbox(1280, 720, 640);

  it('maps the filled area to the whole frame', () => {
    expect(toFrameBox(fit, 0, 140, 640, 500)).toEqual({ x: 0, y: 0, w: 1, h: 1 });
  });

  it('keeps proportions of a box inside the frame', () => {
    expect(toFrameBox(fit, 320, 320, 480, 410)).toEqual({ x: 0.5, y: 0.5, w: 0.25, h: 0.25 });
  });

  it('cuts off what lies outside the frame', () => {
    expect(toFrameBox(fit, -10, 0, 320, 320)).toEqual({ x: 0, y: 0, w: 0.5, h: 0.5 });
  });
});

describe('toPlanes', () => {
  it('separates the colours and drops alpha', () => {
    const target = new Float32Array(6);
    toPlanes([255, 0, 51, 9, 0, 255, 102, 9], target);
    const expected = [1, 0, 0, 1, 0.2, 0.4];
    expected.forEach((value, i) => expect(target[i]).toBeCloseTo(value));
  });
});
