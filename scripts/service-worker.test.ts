import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { serviceWorker } from './service-worker.ts';

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'mex-sw-'));
  mkdirSync(join(folder, 'assets'));
  writeFileSync(join(folder, 'index.html'), 'page');
  writeFileSync(join(folder, 'assets/app.js'), 'code');
});
afterEach(() => rmSync(folder, { recursive: true }));

const versionOf = (text: string) => /VERSION = '(\w+)'/.exec(text)?.[1];

it('lists every file except itself', () => {
  writeFileSync(join(folder, 'sw.js'), 'old');
  const text = serviceWorker(folder, 'rest();');
  const files = JSON.parse(/FILES = (.*);/.exec(text)?.[1] ?? '') as Record<string, string>;
  expect(Object.keys(files)).toEqual(['assets/app.js', 'index.html']);
  expect(text).toContain('rest();');
});

it('gets a new version only when something changes', () => {
  const before = serviceWorker(folder, '');
  expect(serviceWorker(folder, '')).toBe(before);
  writeFileSync(join(folder, 'index.html'), 'new page');
  expect(versionOf(serviceWorker(folder, ''))).not.toBe(versionOf(before));
});
