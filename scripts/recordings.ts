import { parse } from 'node:path';
import { CALL_KEYS, type CallKey } from '../src/lib/scoring/score.ts';

export interface Recordings {
  /** The recorded files for each call, in the order of their takes. */
  calls: Record<CallKey, string[]>;
  errors: string[];
}

/** Sorts files named like "54-a.m4a" by call. Hidden files are ignored. */
export function sortRecordings(files: readonly string[]): Recordings {
  const calls = Object.fromEntries(
    CALL_KEYS.map((key) => [key, [] as string[]]),
  ) as Recordings['calls'];
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const file of [...files].sort()) {
    if (file.startsWith('.')) continue;
    const { name } = parse(file);
    const [, key, take] = /^(\d+)-([a-z])$/.exec(name) ?? [];
    if (!key || !take || !(CALL_KEYS as readonly string[]).includes(key)) {
      errors.push(`unknown file: ${file}`);
    } else if (seen.has(name)) errors.push(`two files for ${name}`);
    else calls[key as CallKey].push(file);
    seen.add(name);
  }
  for (const key of CALL_KEYS) if (calls[key].length === 0) errors.push(`missing call: ${key}`);
  return { calls, errors };
}
