/**
 * Decides when a throw counts, so every throw is called exactly once. Pure: time comes from the
 * readings. A kept die stays on the table, so it never waits for an empty table.
 */
import type { Box, Die } from '../detector/types.ts';
import type { Face } from '../scoring/score.ts';
import { THROW_CONFIG, type ThrowConfig } from './config.ts';

export interface Observation {
  timeMs: number;
  dice: readonly Die[];
}

export type ThrowEvent =
  /** `stillSinceMs` is when both dice came to rest, to measure the delay of a call. */
  | { type: 'settled'; faces: [Face, Face]; timeMs: number; stillSinceMs: number }
  /** The dice were covered, but it was not a new throw. The last score still counts. */
  | { type: 'unchanged' }
  | { type: 'unsure' }
  | { type: 'tooManyDice' };

export type ThrowState = 'watching' | 'called' | 'checking';

type Pair = [Die, Die];

/** Dice that have not moved since `since`. */
interface Still {
  dice: readonly Die[];
  since: number;
  /** When the current clear reading began, and how often it was seen. */
  sureSince: number;
  sureReadings: number;
  faces: readonly Face[];
  lastSeen: number;
  reportedUnsure: boolean;
}

/** A die of the throw that was called. */
interface Remembered {
  /** What the model read, or null when the owner filled in a throw that it could not read. */
  read: Face | null;
  box: Box;
  missingSince: number | null;
  lifted: boolean;
}

/** The distance between two dice in die widths. Works for any shape of frame. */
export function distance(a: Box, b: Box): number {
  const dx = (a.x + a.w / 2 - b.x - b.w / 2) / ((a.w + b.w) / 2);
  const dy = (a.y + a.h / 2 - b.y - b.h / 2) / ((a.h + b.h) / 2);
  return Math.hypot(dx, dy);
}

/** Finds for every box its own die, the nearest first. Null when none is within `limit`. */
export function match(boxes: readonly Box[], dice: readonly Die[], limit: number): (Die | null)[] {
  const result: (Die | null)[] = boxes.map(() => null);
  const pairs = boxes
    .flatMap((box, index) => dice.map((die) => ({ index, die, far: distance(box, die.box) })))
    .filter(({ far }) => far <= limit)
    .sort((a, b) => a.far - b.far);
  const used = new Set<Die>();
  for (const { index, die } of pairs) {
    if (result[index] || used.has(die)) continue;
    result[index] = die;
    used.add(die);
  }
  return result;
}

export class ThrowDetector {
  private readonly config: ThrowConfig;
  private current: ThrowState = 'watching';
  private still: Still | null = null;
  private remembered: Remembered[] = [];
  private bothMissingSince: number | null = null;
  private cleared = false;
  private manySince: number | null = null;
  private reportedMany = false;

  constructor(config: Partial<ThrowConfig> = {}) {
    this.config = { ...THROW_CONFIG, ...config };
  }

  get state(): ThrowState {
    return this.current;
  }

  /** Handles one reading. Returns what the app should show or shout, if anything. */
  observe({ timeMs, dice }: Observation): ThrowEvent | null {
    const tooMany = this.countDice(dice, timeMs);
    if (this.current !== 'watching') this.follow(dice, timeMs);
    if (this.current === 'called') return tooMany;
    return tooMany ?? this.watch(dice, timeMs);
  }

  /**
   * The owner filled in the score by hand. If the dice on the table were not called yet, they count
   * as called from now on. A later comparison still uses what the model read.
   */
  accept(): void {
    if (this.current !== 'watching' || this.still?.dice.length !== 2) return;
    this.remember(this.still.dice as Pair, [null, null]);
  }

  private countDice(dice: readonly Die[], timeMs: number): ThrowEvent | null {
    if (dice.length <= 2) {
      this.manySince = null;
      this.reportedMany = false;
      return null;
    }
    this.manySince ??= timeMs;
    if (this.reportedMany || timeMs - this.manySince < this.config.STILL_MS) return null;
    this.reportedMany = true;
    return { type: 'tooManyDice' };
  }

  /** Follows the called dice, and notices when one is lifted or covered. */
  private follow(dice: readonly Die[], timeMs: number): void {
    // A lifted die keeps its old place: what turns up there later may be a new throw.
    const inPlace = this.remembered.filter((die) => !die.lifted);
    const found = match(
      inPlace.map((die) => die.box),
      dice,
      this.config.MAX_STEP,
    );
    inPlace.forEach((die, index) => {
      const seen = found[index];
      if (seen) {
        die.box = seen.box; // also after a nudge
        die.missingSince = null;
        return;
      }
      die.missingSince ??= timeMs;
      if (timeMs - die.missingSince >= this.config.LIFTED_MS) die.lifted = true;
    });

    if (this.current === 'called' && this.remembered.some((die) => die.lifted)) {
      this.current = 'checking';
      this.still = null;
    }
    this.checkCleared(dice, timeMs);
  }

  private checkCleared(dice: readonly Die[], timeMs: number): void {
    if (dice.length > 0) {
      this.bothMissingSince = null;
      return;
    }
    this.bothMissingSince ??= timeMs;
    if (timeMs - this.bothMissingSince >= this.config.CLEARED_MS) this.cleared = true;
  }

  /** Waits for two dice that lie still and are read clearly. */
  private watch(dice: readonly Die[], timeMs: number): ThrowEvent | null {
    const still = this.updateStill(dice, timeMs);
    if (still?.dice.length !== 2) return null;

    const { STILL_MS, MIN_READINGS, UNSURE_MS } = this.config;
    if (still.sureReadings >= MIN_READINGS && timeMs - still.sureSince >= STILL_MS) {
      const faces = still.faces as [Face, Face];
      const isNew = this.current === 'watching' || this.isNewThrow(still.dice as Pair, faces);
      this.remember(still.dice as Pair, faces);
      if (!isNew) return { type: 'unchanged' };
      return { type: 'settled', faces, timeMs, stillSinceMs: still.since };
    }
    if (!still.reportedUnsure && timeMs - still.since >= UNSURE_MS) {
      still.reportedUnsure = true;
      return { type: 'unsure' };
    }
    return null;
  }

  private updateStill(dice: readonly Die[], timeMs: number): Still | null {
    const { STILL_TOLERANCE, MIN_CONFIDENCE, LIFTED_MS, MAX_GAP_MS } = this.config;
    const still = this.still;
    const gap = still ? timeMs - still.lastSeen : 0;

    // The model may miss a die for a moment. Such a reading doesn't count for or against.
    if (still && dice.length < still.dice.length && gap < LIFTED_MS) return null;

    const same =
      still && gap < MAX_GAP_MS && dice.length === still.dice.length
        ? match(
            still.dice.map((die) => die.box),
            dice,
            STILL_TOLERANCE,
          )
        : [];
    const found = same.filter((die) => die !== null);
    if (!still || found.length === 0 || found.length < still.dice.length) {
      this.still = this.startStill(dice, timeMs);
      return this.still;
    }

    still.lastSeen = timeMs;
    const sure = found.every((die) => die.confidence >= MIN_CONFIDENCE);
    const sameFaces = found.every((die, index) => die.face === still.faces[index]);
    if (!sure) still.sureReadings = 0;
    else if (sameFaces && still.sureReadings > 0) still.sureReadings += 1;
    else {
      still.sureSince = timeMs;
      still.sureReadings = 1;
    }
    still.faces = found.map((die) => die.face);
    return still;
  }

  private startStill(dice: readonly Die[], timeMs: number): Still | null {
    if (dice.length === 0) return null;
    const sure = dice.every((die) => die.confidence >= this.config.MIN_CONFIDENCE);
    return {
      dice,
      since: timeMs,
      sureSince: timeMs,
      sureReadings: sure ? 1 : 0,
      faces: dice.map((die) => die.face),
      lastSeen: timeMs,
      reportedUnsure: false,
    };
  }

  private isNewThrow(dice: Pair, faces: readonly Face[]): boolean {
    if (this.cleared) return true;
    const boxes = this.remembered.map((die) => die.box);
    return match(boxes, dice, this.config.MOVED).some((die, index) => {
      const read = this.remembered[index]?.read;
      if (!die) return true; // nothing lies there any more, so a die moved
      return read !== null && faces[dice.indexOf(die)] !== read;
    });
  }

  private remember(dice: Pair, faces: readonly (Face | null)[]): void {
    this.remembered = dice.map(({ box }, index) => ({
      read: faces[index] ?? null,
      box,
      missingSince: null,
      lifted: false,
    }));
    this.current = 'called';
    this.still = null;
    this.bothMissingSince = null;
    this.cleared = false;
  }
}
