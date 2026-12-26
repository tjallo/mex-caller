/** Keeps the documentation in step with the code. */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parseManifest } from '../apps/web/src/lib/audio/pack.ts';
import { CALL_KEYS } from '../apps/web/src/lib/scoring/score.ts';

const read = (page: string) => readFileSync(`docs/${page}.md`, 'utf8');
/** The part under one heading, up to the next heading of the same level. */
const section = (page: string, heading: string) =>
  read(page).split(`\n## ${heading}\n`)[1]?.split('\n## ')[0] ?? '';
const codes = (text: string) => [...text.matchAll(/`(\d+)`/g)].map((match) => match[1]);
const sorted = (keys: readonly unknown[]) => keys.map(String).toSorted();

it('lists all 21 calls', () => {
  expect(sorted(codes(section('reference/sound-packs', 'The 21 calls')))).toEqual(
    sorted(CALL_KEYS),
  );
  expect(sorted(codes(section('guides/own-voice', 'File names')))).toEqual(sorted(CALL_KEYS));
});

it('shows a manifest that is right, apart from the calls that were left out', () => {
  const json = /```json\n([\s\S]+?)```/.exec(read('reference/sound-packs'))?.[1] ?? '';
  const result = parseManifest(JSON.parse(json));
  const errors = 'errors' in result ? result.errors : [];
  expect(errors.length).toBe(CALL_KEYS.length - 2);
  expect(errors.every((error) => error.startsWith('missing call'))).toBe(true);
});

it('names npm scripts that exist', () => {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8')) as {
    scripts: Record<string, string>;
  };
  const table = section('guides/develop', 'Commands');
  const names = [...table.matchAll(/`npm run ([\w:]+)`/g)].map((match) => match[1] ?? '');
  expect(names.length).toBeGreaterThan(3);
  for (const name of names) expect(scripts).toHaveProperty([name]);
});
