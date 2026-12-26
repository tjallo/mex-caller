import { describe, expect, it, vi } from 'vitest';
import { keepAwake } from './keepAwake.ts';

const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('keepAwake', () => {
  it('holds the lock until it is stopped', async () => {
    const lock = { release: vi.fn(() => Promise.resolve()) };
    const report = vi.fn();
    const stop = keepAwake(report, { request: () => Promise.resolve(lock) });
    await settle();
    expect(report).toHaveBeenCalledExactlyOnceWith(true);
    expect(lock.release).not.toHaveBeenCalled();
    stop();
    expect(lock.release).toHaveBeenCalledOnce();
  });

  it('releases a lock that comes after stopping', async () => {
    const lock = { release: vi.fn(() => Promise.resolve()) };
    const report = vi.fn();
    keepAwake(report, { request: () => Promise.resolve(lock) })();
    await settle();
    expect(lock.release).toHaveBeenCalledOnce();
    expect(report).not.toHaveBeenCalled();
  });

  it('reports a phone that does not support it, or refuses', async () => {
    const report = vi.fn();
    keepAwake(report, undefined)();
    keepAwake(report, { request: () => Promise.reject(new Error('low battery')) });
    await settle();
    expect(report.mock.calls).toEqual([[false], [false]]);
  });
});
