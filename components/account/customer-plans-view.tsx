"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Gift, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { PortalPage } from "@/components/portal/portal-page";
import { StatusPill, type StatusPillTone } from "@/components/portal/status-pill";
import { Button } from "@/components/ui/button";
import { CenteredSpinner } from "@/components/ui/spinner";
import { getCustomerRewards, type CustomerRewards, type ReferralStatus } from "@/lib/api/customer-portal";
import { useCachedResource } from "@/lib/client-cache";
import { customerPaths } from "@/lib/customer-paths";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

const MEMBERSHIP_LABEL: Record<string, string> = {
  standard: "Standard member",
  priority: "Priority member",
};

const REFERRAL_STATUS: Record<ReferralStatus, { label: string; tone: StatusPillTone }> = {
  pending: { label: "Waiting for approval", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  handled: { label: "Reward given", tone: "success" },
  rejected: { label: "Not approved", tone: "neutral" },
};

/** Credit balance, share link + code, and every friend who joined with it. Credit is added only after an admin approves. */
function InviteFriends({ data }: { data: CustomerRewards }) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState<"link" | "code" | null>(null);

  useEffect(() => {
    // window is only known in the browser; read it after mount.
    setOrigin(window.location.origin);
  }, []);

  const link = data.referralCode && origin ? `${origin}/register?ref=${encodeURIComponent(data.referralCode)}` : "";
  const reward = data.rewardAmount ? `$${data.rewardAmount}` : "";
  const referrals = data.referrals || [];
  const counts = data.referralCounts;

  async function copy(kind: "link" | "code", value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      toast.success(kind === "link" ? "Link copied" : "Code copied");
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      toast.error(`Couldn't copy. Select the ${kind} and copy it.`);
    }
  }

  const stats = [
    { label: data.referredCount === 1 ? "person joined" : "people joined", value: data.referredCount },
    ...(counts
      ? [
          { label: "waiting for approval", value: counts.pending },
          { label: "approved", value: counts.approved + counts.handled },
        ]
      : []),
  ];

  return (
    <section className="rounded-xl border border-input bg-card shadow-xs">
      <div className="flex items-center gap-2 border-b border-input px-4 py-3 sm:px-5">
        <Gift className="size-4 text-primary" aria-hidden />
        <h2 className="text-sm font-semibold">{reward ? `Refer a friend, get ${reward}` : "Invite friends"}</h2>
      </div>
      <div className="space-y-3 px-4 py-3 sm:px-5">
        <p className="text-sm text-muted-foreground">
          Share your link or code. A friend who creates an account with it shows up here.
          {reward ? ` Our team checks each one, and adds ${reward} to your credit after approving it.` : ""}
        </p>
        {data.creditBalance != null ? (
          <div className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5">
            <p className="text-xs text-muted-foreground">Your credit balance</p>
            <p className="text-2xl font-semibold text-primary tabular-nums">{formatMoney(data.creditBalance)}</p>
            <p className="text-xs text-muted-foreground">Credit isn&apos;t taken off invoices automatically.</p>
          </div>
        ) : null}
        {link ? (
          <>
            <div className="flex gap-2">
              <input
                readOnly
                value={link}
                aria-label="Your invite link"
                onFocus={(event) => event.currentTarget.select()}
                className="h-9 min-w-0 flex-1 rounded-md border border-input bg-muted/40 px-3 text-sm"
              />
              <Button size="sm" variant="outline" className="h-9" onClick={() => void copy("link", link)}>
                {copied === "link" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                {copied === "link" ? "Copied" : "Copy"}
              </Button>
            </div>
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">Your code:</span>
              <span className="font-mono font-semibold tracking-wider">{data.referralCode}</span>
              <button
                type="button"
                className="text-xs font-medium text-primary hover:underline"
                onClick={() => void copy("code", data.referralCode)}
              >
                {copied === "code" ? "Copied" : "Copy code"}
              </button>
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Your link isn&apos;t available right now.</p>
        )}
        <dl className="flex flex-wrap gap-x-8 gap-y-2 rounded-lg bg-muted/40 px-3 py-2.5">
          {stats.map((item) => (
            <div key={item.label} className="flex flex-col-reverse">
              <dt className="text-xs text-muted-foreground">{item.label}</dt>
              <dd className="text-2xl font-semibold tabular-nums">{item.value}</dd>
            </div>
          ))}
        </dl>
        {referrals.length ? (
          <ul className="max-h-72 divide-y divide-input overflow-y-auto" aria-label="Friends who joined">
            {referrals.map((row) => {
              const status = REFERRAL_STATUS[row.status] || REFERRAL_STATUS.pending;
              return (
                <li key={row.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{row.name}</span>
                    {row.joinedAt ? (
                      <span className="block text-xs text-muted-foreground">Joined {formatDate(row.joinedAt)}</span>
                    ) : null}
                  </span>
                  <StatusPill
                    label={row.creditedAt ? `${formatMoney(row.rewardAmount)} credit added` : status.label}
                    tone={status.tone}
                  />
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </section>
  );
}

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
  const memberships = (data?.memberships || []).filter((item) => item.membership && item.membership !== "none");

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

          <InviteFriends data={data} />
        </div>
      )}
    </PortalPage>
  );
}
