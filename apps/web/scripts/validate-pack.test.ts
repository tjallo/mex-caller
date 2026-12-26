import { describe, expect, it } from 'vitest';
import { CALL_KEYS } from '../src/lib/scoring/score';
import { validatePack } from './validate-pack';

const manifest = JSON.stringify({
  id: 'test',
  name: 'Test',
  language: 'en',
  license: 'CC0-1.0',
  calls: Object.fromEntries(CALL_KEYS.map((key) => [key, [`${key}.mp3`]])),
});
const files = ['manifest.json', 'SOURCE.md', ...CALL_KEYS.map((key) => `${key}.mp3`)];

describe('validatePack', () => {
  it('accepts a complete folder', () => {
    expect(validatePack('test', manifest, files)).toEqual([]);
  });

  it('reports missing and unknown files', () => {
    const changed = [...files.filter((f) => f !== '21.mp3'), 'extra.mp3'];
    expect(validatePack('test', manifest, changed)).toEqual([
      'missing file: 21.mp3',
      'unknown file: extra.mp3',
    ]);
  });

  it('reports a missing source note and a wrong id', () => {
    const changed = files.filter((f) => f !== 'SOURCE.md');
    expect(validatePack('other', manifest, changed)).toEqual([
      'id "test" differs from the folder name',
      'missing SOURCE.md',
    ]);
  });

  it('reports an unreadable manifest', () => {
    expect(validatePack('test', null, [])).toEqual(['missing manifest.json']);
    expect(validatePack('test', '{', [])).toEqual(['manifest.json is not valid JSON']);
  });
});
