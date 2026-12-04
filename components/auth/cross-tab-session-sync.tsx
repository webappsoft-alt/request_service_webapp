"use client";

import { useEffect } from "react";
import { getAuthToken, handleUserLogout } from "@/components/api/apiFuntions";
import { LEGACY_SESSION_KEY, SCOPED_SESSIONS_ENABLED, getActiveSlot, slotKey, userDataOf } from "@/lib/session-scope";

/**
 * Cross-tab sign-out (AUTH-091, Step C 2026-12-02). Logging out in one tab removes that role's saved
 * session from localStorage, but other open tabs kept their in-memory sign-in and stayed on the
 * dashboard. The browser fires a `storage` event in every other tab; when it says this tab's own
 * session (its role slot) is gone, this tab signs out locally — no second server call, the first tab
 * already revoked it — and the usual redirect sends it to the right login page.
 * Other roles' tabs are untouched (each role has its own slot), and token refreshes / a new sign-in of
 * the same role keep a session in the slot, so they are ignored.
 */
export function CrossTabSessionSync() {
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== window.localStorage) return;
      const role = getActiveSlot();
      const watched = SCOPED_SESSIONS_ENABLED && role ? slotKey(role) : LEGACY_SESSION_KEY;
      // key === null → localStorage.clear() in another tab.
      if (event.key !== null && event.key !== watched) return;
      const now = event.key === null ? window.localStorage.getItem(watched) : event.newValue;
      if (userDataOf(now)) return; // still signed in there (refresh / switch / same-role sign-in)
      if (!getAuthToken()) return; // this tab is already signed out
      handleUserLogout({ silent: true, localOnly: true });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return null;
}
