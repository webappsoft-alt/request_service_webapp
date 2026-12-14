/**
 * FAQ categories for the public FAQ pages (/faq for customers, /pros/faq for Pros).
 *
 * A category is the admin FAQ "Domain / Category" value (FAQ.domain: booking, billing, account,
 * verification, support, general, safety, or any custom value typed in the admin). Categories are
 * never hardcoded as a list: the pages show exactly the domains that have active FAQs for that
 * audience, so a new category added in the admin appears on its own. Only the display label is
 * prettified here.
 */

export type PublicFaqAudience = "customer" | "provider";

export type CategorizedFaq = {
  id: string;
  question: string;
  answer: string;
  /** Raw admin domain value (may be missing on old records). */
  domain?: string;
};

export type FaqCategory = {
  key: string;
  label: string;
  items: CategorizedFaq[];
};

/** Friendlier titles for the admin's preset domains. Anything else is title-cased. */
const CATEGORY_LABELS: Record<string, string> = {
  account: "Account & Profile",
  billing: "Billing & Payments",
  booking: "Booking & Requests",
  verification: "Verification",
  support: "Help & Support",
  general: "General",
  safety: "Safety & Trust",
  "kitchen-bath-design": "Kitchen & Bath Design",
};

const MONGO_ID = /^[0-9a-f]{24}$/i;

/** Stable, URL-safe key for a domain value ("Billing " → "billing", empty or an id → "general"). */
export function faqCategoryKey(domain?: string): string {
  const value = String(domain ?? "").trim().toLowerCase();
  if (!value || MONGO_ID.test(value)) return "general";
  return value.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "general";
}

export function faqCategoryLabel(key: string): string {
  if (CATEGORY_LABELS[key]) return CATEGORY_LABELS[key];
  return key
    .split("-")
    .filter(Boolean)
    .map((word) => (word === "and" ? "&" : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(" ");
}

/**
 * Groups FAQs by category. Items arrive in the admin's sort order, so categories are listed in
 * the order their first question appears, and questions keep their order inside a category.
 */
export function groupFaqsByCategory(items: CategorizedFaq[]): FaqCategory[] {
  const groups = new Map<string, FaqCategory>();
  for (const item of items) {
    const key = faqCategoryKey(item.domain);
    let group = groups.get(key);
    if (!group) {
      group = { key, label: faqCategoryLabel(key), items: [] };
      groups.set(key, group);
    }
    group.items.push(item);
  }
  return [...groups.values()];
}
