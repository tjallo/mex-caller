import type { Face } from '../scoring/score.ts';

/** A box as fractions (0..1) of the frame. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Die {
  face: Face;
  /** 0..1 */
  confidence: number;
  box: Box;
}

export interface Detector {
  load(onProgress?: (fraction: number) => void): Promise<void>;
  /** Takes ownership of the frame. */
  detect(frame: ImageBitmap): Promise<Die[]>;
  dispose(): void;
}
