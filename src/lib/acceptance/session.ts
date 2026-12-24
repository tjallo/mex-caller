/** The acceptance test: 100 real throws, of which 95 must be called correctly. */

export const THROWS = 100;
export const NEEDED = 95;
/** A call that starts later than this after the dice lie still counts as wrong. */
export const MAX_DELAY_MS = 1000;

export type Outcome = 'right' | 'wrong' | 'missed' | 'repeat';

export interface Entry {
  outcome: Outcome;
  /** What was called, for example "54". Null when nothing was. */
  called: string | null;
  delayMs: number | null;
}

export const isRight = ({ outcome, delayMs }: Entry): boolean =>
  outcome === 'right' && (delayMs === null || delayMs <= MAX_DELAY_MS);

export const isFull = (entries: readonly Entry[]): boolean => entries.length >= THROWS;

/** Every call counts as right until the user says otherwise. */
export const addCall = (entries: readonly Entry[], called: string, delayMs: number): Entry[] =>
  isFull(entries) ? [...entries] : [...entries, { outcome: 'right', called, delayMs }];

/** The last call was not what the dice showed. */
export const markWrong = (entries: readonly Entry[]): Entry[] =>
  entries.map((entry, index) =>
    index === entries.length - 1 && entry.outcome === 'right'
      ? { ...entry, outcome: 'wrong' }
      : entry,
  );

/** A throw got no call, or a "?". */
export const addMissed = (entries: readonly Entry[]): Entry[] =>
  isFull(entries) ? [...entries] : [...entries, { outcome: 'missed', called: null, delayMs: null }];

/** The last call belonged to the throw before it, which therefore counts as wrong. */
export const markRepeat = (entries: readonly Entry[]): Entry[] =>
  entries.length < 2
    ? [...entries]
    : entries
        .slice(0, -1)
        .map((entry, index, all) =>
          index === all.length - 1 ? { ...entry, outcome: 'repeat' } : entry,
        );

export function summarize(entries: readonly Entry[]) {
  const count = (outcome: Outcome) => entries.filter((each) => each.outcome === outcome).length;
  const right = entries.filter(isRight).length;
  const delays = entries.flatMap(({ delayMs }) => delayMs ?? []).sort((a, b) => a - b);
  return {
    throws: entries.length,
    right,
    wrong: count('wrong'),
    missed: count('missed'),
    repeat: count('repeat'),
    late: count('right') - right,
    medianDelayMs: delays[Math.floor(delays.length / 2)] ?? null,
    slowestDelayMs: delays.at(-1) ?? null,
    passed: isFull(entries) && right >= NEEDED,
  };
}

const ms = (value: number | null) => (value === null ? '-' : `${Math.round(value)} ms`);

/** Plain text, to paste in a chat. */
export function reportText(
  entries: readonly Entry[],
  about: { version: string; userAgent: string; device: string },
): string {
  const sum = summarize(entries);
  const verdict = isFull(entries) ? (sum.passed ? 'PASSED' : 'NOT PASSED') : 'not finished';
  return [
    `mex-caller ${about.version} acceptance test: ${verdict}`,
    about.userAgent,
    `reads with ${about.device}`,
    '',
    `right ${sum.right} of ${sum.throws} throws (needs ${NEEDED} of ${THROWS})`,
    `wrong score ${sum.wrong}, missed or "?" ${sum.missed}, called twice ${sum.repeat}, too late ${sum.late}`,
    `delay: median ${ms(sum.medianDelayMs)}, slowest ${ms(sum.slowestDelayMs)}`,
    '',
    ...entries.flatMap((entry, index) =>
      isRight(entry)
        ? []
        : [
            `throw ${index + 1}: ${entry.outcome === 'right' ? 'late' : entry.outcome}, called ${entry.called ?? 'nothing'}, ${ms(entry.delayMs)}`,
          ],
    ),
  ]
    .join('\n')
    .trimEnd();
}
