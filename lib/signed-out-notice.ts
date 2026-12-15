/**
 * A confirmation that has to survive the redirect to the login page (password changed, account
 * closed): the sign-out reloads the page, so a toast shown before it is lost. Kept in
 * sessionStorage and shown once by SignedOutNotice (store/redux-provider.tsx).
 */
const NOTICE_KEY = "rs-signed-out-notice";

export function rememberSignedOutNotice(message: string): void {
  try {
    window.sessionStorage.setItem(NOTICE_KEY, message);
  } catch {
    // private mode / storage blocked: the login page just opens without it
  }
}

export function takeSignedOutNotice(): string | null {
  try {
    const value = window.sessionStorage.getItem(NOTICE_KEY);
    if (value) window.sessionStorage.removeItem(NOTICE_KEY);
    return value || null;
  } catch {
    return null;
  }
}
