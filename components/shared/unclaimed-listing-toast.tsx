"use client";

import { toast } from "sonner";
import { Clock3, X } from "lucide-react";

export const UNCLAIMED_LISTING_COPY = {
  title: "Not accepting requests yet",
  description: "This business hasn't activated its profile.",
};

/** Body of the unclaimed-listing toast (rendered by Sonner's toast.custom; the card frame is the toast itself). */
export function UnclaimedListingToast({ id }: { id: string | number }) {
  return (
    <div role="status" aria-live="polite" className="flex w-full items-center gap-3 pr-6">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Clock3 className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-snug text-foreground">{UNCLAIMED_LISTING_COPY.title}</p>
        <p className="text-[13px] leading-snug text-muted-foreground">{UNCLAIMED_LISTING_COPY.description}</p>
      </div>
      <button
        type="button"
        aria-label="Close"
        onClick={() => toast.dismiss(id)}
        className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}
