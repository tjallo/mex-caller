/** Turns a folder of recordings into a sound pack. See docs/guides/own-voice.md. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, parse } from 'node:path';
import { sortRecordings } from './recordings.ts';

const [folder, id, name, language, license] = process.argv.slice(2);
if (!folder || !id || !name || !language || !license) {
  console.error(
    'Usage: node apps/web/scripts/import-recordings.ts FOLDER ID NAME LANGUAGE LICENCE',
  );
  process.exit(1);
}
const sounds = join(import.meta.dirname, '../static/sounds');
const target = join(sounds, id);
const { calls, errors } = sortRecordings(readdirSync(folder));
if (!/^[a-z0-9-]+$/.test(id)) errors.push('the id may only have small letters, digits and dashes');
else if (existsSync(target))
  errors.push(`${target} already exists: remove it or choose another id`);
if (errors.length > 0) {
  for (const error of errors) console.error(error);
  process.exit(1);
}

// Cuts the silence before and after, and makes every call equally loud.
const cut = 'silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.02';
const filters = [cut, 'areverse', cut, 'areverse', 'loudnorm=I=-14:TP=-1:LRA=7'].join(',');

mkdirSync(target, { recursive: true });
const clips = Object.entries(calls).map(([key, files]) => [
  key,
  files.map((file) => {
    const clip = `${parse(file).name}.mp3`;
    const output = ['-ac', '1', '-ar', '44100', '-b:a', '96k', '-map_metadata', '-1'];
    execFileSync(
      'ffmpeg',
      ['-v', 'error', '-i', join(folder, file), '-af', filters, ...output, join(target, clip)],
      { stdio: 'inherit' },
    );
    return clip;
  }),
]);
const manifest = { id, name, language, license, calls: Object.fromEntries(clips) };
writeFileSync(join(target, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
writeFileSync(join(target, 'SOURCE.md'), `# ${name}\n\nRecorded by: TODO\n\nLicence: ${license}\n`);

const list = join(sounds, 'packs.json');
const packs = JSON.parse(readFileSync(list, 'utf8')) as { id: string; name: string }[];
writeFileSync(list, `${JSON.stringify([...packs, { id, name }], null, 2)}\n`);
console.log(`Made ${target}. Now write in ${join(target, 'SOURCE.md')} whose voice it is.`);
