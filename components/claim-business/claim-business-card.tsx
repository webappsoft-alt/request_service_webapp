import Link from "next/link";
import { ArrowRight, Building2, MapPin, Phone, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { businessCategoryLabel, type ClaimBusiness } from "@/lib/data/claim-businesses";
import { publicPaths } from "@/lib/public-paths";

/** One open (unclaimed) business in the Claim your business directory. */
export function ClaimBusinessCard({ business }: { business: ClaimBusiness }) {
  const place = [business.city, business.state].filter(Boolean).join(", ");
  const href = publicPaths.claimBusiness(business.slug);
  return (
    <li className="group flex h-full flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-xs transition-shadow hover:shadow-md">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Building2 className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-2 text-base font-semibold leading-snug text-foreground">
            <Link href={href} className="transition-colors hover:text-primary">
              {business.name}
            </Link>
          </h2>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">{businessCategoryLabel(business)}</p>
        </div>
      </div>

      <ul className="flex flex-col gap-1.5 text-sm text-muted-foreground">
        {place ? (
          <li className="flex items-center gap-2">
            <MapPin className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {place}
              {business.zip ? ` ${business.zip}` : ""}
            </span>
          </li>
        ) : null}
        {business.phone ? (
          <li className="flex items-center gap-2">
            <Phone className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{business.phone}</span>
          </li>
        ) : null}
        {business.rating > 0 ? (
          <li className="flex items-center gap-2">
            <Star className="size-4 shrink-0 fill-amber-400 text-amber-400" aria-hidden="true" />
            <span>
              {business.rating.toFixed(1)}
              {business.reviewsCount ? ` · ${business.reviewsCount.toLocaleString()} reviews` : ""}
            </span>
          </li>
        ) : null}
      </ul>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-4">
        {business.actionState === "pending" ? (
          <Badge variant="secondary">Claim pending review</Badge>
        ) : (
          <Badge variant="outline">Unclaimed</Badge>
        )}
        <Link
          href={href}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          aria-label={`${business.actionState === "pending" ? "View" : "Claim"} ${business.name}`}
        >
          {business.actionState === "pending" ? "View" : "Claim Business"}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </li>
  );
}
