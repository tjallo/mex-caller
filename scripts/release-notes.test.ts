import { describe, expect, it } from 'vitest';
import { changelogSection, releaseNotes } from './release-notes.ts';

const CHANGELOG = `# Changelog

## [Unreleased]

## [0.1.0] - 2027-01-02

### Added

- Something new.

## [0.0.1] - 2026-12-24

- First release.
`;

describe('changelogSection', () => {
  it('returns only the text of the asked version', () => {
    expect(changelogSection(CHANGELOG, '0.1.0')).toBe('### Added\n\n- Something new.');
  });

  it('reads the last section to the end of the file', () => {
    expect(changelogSection(CHANGELOG, '0.0.1')).toBe('- First release.');
  });

  it('returns null for a missing or empty section', () => {
    expect(changelogSection(CHANGELOG, '0.0.2')).toBeNull();
    expect(changelogSection(CHANGELOG, 'Unreleased')).toBeNull();
  });
});

describe('releaseNotes', () => {
  it('gives the notes when the tag matches the package version', () => {
    expect(releaseNotes('0.0.1', '0.0.1', CHANGELOG)).toBe('- First release.');
  });

  it('refuses a tag that differs from the package version', () => {
    expect(() => releaseNotes('0.1.0', '0.0.1', CHANGELOG)).toThrow('does not match');
  });

  it('refuses a version without a changelog section', () => {
    expect(() => releaseNotes('0.0.2', '0.0.2', CHANGELOG)).toThrow('has no text');
  });
});
