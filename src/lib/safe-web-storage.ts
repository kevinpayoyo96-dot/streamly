/** Never throw — iOS Private / quota / WebKit / null storage can fail on access. */

function noopStorage(): Storage {
  const noop = () => {};
  return {
    length: 0,
    clear: noop,
    getItem: () => null,
    key: () => null,
    removeItem: noop,
    setItem: noop,
  } as Storage;
}

function wrapStorage(ls: Storage): Storage {
  return {
    get length() {
      try {
        return ls.length;
      } catch {
        return 0;
      }
    },
    clear() {
      try {
        ls.clear();
      } catch {
        /* noop */
      }
    },
    getItem(key: string) {
      try {
        return ls.getItem(key);
      } catch {
        return null;
      }
    },
    key(index: number) {
      try {
        return ls.key(index);
      } catch {
        return null;
      }
    },
    removeItem(key: string) {
      try {
        ls.removeItem(key);
      } catch {
        /* noop */
      }
    },
    setItem(key: string, value: string) {
      try {
        ls.setItem(key, value);
      } catch {
        /* noop */
      }
    },
  };
}

/**
 * Safe `localStorage` for Zustand persist and other client writes.
 * Returns a no-op Storage when unavailable, null, or when the Window getter throws.
 */
export function safeLocalStorage(): Storage {
  if (typeof window === "undefined") return noopStorage();
  let ls: Storage | null = null;
  try {
    ls = window.localStorage;
  } catch {
    return noopStorage();
  }
  if (!ls) return noopStorage();
  return wrapStorage(ls);
}
