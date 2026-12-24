import { expect, it } from 'vitest';
import { CALL_KEYS } from '../src/lib/scoring/score.ts';
import { sortRecordings } from './recordings.ts';

const all = CALL_KEYS.map((key) => `${key}-a.m4a`);

it('sorts the takes of every call', () => {
  const { calls, errors } = sortRecordings(['54-b.wav', ...all, '.DS_Store']);
  expect(errors).toEqual([]);
  expect(calls['54']).toEqual(['54-a.m4a', '54-b.wav']);
  expect(calls['21']).toEqual(['21-a.m4a']);
});

it('reports missing, unknown and double files', () => {
  const { errors } = sortRecordings([...all.slice(1), '55-a.m4a', 'notes.txt', '65-a.wav']);
  expect(errors).toHaveLength(4);
  expect(errors).toContain('unknown file: 55-a.m4a');
  expect(errors).toContain('unknown file: notes.txt');
  expect(errors).toContain('two files for 65-a');
  expect(errors).toContain(`missing call: ${CALL_KEYS[0]}`);
});
