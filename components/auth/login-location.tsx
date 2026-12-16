"use client";

import { useEffect } from "react";
import { reportLogin } from "@/lib/api/customer-portal";
import { selectAuth, selectAuthUser, selectIsAuthenticated } from "@/store/authSlice";
import { useAppSelector } from "@/store/hooks";

const ROLES = ["customer", "consumer", "user", "provider"];

const ASKED_KEY = "rs:login-location-asked";

/** Remembers, for this tab, which sign-in was already asked: a closed prompt isn't shown again on every page load. */
function askedBefore(loginId: string) {
  try {
    if (sessionStorage.getItem(ASKED_KEY) === loginId) return true;
    sessionStorage.setItem(ASKED_KEY, loginId);
  } catch {
    /* storage blocked: the browser itself still remembers a "Block" */
  }
  return false;
}

/**
 * Sign-in security: tells the API this sign-in is in use and, once per sign-in, shares where it is
 * (the browser asks first). Customers and Pros only; nothing happens for visitors. It never blocks the page; without permission the sign-in has no exact place.
 */
export function LoginLocation() {
  const auth = useAppSelector(selectAuth);
  const user = useAppSelector(selectAuthUser);
  const signedIn = useAppSelector(selectIsAuthenticated) && auth.hydrated && Boolean(auth.token);
  const userId = signedIn && ROLES.includes(String(user?.role || auth.role || "").toLowerCase()) ? user?.id || user?.email || "" : "";

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void (async () => {
      const login = await reportLogin();
      if (cancelled || !login.loginId || !login.needsLocation || !navigator.geolocation || askedBefore(login.loginId)) return;
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (!cancelled) void reportLogin({ lat: coords.latitude, lng: coords.longitude }).catch(() => undefined);
        },
        () => undefined,
        { enableHighAccuracy: false, timeout: 20_000, maximumAge: 600_000 },
      );
    })().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return null;
}
