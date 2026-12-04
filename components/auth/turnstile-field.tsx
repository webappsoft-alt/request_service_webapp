"use client";

import { forwardRef, useEffect, useState } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";

/** Cloudflare Turnstile site key. Unset = the check is off (the API skips it too when its secret is unset). */
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_CLOUDFLARE_SITE_KEY || "";

export const turnstileEnabled = Boolean(TURNSTILE_SITE_KEY);

export type { TurnstileInstance };

/** Events that mean a person is using the page (the first one loads the check). */
const INTERACTION_EVENTS = ["pointerdown", "keydown", "focusin", "touchstart"] as const;

/**
 * Cloudflare's "verify you're human" check on the signup screens. Reports a token on success and
 * "" when it expires or fails, so the form can block submit until there is a token.
 *
 * Loaded on the visitor's first tap / key / focus instead of on page load (Step D, 2026-12-03):
 * Cloudflare's challenge iframe fills the browser console with its own environment probes
 * ("%c%d font-size:0;color:transparent …") and downloads ~200 KB, which every page view paid for
 * even when nobody signed up. The check still runs while the person fills in the form, so the
 * token is ready by the time they submit. A same-size placeholder keeps the layout still.
 */
export const TurnstileField = forwardRef<
  TurnstileInstance | undefined,
  { onToken: (token: string) => void; className?: string }
>(function TurnstileField({ onToken, className }, ref) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!turnstileEnabled || armed) return;
    const arm = () => setArmed(true);
    // Already focused inside the page (e.g. autofocus on the first field) → load right away.
    if (document.activeElement && document.activeElement !== document.body) {
      arm();
      return;
    }
    for (const name of INTERACTION_EVENTS) window.addEventListener(name, arm, { once: true, passive: true, capture: true });
    return () => {
      for (const name of INTERACTION_EVENTS) window.removeEventListener(name, arm, { capture: true });
    };
  }, [armed]);

  if (!turnstileEnabled) return null;
  if (!armed) return <div className={className} style={{ minHeight: 65 }} aria-hidden="true" />;
  return (
    <Turnstile
      ref={ref}
      siteKey={TURNSTILE_SITE_KEY}
      className={className}
      options={{ theme: "light", size: "flexible", action: "signup", refreshExpired: "auto" }}
      onSuccess={(token) => onToken(token)}
      onExpire={() => onToken("")}
      onError={() => onToken("")}
    />
  );
});
