"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Loader2, Lock, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type CrewRoleBadge = "Lead technician" | "Technician" | "Contractor";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/**
 * One assigned person on an estimate, job or fixed-service order: real name, trade, role badge,
 * and Chat · Change · Remove. The same card on all three screens (client), so the crew looks and
 * works the same everywhere. Extra per-screen bits (pay, edit terms, check-in state) go in `status`,
 * `details` and `actions`.
 */
export function CrewMemberCard({
  kind,
  badge,
  name,
  href,
  trade,
  status,
  details,
  chat,
  chatUnavailable,
  actions,
  onChange,
  onRemove,
  changeLabel = "Change",
  disabled = false,
  lockHint,
  removing = false,
}: {
  kind: "technician" | "contractor";
  badge: CrewRoleBadge;
  name: string;
  /** Link on the name (team member / contractor profile). */
  href?: string;
  trade?: string;
  /** Next to the name, e.g. "Checked in". */
  status?: ReactNode;
  /** Lines under the trade (schedule, contractor window / pay terms…). */
  details?: ReactNode;
  /** The Chat button for this person (TechChatButton). */
  chat?: ReactNode;
  /** Why Chat isn't offered (e.g. no portal login yet) — shown as a disabled Chat button. */
  chatUnavailable?: string;
  /** Extra buttons before Change (Pay, Edit terms…). */
  actions?: ReactNode;
  onChange?: () => void;
  onRemove?: () => void;
  changeLabel?: string;
  /** Change / Remove locked (closed record, person on the clock…); `lockHint` says why. */
  disabled?: boolean;
  lockHint?: string;
  removing?: boolean;
}) {
  const isTech = kind === "technician";
  return (
    <div
      data-crew-card={kind}
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 shadow-xs",
        isTech
          ? "border-primary/15 bg-gradient-to-r from-primary/[0.07] via-primary/[0.03] to-transparent"
          : "border-input bg-background",
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
            isTech ? "bg-primary text-primary-foreground" : "bg-slate-700 text-white",
          )}
          aria-hidden
        >
          {initials(name)}
        </span>
        <div className="min-w-0">
          <span
            className={cn(
              "inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase",
              badge === "Lead technician" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
            )}
          >
            {badge}
          </span>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            {href ? (
              <Link href={href} className="truncate text-sm font-semibold text-foreground hover:underline">
                {name}
              </Link>
            ) : (
              <p className="truncate text-sm font-semibold text-foreground">{name}</p>
            )}
            {status}
          </div>
          {trade ? <p className="mt-0.5 text-xs text-muted-foreground">{trade}</p> : null}
          {details}
        </div>
      </div>
      {/* Phones: equal-width buttons in one row; the lock reason shows as text (no tooltips on touch). */}
      <div className="grid w-full auto-cols-fr grid-flow-col items-center gap-2 *:w-full sm:flex sm:w-auto sm:flex-wrap sm:*:w-auto">
        {chat ??
          (chatUnavailable ? (
            <Button size="sm" variant="outline" className="h-8 bg-background" disabled title={chatUnavailable}>
              <MessageSquare className="size-3.5" />
              Chat
            </Button>
          ) : null)}
        {actions}
        {onChange ? (
          <Button
            size="sm"
            variant="outline"
            className="h-8 bg-background"
            disabled={disabled || removing}
            title={lockHint}
            onClick={onChange}
          >
            {disabled ? <Lock className="size-3.5" /> : null}
            {changeLabel}
          </Button>
        ) : null}
        {onRemove ? (
          <Button
            size="sm"
            variant="ghost"
            className="h-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
            disabled={disabled || removing}
            title={lockHint}
            aria-label={`Remove ${name}`}
            onClick={onRemove}
          >
            {removing ? <Loader2 className="size-3.5 animate-spin" /> : disabled ? <Lock className="size-3.5" /> : null}
            {removing ? "Removing…" : "Remove"}
          </Button>
        ) : null}
      </div>
      {disabled && lockHint ? (
        <p className="flex basis-full items-center gap-1.5 text-xs text-muted-foreground sm:hidden">
          <Lock className="size-3.5 shrink-0" aria-hidden />
          {lockHint}
        </p>
      ) : null}
    </div>
  );
}
