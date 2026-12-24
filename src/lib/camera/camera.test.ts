import { describe, expect, it, vi } from 'vitest';
import { openCamera, problemOf } from './camera.ts';

const failure = (name: string) => new DOMException('', name);

function devices(options: { missingLens?: boolean; zoom?: boolean; deviceId?: string } = {}) {
  const track = {
    getSettings: () => ({ deviceId: options.deviceId ?? 'main', zoom: 1 }),
    getCapabilities: () => (options.zoom ? { zoom: { min: 0.5, max: 8, step: 0.1 } } : {}),
    applyConstraints: vi.fn(() => Promise.resolve()),
  };
  const getUserMedia = vi.fn((constraints: MediaStreamConstraints) => {
    const wantsLens = 'deviceId' in (constraints.video as MediaTrackConstraints);
    if (options.missingLens && wantsLens) return Promise.reject(failure('OverconstrainedError'));
    return Promise.resolve({ getVideoTracks: () => [track] });
  });
  const media = { getUserMedia, enumerateDevices: () => Promise.resolve([]) };
  return { track, getUserMedia, media: media as unknown as MediaDevices };
}

describe('openCamera', () => {
  it('asks for the rear camera when no lens was chosen', async () => {
    const { media, getUserMedia } = devices();
    expect(await openCamera({}, media)).toMatchObject({ lensId: 'main', zoom: null });
    expect(getUserMedia.mock.calls[0]?.[0].video).toMatchObject({
      facingMode: { ideal: 'environment' },
    });
  });

  it('opens the chosen lens with the chosen zoom', async () => {
    const { media, getUserMedia, track } = devices({ zoom: true, deviceId: 'wide' });
    const camera = await openCamera({ lensId: 'wide', zoom: 0.1 }, media);
    expect(getUserMedia.mock.calls[0]?.[0].video).toMatchObject({ deviceId: { exact: 'wide' } });
    expect(track.applyConstraints).toHaveBeenCalledWith({ advanced: [{ zoom: 0.5 }] });
    expect(camera.zoomValue).toBe(0.5);
  });

  it('falls back to the main camera when the chosen lens is gone', async () => {
    const { media, getUserMedia, track } = devices({ missingLens: true, zoom: true });
    expect((await openCamera({ lensId: 'gone', zoom: 5 }, media)).lensId).toBe('main');
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(track.applyConstraints).not.toHaveBeenCalled(); // that zoom was for another lens
  });

  it('passes on other errors without trying again', async () => {
    const { media, getUserMedia } = devices();
    getUserMedia.mockRejectedValue(failure('NotAllowedError'));
    await expect(openCamera({ lensId: 'wide' }, media)).rejects.toThrow();
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });
});

describe('problemOf', () => {
  it('tells apart what the owner can do something about', () => {
    expect(problemOf(failure('NotAllowedError'))).toBe('refused');
    expect(problemOf(failure('NotFoundError'))).toBe('missing');
    expect(problemOf(failure('NotReadableError'))).toBe('busy');
    expect(problemOf('?')).toBe('failed');
  });
});
