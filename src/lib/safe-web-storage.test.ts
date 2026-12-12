import { afterEach, describe, expect, it, vi } from "vitest";
import { createJSONStorage } from "zustand/middleware";
import { safeLocalStorage } from "./safe-web-storage";

describe("safeLocalStorage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not throw when window.localStorage is null (setItem via zustand)", () => {
    vi.stubGlobal("window", {
      localStorage: null,
    });

    const storage = createJSONStorage(() => safeLocalStorage());
    expect(storage).toBeDefined();
    expect(() =>
      storage!.setItem("iptv-prefs", {
        state: { hideAdult: true },
        version: 8,
      })
    ).not.toThrow();
  });

  it("does not throw when reading localStorage is denied", () => {
    const denied =
      "Failed to read the 'localStorage' property from 'Window': Access is denied for this document.";
    vi.stubGlobal("window", {
      get localStorage() {
        throw Object.assign(new Error(denied), { name: "SecurityError" });
      },
    });

    expect(() => safeLocalStorage().setItem("k", "v")).not.toThrow();
    expect(safeLocalStorage().getItem("k")).toBeNull();
  });

  it("forwards writes when localStorage is available", () => {
    const map = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        get length() {
          return map.size;
        },
        clear: () => map.clear(),
        getItem: (key: string) => map.get(key) ?? null,
        key: (index: number) => [...map.keys()][index] ?? null,
        removeItem: (key: string) => {
          map.delete(key);
        },
        setItem: (key: string, value: string) => {
          map.set(key, value);
        },
      } satisfies Storage,
    });

    const storage = safeLocalStorage();
    storage.setItem("iptv-prefs", '{"ok":true}');
    expect(storage.getItem("iptv-prefs")).toBe('{"ok":true}');
  });
});
