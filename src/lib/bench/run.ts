import type { Accelerator } from '../detector/protocol.ts';
import { byPeriod, summarize, type Sample, type Summary } from './stats.ts';

export const SIZES = [320, 416, 640] as const;
export const PRECISIONS = ['fp32', 'w8a32'] as const;
/** Slower than this misses T3: five readings per second. */
export const TARGET_MS = 200;

export interface Config {
  size: (typeof SIZES)[number];
  precision: (typeof PRECISIONS)[number];
  accelerator: Accelerator;
}

/** One loaded model. A frame's time runs from handing it over until its result is back. */
export interface BenchModel {
  fullyAccelerated: boolean;
  timeFrame(): Promise<{ frameMs: number; modelMs: number }>;
  dispose(): void;
}

export interface Measurement {
  config: Config;
  /** Before or after the long run. */
  phase: 'cold' | 'hot';
  frame?: Summary;
  model?: Summary;
  note?: string;
}

export interface LongRun {
  config: Config;
  periods: ReturnType<typeof byPeriod>;
  error?: string;
}

export interface Settings {
  warmups: number;
  frames: number;
  /** Stops a slow model early, after at least five frames. */
  maxMs: number;
  longRunMs: number;
  periodMs: number;
}

export const FULL: Settings = {
  warmups: 3,
  frames: 30,
  maxMs: 15_000,
  longRunMs: 180_000,
  periodMs: 30_000,
};
export const QUICK: Settings = {
  warmups: 1,
  frames: 2,
  maxMs: 15_000,
  longRunMs: 1_000,
  periodMs: 500,
};

export interface Environment {
  open(config: Config): Promise<BenchModel>;
  now(): number;
  webgpu: boolean;
}

export interface Progress {
  step: number;
  steps: number;
  label: string;
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

export const describeConfig = ({ size, precision, accelerator }: Config) =>
  `${size} px ${precision === 'fp32' ? 'FP32' : 'INT8'} ${accelerator === 'wasm' ? 'CPU' : 'GPU'}`;

async function measure(
  env: Environment,
  settings: Settings,
  config: Config,
  phase: Measurement['phase'],
): Promise<Measurement> {
  let model: BenchModel | undefined;
  try {
    model = await env.open(config);
    for (let i = 0; i < settings.warmups; i += 1) await model.timeFrame();
    const frames: number[] = [];
    const models: number[] = [];
    const started = env.now();
    while (
      frames.length < settings.frames &&
      (frames.length < 5 || env.now() - started < settings.maxMs)
    ) {
      const { frameMs, modelMs } = await model.timeFrame();
      frames.push(frameMs);
      models.push(modelMs);
    }
    return {
      config,
      phase,
      frame: summarize(frames),
      model: summarize(models),
      ...(model.fullyAccelerated ? {} : { note: 'not fully on the GPU' }),
    };
  } catch (error) {
    return { config, phase, note: `failed: ${messageOf(error)}` };
  } finally {
    model?.dispose();
  }
}

async function runLong(env: Environment, settings: Settings, config: Config): Promise<LongRun> {
  const samples: Sample[] = [];
  let model: BenchModel | undefined;
  let error: string | undefined;
  try {
    model = await env.open(config);
    const started = env.now();
    for (let atMs = 0; atMs < settings.longRunMs; atMs = env.now() - started) {
      samples.push({ atMs, frameMs: (await model.timeFrame()).frameMs });
    }
  } catch (caught) {
    error = messageOf(caught);
  } finally {
    model?.dispose();
  }
  return { config, periods: byPeriod(samples, settings.periodMs), ...(error ? { error } : {}) };
}

/** The largest FP32 size that is fast enough on the CPU, or else the smallest size. */
export function longRunConfig(measurements: readonly Measurement[]): Config {
  const fast = measurements.filter(
    ({ config, frame }) =>
      config.accelerator === 'wasm' &&
      config.precision === 'fp32' &&
      frame !== undefined &&
      frame.median <= TARGET_MS,
  );
  const size = Math.max(SIZES[0], ...fast.map(({ config }) => config.size)) as Config['size'];
  return { size, precision: 'fp32', accelerator: 'wasm' };
}

/** Measures everything, keeps the CPU busy for a few minutes, then measures the CPU again. */
export async function runBench(
  env: Environment,
  settings: Settings,
  onProgress: (progress: Progress) => void,
): Promise<{ measurements: Measurement[]; longRun: LongRun }> {
  const configs = (accelerator: Accelerator) =>
    PRECISIONS.flatMap((precision) => SIZES.map((size) => ({ size, precision, accelerator })));
  const cpu = configs('wasm');
  const cold = env.webgpu ? [...cpu, ...configs('webgpu')] : cpu;
  const steps = cold.length + 1 + cpu.length;
  let step = 0;
  const next = (label: string) => onProgress({ step: (step += 1), steps, label });

  const measurements: Measurement[] = [];
  for (const config of cold) {
    next(describeConfig(config));
    measurements.push(await measure(env, settings, config, 'cold'));
  }
  const long = longRunConfig(measurements);
  next(`Long run, ${describeConfig(long)}`);
  const longRun = await runLong(env, settings, long);
  for (const config of cpu) {
    next(`${describeConfig(config)}, warm phone`);
    measurements.push(await measure(env, settings, config, 'hot'));
  }
  return { measurements, longRun };
}
