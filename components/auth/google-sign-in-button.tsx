"use client";

import { useEffect, useRef, useState } from "react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/**
 * "Continue with Google" for the customer / Pro LOGIN pages only (never sign-up). Uses Google
 * Identity Services: our button (field border) shows; Google's own button sits over it, invisible,
 * so the click is Google's and it hands back an ID token, which
 * the caller sends to POST /auth/social/google. Client ID: NEXT_PUBLIC_GOOGLE_CLIENT_ID; with no
 * ID set the button isn't shown.
 */

const GIS_SRC = "https://accounts.google.com/gsi/client";
const SCRIPT_ATTR = "data-rs-google-identity";
/** Size Google draws its button at ("large"); it is then scaled to cover ours. */
const GIS_WIDTH = 400;
const GIS_HEIGHT = 40;

type CredentialResponse = { credential?: string };
type GoogleIdentity = {
  initialize: (options: Record<string, unknown>) => void;
  renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
  cancel: () => void;
};

let loadPromise: Promise<GoogleIdentity> | null = null;
let initializedFor = "";
/** One GIS initialize per page; the mounted button sets the handler the callback calls. */
let activeHandler: ((response: CredentialResponse) => void) | null = null;

function readIdentity(): GoogleIdentity | null {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Google Identity Services global
  return ((window as any).google?.accounts?.id as GoogleIdentity | undefined) || null;
}

function loadGoogleIdentity(): Promise<GoogleIdentity> {
  const ready = readIdentity();
  if (ready) return Promise.resolve(ready);
  if (loadPromise) return loadPromise;
  loadPromise = new Promise<GoogleIdentity>((resolve, reject) => {
    const done = () => {
      const identity = readIdentity();
      if (identity) resolve(identity);
      else reject(new Error("Google Identity Services did not load"));
    };
    const existing = document.querySelector<HTMLScriptElement>(`script[${SCRIPT_ATTR}]`);
    const script = existing || document.createElement("script");
    script.addEventListener("load", done, { once: true });
    script.addEventListener("error", () => reject(new Error("Google Identity Services failed to load")), {
      once: true,
    });
    if (!existing) {
      script.src = GIS_SRC;
      script.async = true;
      script.defer = true;
      script.setAttribute(SCRIPT_ATTR, "true");
      document.head.appendChild(script);
    }
  }).catch((error) => {
    loadPromise = null; // let a later visit try again
    throw error;
  });
  return loadPromise;
}

export function getGoogleClientId(): string {
  return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || "";
}

export function GoogleSignInButton({
  onCredential,
  disabled = false,
  loading = false,
  className,
}: {
  /** Receives the Google ID token. The parent signs in and owns the loading state. */
  onCredential: (idToken: string) => void;
  /** Blocks the button (e.g. while the email/password form is submitting). */
  disabled?: boolean;
  /** Shows the "Signing in with Google…" overlay. */
  loading?: boolean;
  className?: string;
}) {
  const clientId = getGoogleClientId();
  const boxRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const handlerRef = useRef(onCredential);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    handlerRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    const box = boxRef.current;
    const slot = slotRef.current;
    if (!clientId || !box || !slot) return;
    let cancelled = false;
    let observer: ResizeObserver | null = null;

    const handler = (response: CredentialResponse) => {
      if (response?.credential) handlerRef.current(response.credential);
    };
    activeHandler = handler;

    // Google's button is drawn at a fixed size, then stretched (invisibly) over our button so
    // every click on it lands on Google's — our button carries the look (field border).
    const fit = () => {
      const { width, height } = box.getBoundingClientRect();
      if (!width || !height) return;
      slot.style.transform = `scale(${width / GIS_WIDTH}, ${height / GIS_HEIGHT})`;
    };

    loadGoogleIdentity()
      .then((identity) => {
        if (cancelled) return;
        if (initializedFor !== clientId) {
          identity.initialize({
            client_id: clientId,
            callback: (response: CredentialResponse) => activeHandler?.(response),
            ux_mode: "popup",
            auto_select: false,
            cancel_on_tap_outside: true,
            context: "signin",
          });
          initializedFor = clientId;
        }
        slot.replaceChildren();
        identity.renderButton(slot, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          width: GIS_WIDTH,
        });
        fit();
        setStatus("ready");
        observer = new ResizeObserver(fit);
        observer.observe(box);
      })
      .catch((error) => {
        if (cancelled) return;
        if (process.env.NODE_ENV !== "production") console.warn("[Google sign-in]", error);
        setStatus("error");
      });

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (activeHandler === handler) activeHandler = null;
    };
  }, [clientId]);

  if (!clientId) return null;

  const blocked = disabled || loading || status !== "ready";

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div
        ref={boxRef}
        className={cn(
          // Same border, radius and focus ring as the form fields; same height as "Sign in".
          "relative flex h-11 w-full items-center justify-center gap-2.5 overflow-hidden rounded-lg border border-input bg-card px-4 text-sm font-medium text-foreground transition-colors",
          "hover:bg-muted/50 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50",
          blocked && "pointer-events-none",
          (disabled || status === "error") && !loading && "opacity-50",
          status === "loading" && "animate-pulse",
        )}
        aria-disabled={blocked || undefined}
        aria-busy={loading || status === "loading" || undefined}
        inert={blocked}
      >
        {loading ? (
          <>
            <Spinner size="sm" label="Signing in with Google" />
            Signing in with Google…
          </>
        ) : (
          <>
            <GoogleLogo />
            Continue with Google
          </>
        )}
        {/* Google's own button: on top, nearly transparent, takes the click / keyboard focus. */}
        <div
          ref={slotRef}
          className={cn("absolute top-0 left-0 origin-top-left opacity-[0.01]", loading && "hidden")}
          style={{ width: GIS_WIDTH, height: GIS_HEIGHT }}
        />
      </div>
      {status === "error" ? (
        <p className="text-center text-xs text-muted-foreground" role="status">
          Google sign-in isn&apos;t available right now. Use your email and password.
        </p>
      ) : null}
    </div>
  );
}

/** Google "G" mark (brand colours, per Google's sign-in branding guidelines). */
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-[18px]" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
