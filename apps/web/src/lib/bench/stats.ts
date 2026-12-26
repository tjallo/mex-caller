export interface Summary {
  count: number;
  median: number;
  slowest: number;
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] as number;
  return sorted.length % 2 === 1 ? upper : ((sorted[middle - 1] as number) + upper) / 2;
}

export function summarize(values: readonly number[]): Summary {
  return { count: values.length, median: median(values), slowest: Math.max(...values) };
}

export interface Sample {
  /** Time since the start of the run. */
  atMs: number;
  frameMs: number;
}

/** One summary per period of a long run, to show slowdown from heat. Skips empty periods. */
export function byPeriod(samples: readonly Sample[], periodMs: number) {
  const periods = new Map<number, number[]>();
  for (const { atMs, frameMs } of samples) {
    const index = Math.floor(atMs / periodMs);
    periods.set(index, [...(periods.get(index) ?? []), frameMs]);
  }
  return [...periods].map(([index, values]) => ({
    fromMs: index * periodMs,
    ...summarize(values),
  }));
}
