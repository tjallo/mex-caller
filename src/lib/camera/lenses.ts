/** Pure helpers to choose a lens. */

export interface Lens {
  id: string;
  name: string;
}

export interface ZoomRange {
  min: number;
  max: number;
  step: number;
}

const isFront = (label: string) => /front|user|selfie|facetime/i.test(label);
const isBack = (label: string) => /back|rear|environment/i.test(label);

function describe(label: string): string {
  if (/ultra.?wide|0[.,]5/i.test(label)) return 'ultra wide';
  if (/tele/i.test(label)) return 'telephoto';
  if (/wide/i.test(label)) return 'wide';
  return '';
}

/**
 * The cameras to choose from. Front cameras are left out if there are others. Most phones only
 * give numbers, so the owner has to try which one is the wide lens.
 */
export function listLenses(
  devices: readonly Pick<MediaDeviceInfo, 'kind' | 'deviceId' | 'label'>[],
): Lens[] {
  const cameras = devices.filter((device) => device.kind === 'videoinput' && device.deviceId);
  const back = cameras.filter((camera) => isBack(camera.label));
  const notFront = cameras.filter((camera) => !isFront(camera.label));
  const usable = [back, notFront, cameras].find((list) => list.length > 0) ?? [];
  return usable.map((camera, index) => {
    const kind = describe(camera.label);
    return { id: camera.deviceId, name: `Lens ${index + 1}${kind && ` (${kind})`}` };
  });
}

/** The zoom range of a camera, or null when it cannot zoom. */
export function zoomRange(capabilities: unknown): ZoomRange | null {
  const zoom = (capabilities as { zoom?: Partial<ZoomRange> } | undefined)?.zoom;
  if (typeof zoom?.min !== 'number' || typeof zoom.max !== 'number' || zoom.max <= zoom.min) {
    return null;
  }
  return { min: zoom.min, max: zoom.max, step: zoom.step || (zoom.max - zoom.min) / 100 };
}

export const clampZoom = (value: number, { min, max }: ZoomRange) =>
  Math.min(max, Math.max(min, value));
