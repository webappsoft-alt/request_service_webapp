"use client";

import Link from "next/link";
import type { ReactNode } from "react";

/**
 * The link around a service job card that needs a click handler (stash the listing before navigating, or
 * a card without its own page). Client component: an `onClick` can't be passed from a Server Component,
 * which is what broke every /services/{category}/{job} page.
 */
export function ServiceJobLink({
  href,
  className,
  onBeforeNavigate,
  children,
}: {
  /** Empty or "#" = the card has no page of its own. */
  href?: string;
  className?: string;
  onBeforeNavigate?: () => void;
  children: ReactNode;
}) {
  const canNavigate = Boolean(href && href !== "#");
  return (
    <Link
      href={canNavigate ? href! : "#"}
      onClick={(event) => {
        onBeforeNavigate?.();
        if (!canNavigate) event.preventDefault();
      }}
      className={className}
    >
      {children}
    </Link>
  );
}
