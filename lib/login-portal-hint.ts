import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/apiFuntions";

/**
 * The sign-in pages the API's "wrong portal" message can point to. Short title + one line +
 * button, so the toast stays compact (a longer "This email belongs to a … account" / "Go to …
 * Login" wording was tried on 3 Dec 2026 and reverted: the title wrapped to three lines).
 */
const PORTALS = [
  {
    role: "technician",
    path: "/technical/login",
    title: "This is a technician account",
    description: "Technicians sign in on the technician page.",
    label: "Technician sign-in",
  },
  {
    role: "contractor",
    path: "/contractor/login",
    title: "This is a contractor account",
    description: "Contractors sign in on the contractor page.",
    label: "Contractor sign-in",
  },
  {
    role: "provider",
    path: "/pro/login",
    title: "This is a Pro account",
    description: "Business accounts sign in on the Pro page.",
    label: "Pro sign-in",
  },
  {
    role: "customer",
    path: "/login",
    title: "This is a customer account",
    description: "Customers sign in on the customer page.",
    label: "Customer sign-in",
  },
];

function showPortalToast(portal: (typeof PORTALS)[number], navigate: (href: string) => void) {
  // The site's normal error toast with a small button beside the text; a little wider than other
  // toasts on desktop so the title stays on one line. (A custom card with a user icon and a
  // full-width button was tried on 3 Dec 2026 and reverted at the owner's request.)
  toast.error(portal.title, {
    id: "login-wrong-portal",
    description: portal.description,
    duration: 10000,
    action: { label: portal.label, onClick: () => navigate(portal.path) },
    classNames: { toast: "sm:!w-[440px] sm:!min-w-[440px]", actionButton: "!shrink-0" },
  });
}

/** Which sign-in page an account role belongs on ("user" = customer). */
function portalForRole(role: string | null | undefined) {
  const value = String(role || "").toLowerCase();
  const key = value === "user" ? "customer" : value;
  return PORTALS.find((item) => item.role === key) || null;
}

/**
 * Safety net for a login the API accepted with an account of another type (e.g. an older API
 * build): true when `accountRole` may use the page for `pageRole`. When it may not, the same
 * wrong-portal toast is shown and the caller must not store the session.
 */
export function acceptPortalLogin(
  accountRole: string | null | undefined,
  pageRole: "customer" | "provider" | "technician" | "contractor",
  navigate: (href: string) => void,
): boolean {
  const portal = portalForRole(accountRole);
  if (portal?.role === pageRole) return true;
  if (portal) showPortalToast(portal, navigate);
  else toast.error("This account can't sign in here. Please use your own sign-in page.", { id: "login-wrong-portal" });
  return false;
}

/**
 * Login error toast. When the API says the account belongs on another sign-in page
 * ("This is a technician account… sign in on … (/technical/login)"), the toast shows a short
 * title + one line and a button that opens that page — the long API sentence and its raw path
 * are not shown. Previous: the whole sentence, "(/pro/login)" included, squeezed beside the button.
 */
export function showLoginErrorToast(error: unknown, fallback: string, navigate: (href: string) => void) {
  const message = extractErrorMessage(error) || fallback;
  const portal = PORTALS.find((item) => message.includes(`(${item.path})`));
  if (portal) {
    showPortalToast(portal, navigate);
    return message;
  }
  // Never show a raw route in the text.
  toast.error(message.replace(/\s*\(\/[^)]*\)/g, ""));
  return message;
}
