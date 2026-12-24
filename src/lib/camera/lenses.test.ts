import { describe, expect, it } from 'vitest';
import { clampZoom, listLenses, zoomRange } from './lenses.ts';

const camera = (deviceId: string, label: string) =>
  ({ kind: 'videoinput', deviceId, label }) as const;

describe('listLenses', () => {
  it('lists the rear cameras of an Android phone', () => {
    const lenses = listLenses([
      { kind: 'audioinput', deviceId: 'm', label: 'Microphone' },
      camera('1', 'camera2 1, facing front'),
      camera('0', 'camera2 0, facing back'),
      camera('2', 'camera2 2, facing back'),
    ]);
    expect(lenses).toEqual([
      { id: '0', name: 'Lens 1' },
      { id: '2', name: 'Lens 2' },
    ]);
  });

  it('names a lens when the phone says what it is', () => {
    const labels = ['Back Ultra Wide Camera', 'Back Telephoto Camera', 'Back Dual Wide Camera'];
    expect(listLenses(labels.map((label) => camera(label, label))).map(({ name }) => name)).toEqual(
      ['Lens 1 (ultra wide)', 'Lens 2 (telephoto)', 'Lens 3 (wide)'],
    );
  });

  it('uses what there is on a laptop', () => {
    expect(listLenses([camera('a', 'FaceTime HD')])).toHaveLength(1);
    expect(listLenses([camera('a', 'USB Camera'), camera('b', 'Front')])).toHaveLength(1);
    expect(listLenses([camera('', '')])).toEqual([]); // no permission yet
  });
});

describe('zoom', () => {
  it('reads the range, and knows when there is none', () => {
    expect(zoomRange({ zoom: { min: 0.5, max: 8, step: 0.1 } })).toEqual({
      min: 0.5,
      max: 8,
      step: 0.1,
    });
    expect(zoomRange({ zoom: { min: 1, max: 3 } })?.step).toBeCloseTo(0.02);
    for (const none of [undefined, {}, { zoom: { min: 1, max: 1 } }, { zoom: {} }]) {
      expect(zoomRange(none)).toBeNull();
    }
  });

  it('keeps a value within the range', () => {
    const range = { min: 0.5, max: 8, step: 0.1 };
    expect([0.1, 2, 20].map((value) => clampZoom(value, range))).toEqual([0.5, 2, 8]);
  });
});
