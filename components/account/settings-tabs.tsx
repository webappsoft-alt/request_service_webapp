"use client";

import { Suspense, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export type SettingsTab = {
  value: string;
  label: string;
  icon: LucideIcon;
  content: ReactNode;
  /** Stay in the page while another tab is open (hidden), e.g. for layouts that measure themselves. */
  keepMounted?: boolean;
};

type SettingsTabsProps = { tabs: SettingsTab[]; className?: string };

/** The open tab is kept in the address (?tab=sign-ins), so a refresh or a shared link opens it again. */
function TabsFromUrl({ tabs, className }: SettingsTabsProps) {
  const pathname = usePathname();
  const asked = useSearchParams().get("tab");
  const current = tabs.find((tab) => tab.value === asked)?.value || tabs[0].value;

  return (
    <Tabs
      value={current}
      onValueChange={(value) =>
        window.history.replaceState(null, "", value === tabs[0].value ? pathname : `${pathname}?tab=${value}`)
      }
      className={cn("gap-6", className)}
    >
      {/* Phones: the tabs scroll sideways instead of wrapping. */}
      <div className="overflow-x-auto border-b border-input [scrollbar-width:none]">
        <TabsList variant="line" className="h-auto min-w-full justify-start gap-0 p-0 group-data-horizontal/tabs:h-auto">
          {tabs.map(({ value, label, icon: Icon }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="h-11 flex-none rounded-none px-4 group-data-horizontal/tabs:after:bottom-0 data-active:text-primary data-active:after:bg-primary"
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {tabs.map((tab) => (
        <TabsContent
          key={tab.value}
          value={tab.value}
          forceMount={tab.keepMounted || undefined}
          className="outline-none data-[state=inactive]:hidden"
        >
          {tab.content}
        </TabsContent>
      ))}
    </Tabs>
  );
}

/** Settings tabs shared by the customer and Pro Settings pages. */
export function SettingsTabs(props: SettingsTabsProps) {
  return (
    <Suspense fallback={null}>
      <TabsFromUrl {...props} />
    </Suspense>
  );
}

/** One titled box on a settings tab. */
export function SettingsCard({
  title,
  icon,
  description,
  children,
}: {
  title: string;
  icon: ReactNode;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-input bg-card shadow-xs">
      <div className="border-b border-input px-4 py-3 sm:px-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          {icon}
          {title}
        </h2>
        {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
      </div>
      <div className="px-4 py-4 sm:px-5">{children}</div>
    </section>
  );
}
