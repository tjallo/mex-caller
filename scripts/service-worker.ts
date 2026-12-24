import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');

/** The service worker for a finished build: the list of all files and their hashes, then the code. */
export function serviceWorker(folder: string, code: string): string {
  const paths = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== 'sw.js')
    .map((entry) => join(entry.parentPath, entry.name).slice(join(folder, '/').length))
    .sort();
  const files = Object.fromEntries(
    paths.map((path) => [path, sha256(readFileSync(join(folder, path)))]),
  );
  const version = sha256(JSON.stringify(files) + code).slice(0, 16);
  return `const VERSION = '${version}';\nconst FILES = ${JSON.stringify(files)};\n${code}`;
}

/** Writes `sw.js` after the build. The dev server has none. */
export function serviceWorkerPlugin(): Plugin {
  let folder = '';
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(config) {
      folder = config.build.outDir;
    },
    closeBundle() {
      writeFileSync(
        join(folder, 'sw.js'),
        serviceWorker(folder, readFileSync('src/sw.js', 'utf8')),
      );
    },
  };
}
