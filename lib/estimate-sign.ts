/**
 * What a customer may do with an estimate. Same rules as the API, so the page never shows an
 * action the server rejects:
 * - sign: users/service.js CUSTOMER_SIGNABLE_STATUSES + public approvePublicEstimate (status
 *   "sent" / "changes_requested", not past expiresAt, Pro not on hold).
 * - request changes / decline: users/service.js CUSTOMER_CHANGE_STATUSES (expiry doesn't block it:
 *   asking for an updated estimate is the way out of an expired one).
 * Previous (C01): draft / finalized were signable on the page and expiresAt was ignored.
 */

export const CUSTOMER_SIGNABLE_ESTIMATE_STATUSES = ["sent", "changes_requested"];
export const CUSTOMER_CHANGEABLE_ESTIMATE_STATUSES = ["sent", "changes_requested", "finalized", "draft"];

export type CustomerEstimateState = {
  status?: string | null;
  expiresAt?: string | null;
  /** The Pro is deactivated (record on hold / locked): the API refuses every customer action. */
  providerOnHold?: boolean;
};

const statusOf = (value?: string | null) => String(value || "").trim().toLowerCase();

/** Past its expiry date (the API compares the stored time with now). */
export function isEstimatePastExpiry(expiresAt?: string | null, now = Date.now()) {
  if (!expiresAt) return false;
  const at = new Date(expiresAt).getTime();
  return Number.isFinite(at) && at < now;
}

export function hasCustomerSignableStatus(status?: string | null) {
  return CUSTOMER_SIGNABLE_ESTIMATE_STATUSES.includes(statusOf(status));
}

/** Why the customer can't sign right now, or "" when they can. */
export function customerSignBlock(estimate: CustomerEstimateState, now = Date.now()) {
  const status = statusOf(estimate.status);
  if (estimate.providerOnHold) return "This professional's account is paused, so the estimate can't be signed right now.";
  if (status === "finalized") return "The professional is updating this estimate. You can approve it once they send the new version.";
  if (!hasCustomerSignableStatus(status)) return "This estimate is not ready for acceptance yet.";
  if (isEstimatePastExpiry(estimate.expiresAt, now)) return "This estimate has expired. Ask the professional to send an updated estimate.";
  return "";
}

export function canCustomerSignEstimate(estimate: CustomerEstimateState, now = Date.now()) {
  return !customerSignBlock(estimate, now);
}

export function canCustomerChangeEstimate(estimate: CustomerEstimateState) {
  return !estimate.providerOnHold && CUSTOMER_CHANGEABLE_ESTIMATE_STATUSES.includes(statusOf(estimate.status));
}
