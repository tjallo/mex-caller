/** Pure scoring rules, see RULES.md. */

export type Face = 1 | 2 | 3 | 4 | 5 | 6;
export type Kind = 'mex' | 'double' | 'normal' | 'stuck' | 'point';

export const FACES: readonly Face[] = [1, 2, 3, 4, 5, 6];

export const CALL_KEYS = [
  '21', '31', '32', '41', '42', '43', '51', '52', '53', '54', '61', '62', '63', '64', '65',
  '100', '200', '300', '400', '500', '600',
] as const; // prettier-ignore

export type CallKey = (typeof CALL_KEYS)[number];

export interface Score {
  key: CallKey;
  kind: Kind;
  /** Higher beats lower. Null for point, which has no score. */
  rank: number | null;
}

export function score(a: Face, b: Face): Score {
  const high = Math.max(a, b);
  const low = Math.min(a, b);

  if (high === low) {
    return { key: `${high * 100}` as CallKey, kind: 'double', rank: high * 100 };
  }

  const value = high * 10 + low;
  const key = `${value}` as CallKey;

  if (value === 21) return { key, kind: 'mex', rank: 1000 };
  if (value === 31) return { key, kind: 'point', rank: null };
  if (value === 32) return { key, kind: 'stuck', rank: value };
  return { key, kind: 'normal', rank: value };
}
