// Prints the changelog section for a release tag, and fails when the release is not ready.
// Usage: node scripts/release-notes.ts <tag>
import { readFileSync } from 'node:fs';

/** The text under `## [version]`, or null when that section is missing or empty. */
export function changelogSection(changelog: string, version: string): string | null {
  const lines = changelog.split(/\r?\n/);
  const start = lines.findIndex((line) => line.startsWith(`## [${version}]`));
  if (start === -1) return null;
  const length = lines.slice(start + 1).findIndex((line) => line.startsWith('## '));
  const end = length === -1 ? lines.length : start + 1 + length;
  return (
    lines
      .slice(start + 1, end)
      .join('\n')
      .trim() || null
  );
}

export function releaseNotes(tag: string, packageVersion: string, changelog: string): string {
  if (tag !== packageVersion) {
    throw new Error(`Tag ${tag} does not match version ${packageVersion} in package.json.`);
  }
  const notes = changelogSection(changelog, tag);
  if (notes === null) throw new Error(`CHANGELOG.md has no text under "## [${tag}]".`);
  return notes;
}

if (import.meta.main) {
  const root = new URL('../', import.meta.url);
  const { version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as {
    version: string;
  };
  try {
    const changelog = readFileSync(new URL('CHANGELOG.md', root), 'utf8');
    console.log(releaseNotes(process.argv[2] ?? '', version, changelog));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
