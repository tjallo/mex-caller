import { describe, expect, it, vi } from 'vitest';

vi.mock('./workerModel.ts', () => ({ WorkerModel: vi.fn() }));
const { checkFaces, hasGpu } = await import('./yolo.ts');

describe('checkFaces', () => {
  it('accepts only the faces 1 to 6 in order', () => {
    expect(() => checkFaces({ faces: [1, 2, 3, 4, 5, 6] })).not.toThrow();
    for (const wrong of [{ faces: [2, 1, 3, 4, 5, 6] }, { faces: [1, 2] }, {}, null]) {
      expect(() => checkFaces(wrong)).toThrow();
    }
  });
});

describe('hasGpu', () => {
  const gpu = (adapter: unknown) =>
    ({ requestAdapter: () => Promise.resolve(adapter) }) as unknown as GPU;

  it('wants a real GPU', async () => {
    expect(await hasGpu(gpu({ info: { isFallbackAdapter: false } }))).toBe(true);
    expect(await hasGpu(gpu({ info: { isFallbackAdapter: true } }))).toBe(false);
    expect(await hasGpu(gpu(null))).toBe(false);
    expect(await hasGpu(undefined)).toBe(false);
    const broken = { requestAdapter: () => Promise.reject(new Error()) } as unknown as GPU;
    expect(await hasGpu(broken)).toBe(false);
  });
});
