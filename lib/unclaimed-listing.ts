import { createElement } from "react";
import { toast } from "sonner";
import { UNCLAIMED_LISTING_COPY, UnclaimedListingToast } from "@/components/shared/unclaimed-listing-toast";

/**
 * Unclaimed scraped listings: Pros added from public business data (Google Maps) whose owner hasn't
 * claimed the listing / set a password yet. The API leaves them out of search and the AI assistant, but
 * /pros/:slug still opens; their action buttons stay in place, but quotes, chat and bookings are blocked with this toast.
 * The API refuses the same actions (backend utils/unclaimedListing.js — keep the wording in sync).
 */
export const UNCLAIMED_LISTING_TOAST = UNCLAIMED_LISTING_COPY;

/** Same id every time, so repeated clicks don't stack toasts. */
const TOAST_ID = "unclaimed-listing";

export function showUnclaimedListingToast() {
  toast.custom((id) => createElement(UnclaimedListingToast, { id }), {
    id: TOAST_ID,
    duration: 5000,
    // Card frame for the custom toast (Sonner leaves custom toasts unstyled; padding comes from the Toaster).
    className:
      "relative rounded-xl border border-border bg-popover text-popover-foreground shadow-[0_12px_32px_-12px_rgba(15,23,42,0.28)]",
  });
}

/** The record fields that decide it — no env switch (mirrors backend utils/unclaimedListing.js). */
export type UnclaimedListingFields = {
  isUnclaimedScrapedPro?: boolean;
  isScraped?: boolean;
  isClaimed?: boolean;
};

/**
 * True for an unclaimed scraped listing: isScraped && isClaimed === false (or the API's ready-made
 * isUnclaimedScrapedPro). A claimed listing (isClaimed true) is a normal Pro.
 */
export function isUnclaimedListing(provider: UnclaimedListingFields | null | undefined): boolean {
  if (!provider) return false;
  if (provider.isUnclaimedScrapedPro === true) return true;
  return provider.isScraped === true && provider.isClaimed === false;
}

/**
 * Click guard for a Request quote / Chat / Book control. Returns true (and stops the click, shows the
 * toast) when the Pro is an unclaimed listing; false lets the normal action run.
 */
export function blockUnclaimedListing(
  provider: UnclaimedListingFields | null | undefined,
  event?: { preventDefault: () => void; stopPropagation: () => void },
): boolean {
  if (!isUnclaimedListing(provider)) return false;
  event?.preventDefault();
  event?.stopPropagation();
  showUnclaimedListingToast();
  return true;
}
