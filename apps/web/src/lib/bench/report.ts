import { describeConfig, type LongRun, type Measurement } from './run.ts';

export interface Report {
  version: string;
  userAgent: string;
  cores: number;
  isolated: boolean;
  webgpu: boolean;
  /** The page was in the background at some point, which slows or pauses the test. */
  interrupted: boolean;
  quick: boolean;
  measurements: Measurement[];
  longRun: LongRun;
}

const ms = (value: number) => `${Math.round(value)} ms`;

export function measurementLine({ config, frame, model, note }: Measurement): string {
  const parts =
    frame && model ? [`median ${ms(frame.median)}`, `slowest ${ms(frame.slowest)}`] : [];
  if (model && frame) parts.push(`model only ${ms(model.median)}`, `${frame.count} frames`);
  if (note) parts.push(note);
  return `${describeConfig(config)}: ${parts.join(', ')}`;
}

/** Plain text, to paste in a chat. */
export function reportText(report: Report): string {
  const section = (phase: Measurement['phase']) =>
    report.measurements.filter((each) => each.phase === phase).map(measurementLine);
  const { longRun } = report;
  return [
    `mex-caller ${report.version} speed test${report.quick ? ' (QUICK, not valid)' : ''}`,
    report.userAgent,
    `cores ${report.cores}, isolated ${report.isolated ? 'yes' : 'no'}, WebGPU ${report.webgpu ? 'yes' : 'no'}`,
    ...(report.interrupted ? ['WARNING: the page was in the background during the test'] : []),
    '',
    'Before the long run',
    ...section('cold'),
    '',
    `Long run, ${describeConfig(longRun.config)}`,
    ...longRun.periods.map(
      (each) =>
        `from ${Math.round(each.fromMs / 1000)} s: median ${ms(each.median)}, slowest ${ms(each.slowest)}`,
    ),
    ...(longRun.error ? [`failed: ${longRun.error}`] : []),
    '',
    'After the long run',
    ...section('hot'),
  ].join('\n');
}
