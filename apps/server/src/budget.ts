/** Limits how fast one phone may send. The time is an argument, so tests don't have to wait. */
export class Budget {
  private left: number;
  private at: number;
  private readonly burst: number;
  private readonly perSecond: number;

  constructor(burst: number, perSecond: number, nowMs: number) {
    this.burst = burst;
    this.perSecond = perSecond;
    this.left = burst;
    this.at = nowMs;
  }

  /** Whether one more message is allowed. */
  spend(nowMs: number): boolean {
    this.left = Math.min(this.burst, this.left + ((nowMs - this.at) / 1000) * this.perSecond);
    this.at = nowMs;
    if (this.left < 1) return false;
    this.left -= 1;
    return true;
  }
}
