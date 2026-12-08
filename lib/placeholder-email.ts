/**
 * Scraped / unclaimed listings get a synthetic login e-mail
 * (`listing-<id>@unclaimed-listing.invalid`, backend business-scraper/pro-sync.js).
 * It is never a real inbox, so it must never be rendered: treat it as "no e-mail".
 */

const PLACEHOLDER_EMAIL_SUFFIX = "@unclaimed-listing.invalid";

/** True for the synthetic unclaimed-listing e-mail (or any `.invalid` address — RFC 2606, never delivers). */
export function isPlaceholderEmail(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const email = value.trim().toLowerCase();
  return email.endsWith(PLACEHOLDER_EMAIL_SUFFIX) || (email.includes("@") && email.endsWith(".invalid"));
}

/** Real e-mail or "" — use when rendering. */
export function displayEmail(value: unknown): string {
  if (typeof value !== "string" || isPlaceholderEmail(value)) return "";
  return value.trim();
}

/**
 * Scrub an API payload: every string field holding a placeholder e-mail becomes "".
 * Mutates in place (axios response data is a fresh JSON parse) and returns the same value.
 */
export function scrubPlaceholderEmails<T>(data: T, depth = 0): T {
  if (depth > 12 || data === null || typeof data !== "object") return data;
  if (Array.isArray(data)) {
    for (let index = 0; index < data.length; index += 1) {
      const item = data[index];
      if (typeof item === "string") {
        if (isPlaceholderEmail(item)) data[index] = "";
      } else scrubPlaceholderEmails(item, depth + 1);
    }
    return data;
  }
  const record = data as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const value = record[key];
    if (typeof value === "string") {
      if (isPlaceholderEmail(value)) record[key] = "";
    } else if (value && typeof value === "object") {
      scrubPlaceholderEmails(value, depth + 1);
    }
  }
  return data;
}
