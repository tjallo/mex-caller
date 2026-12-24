import { describe, expect, it } from 'vitest';
import { APP_NAME, APP_VERSION } from './appInfo';

describe('app info', () => {
  it('names the app after the repository', () => {
    expect(APP_NAME).toBe('mex-caller');
  });

  it('has a release version', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
