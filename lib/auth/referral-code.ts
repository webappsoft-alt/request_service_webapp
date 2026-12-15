/** Referral codes are capital letters and numbers (max 12); anything else typed or linked is dropped. */
export function cleanReferralCode(value: string | null | undefined): string {
  return String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
}

/** The API refused the referral code itself (unknown, or the customer's own), not the sign-up. */
export function isReferralCodeError(error: unknown): boolean {
  const code = (error as { response?: { data?: { code?: string } } } | null)?.response?.data?.code;
  return code === "REFERRAL_CODE_INVALID" || code === "REFERRAL_CODE_OWN";
}
