"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Gift, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { PortalPage } from "@/components/portal/portal-page";
import { Button } from "@/components/ui/button";
import { CenteredSpinner } from "@/components/ui/spinner";
import { getCustomerRewards, type CustomerRewards } from "@/lib/api/customer-portal";
import { useCachedResource } from "@/lib/client-cache";
import { customerPaths } from "@/lib/customer-paths";
import { cn } from "@/lib/utils";

const MEMBERSHIP_LABEL: Record<string, string> = {
  standard: "Standard member",
  priority: "Priority member",
};

/**
 * Plans & rewards: membership labels your pros set on their customer record, and your own
 * referral link. Only real data — no points or perks are shown that the platform doesn't track.
 */
export function CustomerPlansView() {
  // Cached: instant on revisit, refreshed in the background.
  const { data: cached, error } = useCachedResource<CustomerRewards>("customer:rewards", getCustomerRewards, {
    errorText: extractErrorMessage,
  });
  const data = cached ?? null;
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // window is only known in the browser; read it after mount.
    setOrigin(window.location.origin);
  }, []);

  const link = data?.referralCode && origin ? `${origin}/register?ref=${encodeURIComponent(data.referralCode)}` : "";
  const memberships = (data?.memberships || []).filter((item) => item.membership && item.membership !== "none");

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success("Link copied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy. Select the link and copy it.");
    }
  }

  return (
    <PortalPage eyebrow="Plans & rewards" title="Plans & rewards" description="Memberships with your pros and your invite link.">
      {error ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</p>
      ) : !data ? (
        <CenteredSpinner label="Loading…" className="min-h-64" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-input bg-card shadow-xs">
            <div className="flex items-center gap-2 border-b border-input px-4 py-3 sm:px-5">
              <ShieldCheck className="size-4 text-primary" aria-hidden />
              <h2 className="text-sm font-semibold">Memberships</h2>
            </div>
            <div className="px-4 py-3 sm:px-5">
              {memberships.length ? (
                <ul className="divide-y divide-input">
                  {memberships.map((item) => (
                    <li key={item.provider.id} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="min-w-0 truncate text-sm font-medium">{item.provider.companyName || "Your pro"}</span>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium",
                          item.membership === "priority" ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary",
                        )}
                      >
                        {MEMBERSHIP_LABEL[item.membership] || item.membership}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-2 text-sm text-muted-foreground">
                  You don&apos;t have a membership plan with a pro yet. Pros who offer plans (like yearly tune-ups) can add you to one —
                  ask them in{" "}
                  <Link href={customerPaths.messages} className="font-medium text-primary hover:underline">
                    Messages
                  </Link>
                  .
                </p>
              )}
              <p className="pt-2 text-xs text-muted-foreground">Plan benefits and prices are set by each pro.</p>
            </div>
          </section>

          <section className="rounded-xl border border-input bg-card shadow-xs">
            <div className="flex items-center gap-2 border-b border-input px-4 py-3 sm:px-5">
              <Gift className="size-4 text-primary" aria-hidden />
              <h2 className="text-sm font-semibold">Invite friends</h2>
            </div>
            <div className="space-y-3 px-4 py-3 sm:px-5">
              <p className="text-sm text-muted-foreground">Share your link. When someone creates an account with it, they&apos;re counted here.</p>
              {link ? (
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={link}
                    aria-label="Your invite link"
                    onFocus={(event) => event.currentTarget.select()}
                    className="h-9 min-w-0 flex-1 rounded-md border border-input bg-muted/40 px-3 text-sm"
                  />
                  <Button size="sm" variant="outline" className="h-9" onClick={() => void copyLink()}>
                    {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Your link isn&apos;t available right now.</p>
              )}
              <div className="rounded-lg bg-muted/40 px-3 py-2.5">
                <p className="text-2xl font-semibold tabular-nums">{data.referredCount}</p>
                <p className="text-xs text-muted-foreground">{data.referredCount === 1 ? "person joined" : "people joined"} with your link</p>
              </div>
            </div>
          </section>
        </div>
      )}
    </PortalPage>
  );
}
