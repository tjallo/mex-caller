import { describe, expect, it, vi } from 'vitest';
import type { Die } from '../detector/types.ts';
import { watch, type Reading } from './watch.ts';

const frame = {} as ImageBitmap;

/** A fake clock on which reading a frame takes `detectMs`. Stops after `count` waits. */
function setup(detectMs: number, count: number, grab = () => Promise.resolve(frame as never)) {
  let clock = 0;
  const readings: Reading[] = [];
  const waits: number[] = [];
  const stop = new AbortController();
  const detect = vi.fn(() => {
    clock += detectMs;
    return Promise.resolve<Die[]>([]);
  });
  const options = {
    grab,
    detector: { detect },
    onReading: (reading: Reading) => readings.push(reading),
    signal: stop.signal,
    now: () => clock,
    wait: (ms: number) => {
      waits.push(ms);
      clock += ms;
      if (waits.length === count) stop.abort();
      return Promise.resolve();
    },
  };
  return { options, readings, waits, detect, stop };
}

describe('watch', () => {
  it('reads at most ten frames per second', async () => {
    const { options, readings, waits } = setup(30, 3);
    await watch(options);
    expect(readings.map((each) => each.timeMs)).toEqual([0, 100, 200]);
    expect(readings[0]?.tookMs).toBe(30);
    expect(waits).toEqual([70, 70, 70]);
  });

  it('goes on at once when reading is slow', async () => {
    const { options, readings } = setup(250, 2);
    await watch(options);
    expect(readings.map((each) => each.timeMs)).toEqual([0, 250]);
  });

  it('waits while there is no picture', async () => {
    const { options, readings, waits, detect } = setup(30, 2, () => Promise.resolve(null as never));
    await watch(options);
    expect(detect).not.toHaveBeenCalled();
    expect(readings).toEqual([]);
    expect(waits).toEqual([100, 100]);
  });

  it('drops a reading that arrives after stopping', async () => {
    const { options, readings, detect, stop } = setup(30, 9);
    detect.mockImplementation(() => {
      stop.abort();
      return Promise.resolve([]);
    });
    await watch(options);
    expect(readings).toEqual([]);
  });

  it('fails when the detector fails', async () => {
    const { options, detect } = setup(30, 9);
    detect.mockRejectedValue(new Error('broken'));
    await expect(watch(options)).rejects.toThrow('broken');
  });
});
