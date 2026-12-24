import { describe, expect, it, vi } from 'vitest';
import { FakeDetector } from './fake.ts';
import type { Die } from './types.ts';

const die = (face: Die['face']): Die => ({
  face,
  confidence: 0.9,
  box: { x: 0, y: 0, w: 0.1, h: 0.1 },
});
const frame = () => ({ close: vi.fn() }) as unknown as ImageBitmap;

describe('FakeDetector', () => {
  it('gives its readings in order, repeats the last one and closes each frame', async () => {
    const detector = new FakeDetector([[die(1)], [die(2), die(3)]]);
    const progress = vi.fn();
    await detector.load(progress);
    expect(progress).toHaveBeenLastCalledWith(1);

    const frames = [frame(), frame(), frame()];
    const faces = [];
    for (const each of frames) faces.push((await detector.detect(each)).map((d) => d.face));
    expect(faces).toEqual([[1], [2, 3], [2, 3]]);
    for (const each of frames) expect(each.close).toHaveBeenCalledOnce();
  });

  it('sees nothing without readings', async () => {
    const detector = new FakeDetector([]);
    await detector.load();
    expect(await detector.detect(frame())).toEqual([]);
  });

  it('refuses frames before loading and after disposing', async () => {
    const detector = new FakeDetector([]);
    await expect(detector.detect(frame())).rejects.toThrow('not loaded');
    await detector.load();
    detector.dispose();
    await expect(detector.detect(frame())).rejects.toThrow('not loaded');
  });
});
