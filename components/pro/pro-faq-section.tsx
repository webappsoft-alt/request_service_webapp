"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container, Section } from "@/components/layout/container";
import { FaqList } from "@/components/shared/faq-list";
import { FaqCardsSkeleton } from "@/components/shared/loading-skeletons";
import { JsonLd } from "@/components/seo/json-ld";
import { faqJsonLd } from "@/lib/json-ld";
import { proPaths } from "@/lib/pro-paths";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  fetchProviderFaqs,
  selectProviderFaqs,
  selectProviderFaqsLoading,
} from "@/store/providerFaqsSlice";

export function ProFaqSection() {
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectProviderFaqs);
  const loading = useAppSelector(selectProviderFaqsLoading);

  useEffect(() => {
    void dispatch(fetchProviderFaqs());
  }, [dispatch]);

  if (!loading && items.length === 0) return null;

  return (
    <Section id="faq" density="tight">
      {items.length > 0 ? <JsonLd data={faqJsonLd(items)} /> : null}
      <Container className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] lg:gap-20">
        <div className="flex flex-col gap-5 lg:sticky lg:top-28">
          <p className="eyebrow text-primary">FAQ</p>
          <h2 className="text-3xl font-semibold tracking-tight md:text-[2.5rem]">
            Questions from the office
          </h2>
          <p className="max-w-sm text-sm leading-7 text-muted-foreground">
            Short answers on accounts, subscriptions, and how work reaches your
            portal.
          </p>
          <Link
            href={proPaths.faq}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            See all Pro FAQs by topic
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
        {loading && items.length === 0 ? (
          <FaqCardsSkeleton count={6} />
        ) : (
          <FaqList items={items} variant="cards" />
        )}
      </Container>
    </Section>
  );
}
