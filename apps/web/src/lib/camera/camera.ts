import { clampZoom, listLenses, zoomRange, type Lens, type ZoomRange } from './lenses.ts';

export type CameraProblem = 'refused' | 'missing' | 'busy' | 'insecure' | 'failed';

export interface CameraChoice {
  lensId?: string;
  zoom?: number;
}

export interface OpenCamera {
  stream: MediaStream;
  lensId: string;
  lenses: Lens[];
  zoom: ZoomRange | null;
  zoomValue: number;
}

export function problemOf(error: unknown): CameraProblem {
  const name = error instanceof Error || error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'refused';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'missing';
  if (name === 'NotReadableError' || name === 'AbortError') return 'busy';
  return 'failed';
}

/** What to ask for: the chosen lens, or else the main rear camera. */
export function constraintsFor(lensId?: string): MediaStreamConstraints {
  const video = {
    width: { ideal: 1280 },
    height: { ideal: 720 },
    zoom: true, // asks for permission to zoom; ignored where that doesn't exist
    ...(lensId ? { deviceId: { exact: lensId } } : { facingMode: { ideal: 'environment' } }),
  };
  return { audio: false, video };
}

export async function openCamera(
  choice: CameraChoice,
  devices: MediaDevices = navigator.mediaDevices,
): Promise<OpenCamera> {
  let stream: MediaStream;
  try {
    stream = await devices.getUserMedia(constraintsFor(choice.lensId));
  } catch (error) {
    // The remembered lens may be gone, for example after clearing the site's data.
    if (!choice.lensId || problemOf(error) !== 'missing') throw error;
    stream = await devices.getUserMedia(constraintsFor());
  }

  const track = stream.getVideoTracks()[0] as MediaStreamTrack;
  const settings = track.getSettings() as MediaTrackSettings & { zoom?: number };
  const zoom = zoomRange(track.getCapabilities?.());
  let zoomValue = settings.zoom ?? zoom?.min ?? 1;
  const isChosenLens = !choice.lensId || settings.deviceId === choice.lensId;
  if (zoom && choice.zoom !== undefined && isChosenLens) {
    zoomValue = await setZoom(stream, clampZoom(choice.zoom, zoom)).catch(() => zoomValue);
  }
  return {
    stream,
    lensId: settings.deviceId ?? '',
    lenses: listLenses(await devices.enumerateDevices()),
    zoom,
    zoomValue,
  };
}

export async function setZoom(stream: MediaStream, zoom: number): Promise<number> {
  await stream.getVideoTracks()[0]?.applyConstraints({
    advanced: [{ zoom } as MediaTrackConstraintSet],
  });
  return zoom;
}

export function closeCamera(stream: MediaStream | undefined): void {
  stream?.getTracks().forEach((track) => track.stop());
}

const STORAGE_KEY = 'mex-caller.camera';

/** The lens and zoom of last time. Storage may be blocked; then nothing is remembered. */
export function loadChoice(): CameraChoice {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    const { lensId, zoom } = (saved ?? {}) as Record<string, unknown>;
    return {
      ...(typeof lensId === 'string' && lensId && { lensId }),
      ...(typeof zoom === 'number' && Number.isFinite(zoom) && { zoom }),
    };
  } catch {
    return {};
  }
}

export function saveChoice(choice: CameraChoice): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(choice));
  } catch {
    // not remembered
  }
}
