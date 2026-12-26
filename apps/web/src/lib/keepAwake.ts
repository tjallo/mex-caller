interface Lock {
  release(): Promise<void>;
}
interface Locks {
  request(type: 'screen'): Promise<Lock>;
}

/**
 * Keeps the screen on until the returned function is called. Reports whether that works: the phone
 * may not support it, or refuse it when the battery is low.
 */
export function keepAwake(
  report: (works: boolean) => void,
  locks: Locks | undefined = (navigator as Partial<Navigator>).wakeLock,
): () => void {
  let stopped = false;
  let lock: Lock | undefined;
  if (!locks) {
    report(false);
    return () => {};
  }
  locks.request('screen').then(
    (granted) => {
      if (stopped) void granted.release();
      else {
        lock = granted;
        report(true);
      }
    },
    () => {
      if (!stopped) report(false);
    },
  );
  return () => {
    stopped = true;
    void lock?.release();
  };
}
