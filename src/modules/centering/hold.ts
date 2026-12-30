export interface HoldTimer {
  /** Ignored while already running, so key repeat cannot restart it. */
  start: (onComplete: () => void) => void;
  /** Returns true when a running hold was interrupted. */
  cancel: () => boolean;
}

/** Calls back once after an uninterrupted `durationMs`. Reusable after either outcome. */
export function createHoldTimer(durationMs: number): HoldTimer {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    start(onComplete) {
      if (timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined;
        onComplete();
      }, durationMs);
    },
    cancel() {
      if (timer === undefined) return false;
      clearTimeout(timer);
      timer = undefined;
      return true;
    },
  };
}
