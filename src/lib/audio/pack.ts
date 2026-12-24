/** Sound pack format: validation shared by the app and the validation script. */
import { CALL_KEYS, type CallKey } from '../scoring/score.ts';

export interface SoundPack {
  id: string;
  name: string;
  language: string;
  license: string;
  calls: Record<CallKey, string[]>;
}

export type ParseResult = { pack: SoundPack } | { errors: string[] };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

/** Clip names are plain file names inside the pack folder. */
const isClipName = (value: unknown) => isText(value) && !/[/\\?#:]/.test(value);

export function parseManifest(data: unknown): ParseResult {
  if (!isRecord(data)) return { errors: ['manifest is not an object'] };

  const errors: string[] = [];
  for (const field of ['id', 'name', 'language', 'license']) {
    if (!isText(data[field])) errors.push(`missing field: ${field}`);
  }

  const calls = data.calls;
  if (!isRecord(calls)) return { errors: [...errors, 'missing field: calls'] };

  for (const key of CALL_KEYS) {
    const clips = calls[key];
    if (!Array.isArray(clips) || clips.length === 0) errors.push(`missing call: ${key}`);
    else if (!clips.every(isClipName)) errors.push(`bad clip name in call: ${key}`);
  }
  for (const key of Object.keys(calls)) {
    if (!(CALL_KEYS as readonly string[]).includes(key)) errors.push(`unknown call: ${key}`);
  }

  return errors.length > 0 ? { errors } : { pack: data as unknown as SoundPack };
}
