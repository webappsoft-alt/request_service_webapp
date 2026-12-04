"use client";

import type { ReactElement } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, LayoutDashboard, Menu } from "lucide-react";
import {
  formatPendingBadgeCount,
  useCustomerPendingBadge,
} from "@/components/account/use-customer-pending-badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { Logo } from "@/components/layout/logo";
import { UserAccountMenu } from "@/components/layout/user-account-menu";
import { ProHeader } from "@/components/pro/pro-header";
import { primaryNav, secondaryNav } from "@/lib/data/navigation";
import { customerPaths } from "@/lib/customer-paths";
import { isProMarketingPath, proPaths } from "@/lib/pro-paths";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/store/hooks";
import {
  selectAuth,
  selectAuthUser,
  selectIsAuthenticated,
} from "@/store/authSlice";
import { handleUserLogout } from "@/components/api/apiFuntions";

export function SiteHeader() {
  const pathname = usePathname();
  // Pro marketing (/pros/*) and Pro auth (/pro/*) share the Pro header; /pros/[slug] is a customer page.
  const onPro = pathname === "/pro" || pathname.startsWith("/pro/") || isProMarketingPath(pathname);

  if (onPro) {
    return <ProHeader />;
  }

  return <CustomerSiteHeader pathname={pathname} />;
}

function PendingCountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white shadow-sm ring-2 ring-card"
      aria-label={`${count} pending notifications`}
    >
      {formatPendingBadgeCount(count)}
    </span>
  );
}

function CustomerSiteHeader({ pathname }: { pathname: string }) {
  const auth = useAppSelector(selectAuth);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const user = useAppSelector(selectAuthUser);
  const showAccount = Boolean(user && (isAuthenticated || auth.token));

  return (
    <header className="sticky top-0 z-40 bg-card shadow-[0_1px_2px_rgba(15,23,42,0.05),0_4px_14px_-8px_rgba(15,23,42,0.14)] dark:shadow-[0_1px_0_rgba(255,255,255,0.06),0_6px_16px_-10px_rgba(0,0,0,0.6)]">
      <div className="container-site flex h-17 items-center justify-between gap-6">
        {/* Brand slogan under the name on every customer page (client: same header everywhere).
            Previous: home page only — tagline={pathname === "/" ? "Find the Right Pro. Get the Job Done." : undefined} */}
        <Logo tagline="Find the Right Pro. Get the Job Done." />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {primaryNav.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative px-3 py-2 text-sm font-medium transition-colors hover:text-foreground",
                  isActive
                    ? "text-foreground after:absolute after:bottom-0.5 after:left-1/2 after:h-0.5 after:w-4 after:-translate-x-1/2 after:rounded-full after:bg-primary"
                    : "text-muted-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <ThemeToggle />
          {!auth.hydrated ? (
            <div
              className="size-9 animate-pulse rounded-full bg-muted"
              aria-hidden="true"
            />
          ) : (
            <HeaderActions showAccount={showAccount} user={user} />
          )}
        </div>
        <Sheet>
          <SheetTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="relative lg:hidden"
              aria-label="Open menu"
            >
              <Menu />
              <MobileMenuPendingDot />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-80 data-[side=right]:w-80 data-[side=right]:max-w-[85vw]">
            <SheetHeader>
              <SheetTitle>Menu</SheetTitle>
            </SheetHeader>
            <div className="flex flex-col gap-1 overflow-y-auto px-4 pb-6">
              {[...primaryNav, ...secondaryNav].map((item) => {
                const isActive =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <SheetClose asChild key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "rounded-md px-2 py-2 text-sm font-medium hover:bg-muted",
                        isActive && "bg-muted text-foreground ring-1 ring-border",
                      )}
                    >
                      {item.label}
                    </Link>
                  </SheetClose>
                );
              })}
              <div className="flex items-center justify-between px-2 py-2 text-sm font-medium text-muted-foreground">
                <span>Theme</span>
                <ThemeToggle />
              </div>
              <Separator className="my-2" />
              {auth.hydrated ? (
                <HeaderActions
                  showAccount={showAccount}
                  user={user}
                  stacked
                  closeOnNavigate
                />
              ) : (
                <p className="px-2 text-sm text-muted-foreground">Loading…</p>
              )}
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}

function MobileMenuPendingDot() {
  const auth = useAppSelector(selectAuth);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const user = useAppSelector(selectAuthUser);
  const showAccount = Boolean(user && (isAuthenticated || auth.token));
  const isProvider = Boolean(user && user.role === "provider");
  const { pendingCount } = useCustomerPendingBadge(
    Boolean(auth.hydrated && showAccount && !isProvider),
  );
  return <PendingCountBadge count={pendingCount} />;
}

function HeaderActions({
  showAccount,
  user,
  stacked = false,
  closeOnNavigate = false,
}: {
  showAccount: boolean;
  user: ReturnType<typeof selectAuthUser>;
  stacked?: boolean;
  closeOnNavigate?: boolean;
}) {
  const isProvider = Boolean(user && user.role === "provider");
  // Dashboard badge = unread notifications, the same number as the bell inside the dashboard.
  // Unread messages are already counted on the avatar, so they are not added here too.
  const { unreadNotifications: pendingCount } = useCustomerPendingBadge(
    Boolean(showAccount && user && !isProvider),
  );

  const wrap = (node: ReactElement) =>
    closeOnNavigate ? <SheetClose asChild>{node}</SheetClose> : node;

  if (showAccount && user) {
    const settingsHref = isProvider
      ? "/pro/dashboard/settings"
      : customerPaths.settings;

    const onLogout = () =>
      handleUserLogout({
        skipRedirect: false,
      });

    if (stacked) {
      return (
        <div className="flex flex-col gap-2">
          <p className="px-2 text-sm font-medium">
            {[user.firstName, user.lastName].filter(Boolean).join(" ") ||
              String(user.email || "Account")}
          </p>
          {user.email ? (
            <p className="px-2 text-xs text-muted-foreground">{String(user.email)}</p>
          ) : null}
          {isProvider
            ? wrap(
                <Button asChild>
                  <Link href={proPaths.dashboard}>Dashboard</Link>
                </Button>,
              )
            : (
                <>
                  {wrap(
                    // Label centred like Messages / Settings; the count badge sits on the right edge.
                    <Button asChild className="relative justify-center">
                      <Link href={customerPaths.dashboard}>
                        <span>Dashboard</span>
                        {pendingCount > 0 ? (
                          <span className="absolute top-1/2 right-3 inline-flex h-5 -translate-y-1/2 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">
                            {formatPendingBadgeCount(pendingCount)}
                          </span>
                        ) : null}
                      </Link>
                    </Button>,
                  )}
                  {wrap(
                    <Button variant="outline" asChild>
                      <Link href={customerPaths.messages}>Messages</Link>
                    </Button>,
                  )}
                </>
              )}
          {wrap(
            <Button variant="outline" asChild>
              <Link href={settingsHref}>Settings</Link>
            </Button>,
          )}
          {closeOnNavigate ? (
            <SheetClose asChild>
              <Button variant="ghost" onClick={onLogout}>
                Log out
              </Button>
            </SheetClose>
          ) : (
            <Button variant="ghost" onClick={onLogout}>
              Log out
            </Button>
          )}
        </div>
      );
    }

    return (
      <div className="flex items-center gap-2">
        {/* Round pill, same style as the dashboard's "Back to site" button (icon disc + label + ↗).
            Previous: a plain outlined "Dashboard" text button. */}
        {!isProvider ? (
          <Link
            href={customerPaths.dashboard}
            aria-label={pendingCount > 0 ? `Dashboard, ${pendingCount} pending` : "Dashboard"}
            className="group relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-primary/10 pr-3 pl-1 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground dark:bg-primary/20"
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors group-hover:bg-primary-foreground group-hover:text-primary">
              <LayoutDashboard className="size-3.5" aria-hidden />
            </span>
            Dashboard
            <ArrowUpRight className="size-3.5 opacity-70" aria-hidden />
            <PendingCountBadge count={pendingCount} />
          </Link>
        ) : null}
        {/* One badge in the site header: the Dashboard button carries it. */}
        <UserAccountMenu user={user} hideAvatarBadge />
      </div>
    );
  }

  return (
    <>
      {wrap(
        <Button
          variant="outline"
          asChild
          className="border-primary text-primary hover:bg-primary/5 hover:text-primary"
        >
          <Link href="/login">Login/ Signup</Link>
        </Button>,
      )}
      {wrap(
        <Button asChild>
          <Link href={proPaths.home}>Join as Pro</Link>
        </Button>,
      )}
    </>
  );
}
