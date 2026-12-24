import { describe, expect, it } from 'vitest';
import { APP_NAME } from './appInfo';

describe('app info', () => {
  it('names the app after the repository', () => {
    expect(APP_NAME).toBe('mex-caller');
  });
});
