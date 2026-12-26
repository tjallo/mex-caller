export type OfflineState = 'unavailable' | 'saving' | 'ready';

/**
 * Starts a version that was downloaded earlier. Call it only when the app opens, never during use.
 * Reloads the page if there is one, unless `isBusy` says that the user went on.
 */
export async function startWaitingVersion(isBusy: () => boolean): Promise<void> {
  const container = navigator.serviceWorker as ServiceWorkerContainer | undefined;
  const waiting = (await container?.getRegistration().catch(() => undefined))?.waiting;
  if (!container || !waiting || isBusy()) return;
  container.addEventListener(
    'controllerchange',
    () => {
      if (!isBusy()) location.reload();
    },
    { once: true },
  );
  waiting.postMessage('activate');
}

/** Saves the app on this device, or looks for a new version, and reports how that goes. */
export async function saveForOffline(report: (state: OfflineState) => void): Promise<void> {
  const container = navigator.serviceWorker as ServiceWorkerContainer | undefined;
  if (!container || import.meta.env.DEV) {
    report('unavailable');
    return;
  }
  try {
    const registration = await container.register(`${import.meta.env.BASE_URL}sw.js`);
    if (registration.active) {
      report('ready');
      return;
    }
    report('saving');
    const worker = registration.installing ?? registration.waiting;
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'activated') report('ready');
      if (worker.state === 'redundant') report('unavailable');
    });
  } catch {
    report('unavailable');
  }
}
