import { describe, expect, it, vi } from 'vitest';
import { reportText } from './report.ts';
import { longRunConfig, runBench, type Config, type Environment, type Settings } from './run.ts';

const settings: Settings = {
  warmups: 1,
  frames: 10,
  maxMs: 1_000,
  longRunMs: 1_000,
  periodMs: 500,
};

/** Models that take a fixed time per frame, on a fake clock. */
function environment(msFor: (config: Config) => number, webgpu = false) {
  let clock = 0;
  const dispose = vi.fn();
  const env: Environment = {
    webgpu,
    now: () => clock,
    open: (config) =>
      Promise.resolve({
        fullyAccelerated: config.accelerator === 'wasm',
        dispose,
        timeFrame: () => {
          const frameMs = msFor(config);
          clock += frameMs;
          return Promise.resolve({ frameMs, modelMs: frameMs - 1 });
        },
      }),
  };
  return { env, dispose };
}

describe('runBench', () => {
  it('measures every CPU model before and after the long run, and frees each', async () => {
    const { env, dispose } = environment((config) => config.size / 4);
    const progress = vi.fn();
    const { measurements, longRun } = await runBench(env, settings, progress);

    expect(measurements.map((each) => each.phase)).toEqual([
      ...Array<string>(6).fill('cold'),
      ...Array<string>(6).fill('hot'),
    ]);
    expect(measurements[0]).toMatchObject({
      config: { size: 320, precision: 'fp32', accelerator: 'wasm' },
      frame: { count: 10, median: 80 },
      model: { median: 79 },
    });
    expect(longRun.config.size).toBe(640);
    expect(longRun.periods.map((each) => each.fromMs)).toEqual([0, 500]);
    expect(dispose).toHaveBeenCalledTimes(13);
    expect(progress).toHaveBeenLastCalledWith(expect.objectContaining({ step: 13, steps: 13 }));
  });

  it('stops slow models early, but not before five frames', async () => {
    const { env } = environment(() => 400);
    const { measurements } = await runBench(env, settings, () => {});
    expect(measurements[0]?.frame?.count).toBe(5);
  });

  it('adds the GPU when there is one and notes a fallback', async () => {
    const { env } = environment(() => 10, true);
    const { measurements } = await runBench(env, settings, () => {});
    const gpu = measurements.filter((each) => each.config.accelerator === 'webgpu');
    expect(gpu).toHaveLength(6);
    expect(gpu[0]).toMatchObject({ phase: 'cold', note: 'not fully on the GPU' });
  });

  it('reports a model that fails and goes on', async () => {
    const { env } = environment((config) => {
      if (config.size === 640) throw new Error('out of memory');
      return 300;
    });
    const { measurements, longRun } = await runBench(env, settings, () => {});
    expect(measurements).toHaveLength(12);
    expect(measurements[2]?.note).toBe('failed: out of memory');
    expect(longRun.config.size).toBe(320);
  });
});

describe('longRunConfig', () => {
  it('takes the largest FP32 CPU size of 200 ms or less', async () => {
    const { env } = environment((config) => ({ 320: 90, 416: 200, 640: 201 })[config.size]);
    const { measurements } = await runBench(env, settings, () => {});
    expect(longRunConfig(measurements).size).toBe(416);
  });
});

describe('reportText', () => {
  it('lists every result in plain text', async () => {
    const { env } = environment(() => 100);
    const result = await runBench(env, settings, () => {});
    const text = reportText({
      ...result,
      version: '1.2.3',
      userAgent: 'Test browser',
      cores: 8,
      isolated: false,
      webgpu: false,
      interrupted: true,
      quick: true,
    });
    expect(text).toContain('mex-caller 1.2.3 speed test (QUICK, not valid)');
    expect(text).toContain('cores 8, isolated no, WebGPU no');
    expect(text).toContain('WARNING: the page was in the background');
    expect(text).toContain('320 px FP32 CPU: median 100 ms, slowest 100 ms, model only 99 ms, 10');
    expect(text).toContain('from 0 s: median 100 ms');
    expect(text.split('After the long run')[1]).toContain('640 px INT8 CPU');
  });
});
