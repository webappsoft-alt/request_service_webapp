import { Star } from "lucide-react";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ExternalRating, Review } from "@/lib/types";

/** The business's rating from its listing source — rating only (no source name), never mixed into ours. */
export function ExternalRatingSummary({ external }: { external: ExternalRating }) {
  const count = external.totalReviews || 0;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border-soft bg-card px-4 py-3">
      <p className="text-3xl font-semibold tracking-tight">{external.average.toFixed(1)}</p>
      <div className="min-w-0">
        <Stars value={external.average} />
        <p className="mt-1 text-sm text-muted-foreground">
          {count ? `${count.toLocaleString("en-US")} ${count === 1 ? "review" : "reviews"}` : "Business rating"}
        </p>
      </div>
    </div>
  );
}

export function initials(name: string) {
  return name
    .replace(/\./g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function Stars({ value }: { value: number }) {
  return (
    <span role="img" className="flex items-center gap-0.5" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, index) => {
        const fill = Math.max(0, Math.min(1, value - index));
        return (
          <span key={index} className="relative size-3.5 shrink-0" aria-hidden="true">
            <Star className="absolute inset-0 size-3.5 text-muted-foreground/30" />
            {fill > 0 ? (
              <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star className="size-3.5 max-w-none fill-warning text-warning" />
              </span>
            ) : null}
          </span>
        );
      })}
    </span>
  );
}

export function ProviderReviews({
  reviews,
  rating,
  reviewCount,
  externalRating,
}: {
  reviews: Review[];
  rating: number;
  reviewCount: number;
  /** Business rating from its listing source (Google): shown here too, labelled. */
  externalRating?: ExternalRating | null;
}) {
  const external = externalRating && externalRating.average > 0 ? externalRating : null;
  if (!reviews.length) {
    return (
      <div className="flex flex-col gap-3">
        {external ? <ExternalRatingSummary external={external} /> : null}
        <p className="text-sm text-muted-foreground">
          {external
            ? "Reviews from Request Service customers will appear here when they finish jobs with this company."
            : "Reviews will appear here when customers finish jobs with this company."}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {external ? <ExternalRatingSummary external={external} /> : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-input bg-card px-4 py-3">
        <p className="text-3xl font-semibold tracking-tight">{rating.toFixed(1)}</p>
        <div className="min-w-0">
          <Stars value={rating} />
          <p className="mt-1 text-sm text-muted-foreground">
            {reviewCount.toLocaleString("en-US")} reviews
          </p>
        </div>
      </div>

      <ul className="overflow-hidden rounded-xl border border-input bg-card">
        {reviews.map((review, index) => (
          <li
            key={review.id}
            className={cn("flex gap-3.5 px-4 py-4", index > 0 && "border-t")}
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-brand">
              {initials(review.customerName)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                <div className="min-w-0">
                  <p className="font-medium">{review.customerName}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatDate(review.createdAt)}
                    {review.serviceName ? ` · ${review.serviceName}` : ""}
                  </p>
                </div>
                <Stars value={review.rating} />
              </div>
              {review.title ? (
                <p className="mt-2.5 text-sm font-medium">{review.title}</p>
              ) : null}
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{review.body}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
