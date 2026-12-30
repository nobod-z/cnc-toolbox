/**
 * Safe localStorage access. Stored data is untrusted: it may be corrupted, come
 * from an older release, or storage may be blocked entirely (accessing the
 * `localStorage` getter itself can throw).
 *
 * Keys are prefixed and versioned: `cnc-helper.<name>.v<N>`. Bump the version
 * when the stored shape changes incompatibly.
 */

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

const browserStorage = (): StorageLike => window.localStorage;

/** `parse` validates the decoded JSON and returns undefined to reject it. */
export function readStored<T>(
  key: string,
  parse: (value: unknown) => T | undefined,
  fallback: T,
  getStorage: () => StorageLike = browserStorage,
): T {
  try {
    const raw = getStorage().getItem(key);
    if (raw === null) return fallback;
    return parse(JSON.parse(raw)) ?? fallback;
  } catch {
    return fallback;
  }
}

/** Returns false when the value could not be saved (blocked or full storage). */
export function writeStored(
  key: string,
  value: unknown,
  getStorage: () => StorageLike = browserStorage,
): boolean {
  try {
    getStorage().setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
