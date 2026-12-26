import type { Accelerator } from '../detector/protocol.ts';
import { byPeriod, summarize, type Sample, type Summary } from './stats.ts';

export const SIZES = [416, 640] as const;
/** Slower than this misses T3: five readings per second. */
export const TARGET_MS = 200;

export interface Config {
  size: (typeof SIZES)[number];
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

export const describeConfig = ({ size, accelerator }: Config) =>
  `${size} px ${accelerator === 'wasm' ? 'CPU' : 'GPU'}`;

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

/** What the app would use: the largest size that is fast enough, on the GPU if that works. */
export function longRunConfig(measurements: readonly Measurement[]): Config {
  const fast = measurements
    .filter(({ frame, note }) => frame !== undefined && !note && frame.median <= TARGET_MS)
    .map(({ config }) => config)
    .sort((a, b) => b.size - a.size);
  const find = (accelerator: Accelerator) => fast.find((each) => each.accelerator === accelerator);
  return find('webgpu') ?? find('wasm') ?? { size: SIZES[0], accelerator: 'wasm' };
}

/** Measures everything, runs one model for a few minutes, then measures everything again. */
export async function runBench(
  env: Environment,
  settings: Settings,
  onProgress: (progress: Progress) => void,
): Promise<{ measurements: Measurement[]; longRun: LongRun }> {
  const configs = (accelerator: Accelerator) => SIZES.map((size) => ({ size, accelerator }));
  const all = [...configs('wasm'), ...(env.webgpu ? configs('webgpu') : [])];
  const steps = 2 * all.length + 1;
  let step = 0;
  const next = (label: string) => onProgress({ step: (step += 1), steps, label });

  const measurements: Measurement[] = [];
  for (const config of all) {
    next(describeConfig(config));
    measurements.push(await measure(env, settings, config, 'cold'));
  }
  const long = longRunConfig(measurements);
  next(`Long run, ${describeConfig(long)}`);
  const longRun = await runLong(env, settings, long);
  for (const config of all) {
    next(`${describeConfig(config)}, warm phone`);
    measurements.push(await measure(env, settings, config, 'hot'));
  }
  return { measurements, longRun };
}
