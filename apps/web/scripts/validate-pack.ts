import { parseManifest } from '../src/lib/audio/pack.ts';

/** All problems with one pack folder, given its manifest text and file names. */
export function validatePack(folder: string, manifest: string | null, files: string[]): string[] {
  if (manifest === null) return ['missing manifest.json'];

  let data: unknown;
  try {
    data = JSON.parse(manifest);
  } catch {
    return ['manifest.json is not valid JSON'];
  }

  const result = parseManifest(data);
  if ('errors' in result) return result.errors;

  const clips = Object.values(result.pack.calls).flat();
  const known = new Set([...clips, 'manifest.json', 'SOURCE.md']);

  return [
    ...(result.pack.id === folder ? [] : [`id "${result.pack.id}" differs from the folder name`]),
    ...(files.includes('SOURCE.md') ? [] : ['missing SOURCE.md']),
    ...clips.filter((clip) => !files.includes(clip)).map((clip) => `missing file: ${clip}`),
    ...files.filter((file) => !known.has(file)).map((file) => `unknown file: ${file}`),
  ];
}
