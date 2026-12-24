/** Tuning values for the throw detector. Distances are in die widths. */
export const THROW_CONFIG = {
  /** How long dice must lie still. */
  STILL_MS: 500,
  /** Readings needed in that time. */
  MIN_READINGS: 3,
  /** Lowest accepted certainty per die. */
  MIN_CONFIDENCE: 0.6,
  /** Allowed movement of a die that lies still. */
  STILL_TOLERANCE: 0.15,
  /** Missing this long means lifted or covered. */
  LIFTED_MS: 300,
  /** Moved this far means rethrown. */
  MOVED: 0.5,
  /** Both dice gone this long means a new throw. */
  CLEARED_MS: 1000,
  /** Two still dice without a clear reading for this long: show "?". */
  UNSURE_MS: 1500,
  /** A die in view moves at most this far between two readings; further is another die. */
  MAX_STEP: 1,
  /** After a pause this long between readings, dice must lie still anew. */
  MAX_GAP_MS: 1000,
};

export type ThrowConfig = typeof THROW_CONFIG;
