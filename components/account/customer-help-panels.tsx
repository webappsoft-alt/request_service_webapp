"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Mail, MessageCircle, MessagesSquare } from "lucide-react";
import { getData } from "@/components/api/apiFuntions";
import { publicApi } from "@/components/api/ApiRoutesFile";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { customerPaths } from "@/lib/customer-paths";
import { siteConfig } from "@/lib/site";

type Faq = { id: string; question: string; answer: string };

function parseFaqs(body: unknown): Faq[] {
  const record = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  const list = Array.isArray(body) ? body : Array.isArray(record?.data) ? (record.data as unknown[]) : [];
  return list.flatMap((raw) => {
    if (!raw || typeof raw !== "object") return [];
    const item = raw as Record<string, unknown>;
    const id = String(item.id || item._id || "");
    const question = typeof item.question === "string" ? item.question.trim() : "";
    const answer = typeof item.answer === "string" ? item.answer.trim() : "";
    return id && question && answer ? [{ id, question, answer }] : [];
  });
}

/** "Common questions": the admin's active customer FAQs from `GET public/faqs?audience=customer`. */
export function CustomerFaqPanel({ limit = 8 }: { limit?: number }) {
  const [faqs, setFaqs] = useState<Faq[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    getData(publicApi.faqs, { audience: "customer" }, { silent: true, token: null })
      .then((body) => {
        if (!cancelled) setFaqs(parseFaqs(body));
      })
      .catch(() => {
        if (!cancelled) setFaqs([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Nothing published (or the request failed): leave the section out instead of an empty box.
  if (faqs && !faqs.length) return null;

  return (
    <section className="rounded-xl border border-input bg-card px-4 py-3.5 shadow-xs sm:px-5" data-testid="customer-faqs">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">Common questions</h2>
        <Link href="/faq" className="text-xs font-medium text-primary hover:text-primary/80">
          All FAQs
        </Link>
      </div>
      {!faqs ? (
        <div className="mt-3 space-y-2" aria-hidden>
          {[0, 1, 2].map((n) => (
            <div key={n} className="h-9 animate-pulse rounded-md bg-muted" />
          ))}
        </div>
      ) : (
        <Accordion type="single" collapsible className="mt-1">
          {faqs.slice(0, limit).map((faq) => (
            <AccordionItem key={faq.id} value={faq.id} className="border-input">
              <AccordionTrigger className="text-left text-sm">{faq.question}</AccordionTrigger>
              <AccordionContent className="text-sm whitespace-pre-line text-muted-foreground">{faq.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </section>
  );
}

/** Other ways to reach us: chat links + the support email from site config (no phone numbers). */
export function CustomerContactPanel({ chatHref = customerPaths.supportChat }: { chatHref?: string }) {
  return (
    <section className="rounded-xl border border-input bg-card px-4 py-3.5 shadow-xs sm:px-5">
      <h2 className="text-sm font-semibold">Other ways to reach us</h2>
      <p className="mt-1 text-xs text-muted-foreground">Message your pro about a job, or reach our support team.</p>
      {/* Two equal buttons, the email under them with the same edges; one column on very narrow cards. */}
      <div className="mt-3 grid max-w-sm grid-cols-[repeat(auto-fit,minmax(9.25rem,1fr))] gap-2">
        <Button asChild size="sm" className="px-2">
          <Link href={customerPaths.messages}>
            <MessagesSquare className="size-3.5" /> Message your pros
          </Link>
        </Button>
        <Button asChild size="sm" className="px-2">
          <Link href={chatHref}>
            <MessageCircle className="size-3.5" /> Chat with support
          </Link>
        </Button>
        {siteConfig.supportEmail ? (
          <Button asChild size="sm" className="col-span-full min-w-0">
            <a href={`mailto:${siteConfig.supportEmail}`}>
              <Mail className="size-3.5" /> <span className="truncate">{siteConfig.supportEmail}</span>
            </a>
          </Button>
        ) : null}
      </div>
    </section>
  );
}
