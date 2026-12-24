import type { Detector, Die } from './types.ts';

/** Gives prepared readings, one per frame, and repeats the last one. For tests. */
export class FakeDetector implements Detector {
  private loaded = false;
  private index = 0;
  private readonly readings: readonly Die[][];

  constructor(readings: readonly Die[][]) {
    this.readings = readings;
  }

  load(onProgress?: (fraction: number) => void): Promise<void> {
    this.loaded = true;
    onProgress?.(1);
    return Promise.resolve();
  }

  detect(frame: ImageBitmap): Promise<Die[]> {
    frame.close();
    if (!this.loaded) return Promise.reject(new Error('The detector is not loaded'));
    const reading = this.readings[Math.min(this.index, this.readings.length - 1)] ?? [];
    this.index += 1;
    return Promise.resolve(reading);
  }

  dispose(): void {
    this.loaded = false;
  }
}
