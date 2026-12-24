import { describe, expect, it } from 'vitest';
import { CALL_KEYS } from '../scoring/score';
import { parseManifest } from './pack';

const manifest = () => ({
  id: 'test',
  name: 'Test',
  language: 'en',
  license: 'CC0-1.0',
  calls: Object.fromEntries(CALL_KEYS.map((key) => [key, [`${key}.mp3`]])) as Record<
    string,
    unknown
  >,
});

const errorsOf = (data: unknown) => {
  const result = parseManifest(data);
  return 'errors' in result ? result.errors : [];
};

describe('parseManifest', () => {
  it('accepts a complete pack', () => {
    expect(parseManifest(manifest())).toHaveProperty('pack');
  });

  it('reports missing calls, including empty ones', () => {
    const data = manifest();
    delete data.calls['21'];
    data.calls['600'] = [];
    expect(errorsOf(data)).toEqual(['missing call: 21', 'missing call: 600']);
  });

  it('reports unknown calls', () => {
    const data = manifest();
    data.calls['12'] = ['12.mp3'];
    expect(errorsOf(data)).toEqual(['unknown call: 12']);
  });

  it('rejects clip names that leave the pack folder', () => {
    const data = manifest();
    data.calls['54'] = ['../54.mp3'];
    expect(errorsOf(data)).toEqual(['bad clip name in call: 54']);
  });

  it('reports missing fields and a manifest of the wrong shape', () => {
    expect(errorsOf({ ...manifest(), license: '' })).toEqual(['missing field: license']);
    expect(errorsOf(null)).toEqual(['manifest is not an object']);
    expect(errorsOf({})).toContain('missing field: calls');
  });
});
