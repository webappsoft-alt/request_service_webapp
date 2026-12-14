"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

/**
 * Tiny stale-while-revalidate cache for portal pages that load with plain API calls.
 * - The first visit shows a spinner; later visits (or switching tabs / pages) render the saved
 *   data at once and refresh it quietly in the background.
 * - A failed background refresh keeps the saved data (no error screen over good data).
 * - Same-key loads share one request.
 * - Cleared on sign-out / account switch (see clearRequestCaches in components/api/apiFuntions.ts).
 */
type Entry = { data?: unknown; error?: string; at: number };

const entries = new Map<string, Entry>();
const listeners = new Map<string, Set<() => void>>();
const inFlight = new Map<string, Promise<unknown>>();

function emit(key: string) {
  listeners.get(key)?.forEach((listener) => listener());
}

export function readCached<T>(key: string): T | undefined {
  return entries.get(key)?.data as T | undefined;
}

export function writeCached<T>(key: string, data: T) {
  entries.set(key, { data, at: Date.now() });
  emit(key);
}

/**
 * Drop every saved entry whose key starts with `prefix` (e.g. all pages of a list after an add or
 * remove). Lists on screen reload their current page; other pages load fresh when opened.
 */
export function invalidateCached(prefix: string) {
  for (const key of [...entries.keys()]) {
    if (!key.startsWith(prefix)) continue;
    entries.delete(key);
    emit(key);
  }
}

/** Forget everything (sign-out, account switch). */
export function clearClientCache() {
  entries.clear();
  inFlight.clear();
  listeners.forEach((set) => set.forEach((listener) => listener()));
}

/** Load `key` now (shared with any load already running). Keeps old data if the refresh fails. */
export function revalidate<T>(key: string, loader: () => Promise<T>): Promise<T | undefined> {
  const running = inFlight.get(key) as Promise<T | undefined> | undefined;
  if (running) return running;
  const promise = loader()
    .then((data) => {
      writeCached(key, data);
      return data;
    })
    .catch((err: unknown) => {
      const previous = entries.get(key);
      if (previous?.data === undefined) {
        const message = (err as { message?: string })?.message || "Something went wrong. Try again.";
        entries.set(key, { error: message, at: Date.now() });
        emit(key);
      }
      return previous?.data as T | undefined;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, promise);
  return promise;
}

const noop = () => undefined;

/**
 * `data` is undefined only on the very first load (show a spinner then); `error` only when there is
 * nothing saved to show. `setData` updates the cache after a save, so every page using the key agrees.
 */
export function useCachedResource<T>(
  key: string | null,
  loader: () => Promise<T>,
  { staleMs = 30_000, errorText }: { staleMs?: number; errorText?: (err: unknown) => string } = {},
) {
  const subscribe = useCallback(
    (listener: () => void) => {
      if (!key) return noop;
      const set = listeners.get(key) || new Set();
      set.add(listener);
      listeners.set(key, set);
      return () => {
        set.delete(listener);
      };
    },
    [key],
  );
  const entry = useSyncExternalStore(
    subscribe,
    () => (key ? entries.get(key) : undefined),
    () => undefined,
  );

  // Also re-runs when the entry is dropped (invalidateCached) so the page on screen reloads.
  const missing = entry === undefined;
  useEffect(() => {
    if (!key) return;
    const current = entries.get(key);
    if (current && current.data !== undefined && Date.now() - current.at < staleMs) return;
    void revalidate(key, () =>
      loader().catch((err: unknown) => {
        throw new Error(errorText ? errorText(err) : (err as { message?: string })?.message);
      }),
    );
    // The loader is read once per key; callers pass inline functions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, staleMs, missing]);

  const setData = useCallback((data: T) => key && writeCached(key, data), [key]);
  const refresh = useCallback(() => (key ? revalidate(key, loader) : Promise.resolve(undefined)), [key, loader]);

  return {
    data: entry?.data as T | undefined,
    error: entry?.data === undefined ? entry?.error || "" : "",
    setData,
    refresh,
  };
}
