/** Checks every sound pack under static/sounds: all 21 calls, no unknown calls or files. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { validatePack } from './validate-pack.ts';

const root = process.argv[2] ?? 'static/sounds';
const packs = readdirSync(root).filter((name) => statSync(join(root, name)).isDirectory());
let failed = packs.length === 0;
if (failed) console.error(`No sound packs in ${root}`);

for (const name of packs) {
  const dir = join(root, name);
  const manifestPath = join(dir, 'manifest.json');
  const manifest = existsSync(manifestPath) ? readFileSync(manifestPath, 'utf8') : null;
  const errors = validatePack(name, manifest, readdirSync(dir));

  for (const error of errors) console.error(`${name}: ${error}`);
  if (errors.length > 0) failed = true;
  else console.log(`${name}: ok`);
}

const listed = (JSON.parse(readFileSync(join(root, 'packs.json'), 'utf8')) as { id: string }[]).map(
  (pack) => pack.id,
);
if (listed.toSorted().join() !== packs.toSorted().join()) {
  console.error(`packs.json lists "${listed.join()}", but the folders are "${packs.join()}"`);
  failed = true;
}

process.exit(failed ? 1 : 0);
