"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { MessageSquare, Search, X } from "lucide-react";
import { getData } from "@/components/api/apiFuntions";
import { publicApi } from "@/components/api/ApiRoutesFile";
import { ExternalRatingSummary, Stars, initials } from "@/components/marketplace/provider-reviews";
import { PortalPagination } from "@/components/portal/portal-pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import type { ExternalRating } from "@/lib/types";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 5;
const STARS = [5, 4, 3, 2, 1] as const;

const RATING_OPTIONS = [
  { value: "", label: "All ratings" },
  ...STARS.map((star) => ({ value: String(star), label: star === 1 ? "1 star" : `${star} stars` })),
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "highest", label: "Highest rated" },
  { value: "lowest", label: "Lowest rated" },
];

type PublicReview = {
  id: string;
  customerName: string;
  rating: number;
  title: string;
  review: string;
  images: string[];
  serviceName: string;
  providerResponse: string;
  providerRespondedAt?: string | null;
  reviewedAt: string;
};

type ReviewsResponse = {
  data: PublicReview[];
  summary: {
    average: number;
    totalReviews: number;
    starDistribution: Record<string, number>;
  };
  pagination: { totalRecords: number; totalPages: number };
};

type Filters = { page: number; rating: string; sort: string; search: string };

const reviewsLabel = (count: number) =>
  `${count.toLocaleString("en-US")} ${count === 1 ? "review" : "reviews"}`;

function RatingSummary({
  summary,
  companyName,
  activeRating,
  onRatingSelect,
}: {
  summary: ReviewsResponse["summary"];
  companyName: string;
  activeRating: string;
  onRatingSelect: (rating: string) => void;
}) {
  return (
    <div className="grid gap-4 rounded-xl border border-input bg-card p-4 sm:grid-cols-[13rem_minmax(0,1fr)] sm:items-center sm:gap-6">
      <div className="min-w-0">
        <p className="text-4xl font-semibold tracking-tight">{summary.average.toFixed(1)}</p>
        <div className="mt-1.5">
          <Stars value={summary.average} />
        </div>
        <p className="mt-1.5 text-sm break-words text-muted-foreground">
          {reviewsLabel(summary.totalReviews)} for{" "}
          <span className="font-medium text-foreground">{companyName}</span>
        </p>
      </div>
      <div className="flex flex-col">
        {STARS.map((star) => {
          const count = summary.starDistribution[String(star)] ?? 0;
          const percent = summary.totalReviews ? (count / summary.totalReviews) * 100 : 0;
          const active = activeRating === String(star);
          return (
            <button
              key={star}
              type="button"
              disabled={!count && !active}
              aria-pressed={active}
              aria-label={`Show ${star} star reviews (${count})`}
              onClick={() => onRatingSelect(active ? "" : String(star))}
              className={cn(
                "flex items-center gap-3 rounded-md px-2 py-1 text-sm transition-colors enabled:hover:bg-muted",
                active && "bg-secondary",
              )}
            >
              <span className="w-12 shrink-0 text-left text-muted-foreground">
                {star === 1 ? "1 star" : `${star} stars`}
              </span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <span className="block h-full rounded-full bg-warning" style={{ width: `${percent}%` }} />
              </span>
              <span className="w-8 shrink-0 text-right tabular-nums text-muted-foreground">{count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ReviewItem({ review, companyName }: { review: PublicReview; companyName: string }) {
  return (
    <li className="flex gap-3.5 px-4 py-4 not-first:border-t">
      <span
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-brand"
        aria-hidden="true"
      >
        {initials(review.customerName)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <div className="min-w-0">
            <p className="font-medium break-words">{review.customerName}</p>
            <p className="mt-0.5 text-xs break-words text-muted-foreground">
              Reviewed <span className="font-medium text-foreground">{companyName}</span>
              {" · "}
              <span className="whitespace-nowrap">{formatDate(review.reviewedAt)}</span>
            </p>
          </div>
          <span className="flex items-center gap-1.5">
            <Stars value={review.rating} />
            <span className="text-sm font-medium tabular-nums">{review.rating.toFixed(1)}</span>
          </span>
        </div>
        {review.serviceName ? (
          <p className="mt-2 inline-block rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {review.serviceName}
          </p>
        ) : null}
        {review.title ? <p className="mt-2 text-sm font-medium break-words">{review.title}</p> : null}
        {review.review ? (
          <p className="mt-1 text-sm leading-6 break-words whitespace-pre-line text-muted-foreground">
            {review.review}
          </p>
        ) : !review.title ? (
          <p className="mt-2 text-sm text-muted-foreground">Rating only, no written comment.</p>
        ) : null}
        {review.images.length ? (
          <ul className="mt-3 flex flex-wrap gap-2">
            {review.images.map((src, index) => (
              <li key={`${src}-${index}`}>
                <a
                  href={src}
                  target="_blank"
                  rel="noreferrer"
                  className="relative block size-16 overflow-hidden rounded-lg border border-input"
                >
                  <Image
                    src={src}
                    alt={`Photo ${index + 1} from ${review.customerName}`}
                    fill
                    unoptimized
                    sizes="64px"
                    className="object-cover"
                  />
                </a>
              </li>
            ))}
          </ul>
        ) : null}
        {review.providerResponse ? (
          <div className="mt-3 rounded-lg border border-border-soft bg-muted/40 px-3 py-2.5">
            <p className="flex flex-wrap items-center gap-x-1.5 text-xs font-medium">
              <MessageSquare className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
              Reply from {companyName}
              {review.providerRespondedAt ? (
                <span className="font-normal text-muted-foreground">
                  · {formatDate(review.providerRespondedAt)}
                </span>
              ) : null}
            </p>
            <p className="mt-1 text-sm leading-6 break-words whitespace-pre-line text-muted-foreground">
              {review.providerResponse}
            </p>
          </div>
        ) : null}
      </div>
    </li>
  );
}

function ReviewsSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading reviews">
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-10 w-full rounded-lg" />
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}

/**
 * Customer reviews on a live Pro profile: summary with star rows, search, star filter, sort and
 * pages. All of it runs in the API, which leaves out reviews an admin has hidden.
 */
export function ProviderReviewsBrowser({
  providerId,
  companyName,
  reviewCount,
  externalRating,
}: {
  providerId: string;
  companyName: string;
  reviewCount: number;
  /** Business rating from its listing source: shown on its own, never mixed into ours. */
  externalRating?: ExternalRating | null;
}) {
  const external = externalRating && externalRating.average > 0 ? externalRating : null;
  const [filters, setFilters] = useState<Filters>({ page: 1, rating: "", sort: "newest", search: "" });
  const [searchInput, setSearchInput] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [response, setResponse] = useState<ReviewsResponse | null>(null);
  // Which request finished last, and how: anything else means one is still running.
  const [settled, setSettled] = useState<{ key: string; failed: boolean }>({ key: "", failed: false });
  const topRef = useRef<HTMLDivElement>(null);

  const requestKey = JSON.stringify([providerId, filters, attempt]);
  const loading = settled.key !== requestKey;
  const failed = !loading && settled.failed;
  const hasReviews = reviewCount > 0;

  useEffect(() => {
    const next = searchInput.trim();
    const timer = window.setTimeout(() => {
      setFilters((current) => (current.search === next ? current : { ...current, search: next, page: 1 }));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!hasReviews) return;
    let cancelled = false;
    getData<ReviewsResponse>(
      publicApi.professionalReviews(providerId),
      {
        page: filters.page,
        limit: PAGE_SIZE,
        sort: filters.sort,
        ...(filters.rating ? { rating: filters.rating } : {}),
        ...(filters.search ? { search: filters.search } : {}),
      },
      { silent: true },
    )
      .then((result) => {
        if (cancelled) return;
        setResponse(result);
        setSettled({ key: requestKey, failed: false });
      })
      .catch(() => {
        if (!cancelled) setSettled({ key: requestKey, failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [filters, hasReviews, providerId, requestKey]);

  const updateFilters = (change: Partial<Filters>) =>
    setFilters((current) => ({ ...current, page: 1, ...change }));

  const clearFilters = () => {
    setSearchInput("");
    updateFilters({ rating: "", search: "" });
  };

  const changePage = (page: number) => {
    updateFilters({ page });
    topRef.current?.scrollIntoView({ block: "start" });
  };

  const externalSummary = external ? <ExternalRatingSummary external={external} /> : null;

  if (!hasReviews || (response && !response.summary.totalReviews)) {
    return (
      <div className="flex flex-col gap-3">
        {externalSummary}
        <p className="text-sm text-muted-foreground">
          {external
            ? "Reviews from Request Service customers will appear here when they finish jobs with this company."
            : "Reviews will appear here when customers finish jobs with this company."}
        </p>
      </div>
    );
  }

  const retry = (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-input bg-card px-4 py-8 text-center">
      <p className="text-sm text-muted-foreground">We couldn&apos;t load the reviews.</p>
      <Button type="button" variant="outline" onClick={() => setAttempt((count) => count + 1)}>
        Try again
      </Button>
    </div>
  );

  if (!response) {
    return (
      <div className="flex flex-col gap-4">
        {externalSummary}
        {failed ? retry : <ReviewsSkeleton />}
      </div>
    );
  }

  const filtered = Boolean(filters.rating || filters.search);
  const matches = response.pagination.totalRecords;

  return (
    <div className="flex flex-col gap-4">
      {externalSummary}
      <RatingSummary
        summary={response.summary}
        companyName={companyName}
        activeRating={filters.rating}
        onRatingSelect={(rating) => updateFilters({ rating })}
      />

      <div ref={topRef} className="flex scroll-mt-24 flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={searchInput}
            maxLength={100}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search reviews…"
            aria-label={`Search reviews for ${companyName}`}
            className="bg-card pr-9 pl-9"
          />
          {searchInput ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchInput("")}
              className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:flex sm:shrink-0">
          <OptionSelect
            aria-label="Filter by star rating"
            options={RATING_OPTIONS}
            value={filters.rating}
            onValueChange={(rating) => updateFilters({ rating })}
            className="bg-card data-[size=default]:h-10 sm:w-34"
          />
          <OptionSelect
            aria-label="Sort reviews"
            options={SORT_OPTIONS}
            value={filters.sort}
            onValueChange={(sort) => updateFilters({ sort })}
            className="bg-card data-[size=default]:h-10 sm:w-38"
          />
        </div>
      </div>

      {filtered && !failed ? (
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground" aria-live="polite">
          {loading ? "Searching…" : `${reviewsLabel(matches)} found`}
          <button type="button" onClick={clearFilters} className="font-medium text-primary hover:underline">
            Clear filters
          </button>
        </p>
      ) : null}

      {failed ? (
        retry
      ) : response.data.length ? (
        <div
          className={cn(
            "overflow-hidden rounded-xl border border-input bg-card transition-opacity",
            loading && "opacity-60",
          )}
          aria-busy={loading}
        >
          <ul>
            {response.data.map((review) => (
              <ReviewItem key={review.id} review={review} companyName={companyName} />
            ))}
          </ul>
          <PortalPagination
            page={filters.page}
            pageSize={PAGE_SIZE}
            total={matches}
            totalPages={response.pagination.totalPages}
            onPageChange={changePage}
            itemName="reviews"
            className="px-4 py-3"
          />
        </div>
      ) : (
        <p className="rounded-xl border border-input bg-card px-4 py-8 text-center text-sm text-muted-foreground">
          {loading ? "Searching…" : "No reviews match your search or filter."}
        </p>
      )}
    </div>
  );
}
