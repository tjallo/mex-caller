import type { Detector, Die } from '../detector/types.ts';

/** At most ten readings per second: twice what is needed, and it keeps the phone cooler. */
export const MIN_INTERVAL_MS = 100;

export interface Reading {
  /** When the frame was taken. */
  timeMs: number;
  dice: Die[];
  /** From taking the frame until its dice were known. */
  tookMs: number;
}

export interface WatchOptions {
  /** The newest camera frame, or null while there is none. */
  grab: () => Promise<ImageBitmap | null>;
  detector: Pick<Detector, 'detect'>;
  onReading: (reading: Reading) => void;
  /** Stops watching when aborted. */
  signal: AbortSignal;
  now?: () => number;
  wait?: (ms: number) => Promise<void>;
}

/** Reads frames one at a time, always the newest. Rejects when the detector fails. */
export async function watch({
  grab,
  detector,
  onReading,
  signal,
  now = () => performance.now(),
  wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}: WatchOptions): Promise<void> {
  while (!signal.aborted) {
    const timeMs = now();
    const frame = await grab();
    if (frame) {
      const dice = await detector.detect(frame);
      if (signal.aborted) return;
      onReading({ timeMs, dice, tookMs: now() - timeMs });
    }
    await wait(Math.max(0, MIN_INTERVAL_MS - (now() - timeMs)));
  }
}
