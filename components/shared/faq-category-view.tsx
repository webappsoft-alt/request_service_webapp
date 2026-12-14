"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { Accordion as AccordionPrimitive } from "radix-ui";
import { ArrowRight, MinusIcon, PlusIcon } from "lucide-react";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";
import { AccordionContent } from "@/components/ui/accordion";
import { FaqListSkeleton } from "@/components/shared/loading-skeletons";
import { JsonLd } from "@/components/seo/json-ld";
import { faqJsonLd } from "@/lib/json-ld";
import {
  groupFaqsByCategory,
  type CategorizedFaq,
  type PublicFaqAudience,
} from "@/lib/faq-categories";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  fetchCustomerFaqs,
  selectCustomerFaqs,
  selectCustomerFaqsLoaded,
} from "@/store/customerFaqsSlice";
import {
  fetchProviderFaqs,
  selectProviderFaqs,
  selectProviderFaqsLoaded,
} from "@/store/providerFaqsSlice";

/*
 * Selected category lives in the URL hash (/faq#billing, /pros/faq#verification) so a category
 * can be linked to directly. Tiny external store: the browser's hashchange plus our own clicks
 * (replaceState does not fire hashchange, and keeps the back button free of category steps).
 */
const hashListeners = new Set<() => void>();

function subscribeHash(listener: () => void) {
  hashListeners.add(listener);
  window.addEventListener("hashchange", listener);
  return () => {
    hashListeners.delete(listener);
    window.removeEventListener("hashchange", listener);
  };
}

function readHash() {
  try {
    return decodeURIComponent(window.location.hash.replace(/^#/, "")).toLowerCase();
  } catch {
    return "";
  }
}

function readServerHash() {
  return "";
}

function selectCategory(key: string) {
  // "All questions" clears the hash; a topic sets it.
  const url = key === "all" ? window.location.pathname + window.location.search : `#${key}`;
  window.history.replaceState(window.history.state, "", url);
  hashListeners.forEach((listener) => listener());
}

type Crumb = { label: string; href?: string };
type HeroLink = { href: string; label: string };

/** Photo hero copy, same pattern as How it works / Blog (photo + navy gradient, 38rem lg / 43rem xl). */
export type FaqHero = {
  eyebrow: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  primary: HeroLink;
  secondary: HeroLink;
};

/** Virtual first entry in the topic list: every question, grouped under its category. */
const ALL_KEY = "all";

function FaqAccordion({ items }: { items: CategorizedFaq[] }) {
  return (
    <AccordionPrimitive.Root type="multiple" className="flex flex-col divide-y divide-border">
      {items.map((item) => (
        <AccordionPrimitive.Item key={item.id} value={item.id}>
          <AccordionPrimitive.Header className="flex">
            <AccordionPrimitive.Trigger className="group flex flex-1 cursor-pointer items-start gap-3 rounded-md px-1 py-4 text-left text-[0.95rem] font-semibold text-foreground transition-colors outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 md:text-base">
              <span className="mt-px flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors group-data-[state=open]:bg-primary group-data-[state=open]:text-primary-foreground">
                <PlusIcon aria-hidden="true" className="size-3.5 group-data-[state=open]:hidden" />
                <MinusIcon aria-hidden="true" className="hidden size-3.5 group-data-[state=open]:block" />
              </span>
              <span className="leading-snug">{item.question}</span>
            </AccordionPrimitive.Trigger>
          </AccordionPrimitive.Header>
          <AccordionContent className="pr-2 pb-5 pl-10 text-[0.95rem] leading-7 whitespace-pre-line text-muted-foreground">
            {item.answer}
          </AccordionContent>
        </AccordionPrimitive.Item>
      ))}
    </AccordionPrimitive.Root>
  );
}

export function FaqCategoryView({
  audience,
  initialItems,
  hero,
  breadcrumbs,
}: {
  audience: PublicFaqAudience;
  /** FAQs rendered on the server (SEO). When empty, the view loads them in the browser instead. */
  initialItems: CategorizedFaq[];
  hero: FaqHero;
  breadcrumbs: Crumb[];
}) {
  const dispatch = useAppDispatch();
  const isProvider = audience === "provider";
  const customerItems = useAppSelector(selectCustomerFaqs);
  const customerLoaded = useAppSelector(selectCustomerFaqsLoaded);
  const customerError = useAppSelector((state) => state.customerFaqs?.error ?? null);
  const providerItems = useAppSelector(selectProviderFaqs);
  const providerLoaded = useAppSelector(selectProviderFaqsLoaded);
  const providerError = useAppSelector((state) => state.providerFaqs?.error ?? null);

  // Server fetch failed or returned nothing: load from the same public API in the browser.
  const needsClientFetch = initialItems.length === 0;
  useEffect(() => {
    if (!needsClientFetch) return;
    if (isProvider) void dispatch(fetchProviderFaqs());
    else void dispatch(fetchCustomerFaqs());
  }, [dispatch, isProvider, needsClientFetch]);

  const items: CategorizedFaq[] = needsClientFetch
    ? isProvider
      ? providerItems
      : customerItems
    : initialItems;
  const clientDone = isProvider
    ? providerLoaded || Boolean(providerError)
    : customerLoaded || Boolean(customerError);
  const loading = needsClientFetch && !clientDone;

  const categories = useMemo(() => groupFaqsByCategory(items), [items]);
  const hash = useSyncExternalStore(subscribeHash, readHash, readServerHash);
  // "All questions" is the default; a category hash (/faq#billing) opens that topic.
  const active = categories.find((category) => category.key === hash) ?? null;
  const activeKey = active?.key ?? ALL_KEY;
  const topics = [
    { key: ALL_KEY, label: "All questions", count: items.length },
    ...categories.map((category) => ({
      key: category.key,
      label: category.label,
      count: category.items.length,
    })),
  ];

  return (
    <>
      {items.length > 0 ? <JsonLd data={faqJsonLd(items)} /> : null}

      {/* Photo hero: same pattern as How it works / Blog. */}
      <section className="relative isolate overflow-hidden">
        <div className="relative min-h-[17rem] w-full sm:min-h-[22rem] lg:min-h-[38rem] xl:min-h-[43rem]">
          <Image
            src={hero.image}
            alt={hero.imageAlt}
            fill
            priority
            sizes="100vw"
            className="object-cover object-[center_35%]"
          />
          <div className="absolute inset-0 bg-[rgba(4,26,54,0.62)] lg:hidden" aria-hidden="true" />
          <div
            className="absolute inset-0 hidden bg-[linear-gradient(100deg,rgba(4,26,54,0.88)_0%,rgba(4,26,54,0.7)_38%,rgba(4,26,54,0.38)_64%,rgba(4,26,54,0.18)_82%)] lg:block"
            aria-hidden="true"
          />

          <Container className="relative flex min-h-[17rem] flex-col justify-center gap-5 py-8 text-white sm:min-h-[22rem] md:py-10 lg:min-h-[38rem] xl:min-h-[43rem]">
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap items-center gap-2 text-sm text-white/70">
                {breadcrumbs.map((crumb, index) => {
                  const last = index === breadcrumbs.length - 1;
                  return (
                    <li key={`${crumb.label}-${index}`} className="inline-flex items-center gap-2">
                      {crumb.href && !last ? (
                        <Link href={crumb.href} className="transition-colors hover:text-white">
                          {crumb.label}
                        </Link>
                      ) : (
                        <span className="font-medium text-white" aria-current="page">
                          {crumb.label}
                        </span>
                      )}
                      {!last ? <span aria-hidden="true">/</span> : null}
                    </li>
                  );
                })}
              </ol>
            </nav>

            <div className="flex max-w-2xl flex-col gap-3">
              <p className="eyebrow text-white/75">{hero.eyebrow}</p>
              <h1 className="text-[1.85rem] leading-[1.08] font-semibold tracking-tight sm:text-[2.35rem] lg:text-[2.75rem]">
                {hero.title}
              </h1>
              <p className="max-w-xl text-sm leading-6 text-white/80 md:text-base">
                {hero.description}
              </p>
              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                <Button size="lg" className="bg-white text-foreground hover:bg-white/90" asChild>
                  <Link href={hero.primary.href}>
                    {hero.primary.label}
                    <ArrowRight data-icon="inline-end" />
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="border-white/35 bg-transparent text-white hover:bg-white/10 hover:text-white"
                  asChild
                >
                  <Link href={hero.secondary.href}>{hero.secondary.label}</Link>
                </Button>
              </div>
            </div>
          </Container>
        </div>
      </section>

      <div className="bg-muted/30 py-10 md:py-14">
        <Container>
          {loading ? (
            <FaqListSkeleton count={6} />
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              FAQ answers will appear here once they are published.{" "}
              <Link href="/contact" className="font-medium text-primary hover:underline">
                Contact us
              </Link>{" "}
              in the meantime.
            </p>
          ) : (
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
              {/* Topics: horizontal scroll pills on mobile, a sticky side card on desktop. */}
              <nav
                aria-label="FAQ topics"
                className="min-w-0 lg:sticky lg:top-28 lg:rounded-xl lg:border lg:bg-card lg:p-3 lg:shadow-xs"
              >
                <p className="mb-2 hidden px-3 pt-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase lg:block">
                  Browse by topic
                </p>
                <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:px-0 lg:pb-0">
                  {topics.map((topic) => {
                    const isActive = topic.key === activeKey;
                    return (
                      <li key={topic.key} className="shrink-0 lg:shrink">
                        <button
                          type="button"
                          onClick={() => selectCategory(topic.key)}
                          aria-current={isActive ? "true" : undefined}
                          className={cn(
                            "flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-4 py-2 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                            "lg:w-full lg:justify-between lg:whitespace-normal lg:rounded-lg lg:border-0 lg:px-3 lg:py-2.5 lg:text-left",
                            isActive
                              ? "border-primary bg-primary font-semibold text-primary-foreground"
                              : "border-border bg-card text-foreground/80 hover:bg-muted hover:text-foreground lg:bg-transparent",
                          )}
                        >
                          <span>{topic.label}</span>
                          <span
                            className={cn(
                              "min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs tabular-nums",
                              isActive ? "bg-white/20" : "bg-muted text-muted-foreground",
                            )}
                          >
                            {topic.count}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </nav>

              {/* Questions: all topics (grouped) or the active topic. Remounts per topic. */}
              <div key={activeKey} className="flex flex-col gap-5">
                <div aria-live="polite" className="flex flex-col gap-1 px-1">
                  <h2 className="text-2xl font-semibold tracking-tight md:text-[1.85rem]">
                    {active?.label ?? "All questions"}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {active
                      ? `${active.items.length} ${active.items.length === 1 ? "question" : "questions"}`
                      : `${items.length} questions across ${categories.length} ${categories.length === 1 ? "topic" : "topics"}`}
                  </p>
                </div>
                {(active ? [active] : categories).map((category) => (
                  <section
                    key={category.key}
                    aria-label={category.label}
                    className="rounded-xl border bg-card px-4 py-2 shadow-xs md:px-6 md:py-3"
                  >
                    {!active ? (
                      <div className="flex items-center justify-between gap-3 border-b pt-2 pb-3">
                        <h3 className="text-lg font-semibold">{category.label}</h3>
                        <button
                          type="button"
                          onClick={() => selectCategory(category.key)}
                          className="cursor-pointer text-sm font-medium text-primary hover:underline"
                        >
                          Only this topic
                        </button>
                      </div>
                    ) : null}
                    <FaqAccordion items={category.items} />
                  </section>
                ))}

                <p className="px-1 text-sm text-muted-foreground">
                  Still have questions?{" "}
                  <Link href="/contact" className="font-medium text-primary hover:underline">
                    Contact the team
                  </Link>
                  .
                </p>
              </div>
            </div>
          )}
        </Container>
      </div>
    </>
  );
}
