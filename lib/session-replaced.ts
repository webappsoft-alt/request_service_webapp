/**
 * Session lock (backend utils/sessionLock.js): a newer sign-in elsewhere ends this session. The API
 * then answers 401 { code: "SESSION_REPLACED", message }; the session is cleared and the login page
 * shows the backend's message (kept in sessionStorage across the redirect).
 */
export const SESSION_REPLACED = "SESSION_REPLACED";
export const SESSION_REPLACED_NOTICE =
  "You were logged out because your account was signed in on another device.";

const NOTICE_KEY = "rs-session-replaced-notice";

/** HTTP error body with code SESSION_REPLACED. */
export function isSessionReplacedPayload(data: unknown): boolean {
  return Boolean(data && typeof data === "object" && (data as { code?: unknown }).code === SESSION_REPLACED);
}

/** The backend's message from that body (fallback: the standard text). */
export function sessionReplacedMessage(data: unknown): string {
  const message = data && typeof data === "object" ? (data as { message?: unknown }).message : null;
  return typeof message === "string" && message.trim() ? message.trim() : SESSION_REPLACED_NOTICE;
}

export function rememberSessionReplacedNotice(message: string): void {
  try {
    window.sessionStorage.setItem(NOTICE_KEY, message || SESSION_REPLACED_NOTICE);
  } catch {
    // private mode / storage blocked — the toast before the redirect still shows briefly
  }
}

/** The saved message once after a replaced session (read on the next page load), else null. */
export function takeSessionReplacedNotice(): string | null {
  try {
    const value = window.sessionStorage.getItem(NOTICE_KEY);
    if (value) window.sessionStorage.removeItem(NOTICE_KEY);
    return value || null;
  } catch {
    return null;
  }
}
