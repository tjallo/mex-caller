import type { Box } from './types.ts';

/** Where a frame lands in the model's square input, in input pixels. */
export interface Letterbox {
  size: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Fits a frame in a square without changing its proportions. */
export function letterbox(frameWidth: number, frameHeight: number, size: number): Letterbox {
  const scale = size / Math.max(frameWidth, frameHeight);
  const w = Math.round(frameWidth * scale);
  const h = Math.round(frameHeight * scale);
  return { size, x: Math.floor((size - w) / 2), y: Math.floor((size - h) / 2), w, h };
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Converts corners in input pixels back to fractions of the frame. */
export function toFrameBox(fit: Letterbox, x1: number, y1: number, x2: number, y2: number): Box {
  const x = clamp((x1 - fit.x) / fit.w);
  const y = clamp((y1 - fit.y) / fit.h);
  return {
    x,
    y,
    w: clamp((x2 - fit.x) / fit.w) - x,
    h: clamp((y2 - fit.y) / fit.h) - y,
  };
}

/** Writes RGBA pixels as the model wants them: all red values, then green, then blue, 0..1. */
export function toPlanes(rgba: ArrayLike<number>, target: Float32Array): void {
  const pixels = target.length / 3;
  for (let i = 0; i < pixels; i += 1) {
    target[i] = (rgba[i * 4] as number) / 255;
    target[i + pixels] = (rgba[i * 4 + 1] as number) / 255;
    target[i + 2 * pixels] = (rgba[i * 4 + 2] as number) / 255;
  }
}
