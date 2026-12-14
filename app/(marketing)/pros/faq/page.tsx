import { FaqCategoryView } from "@/components/shared/faq-category-view";
import { JsonLd } from "@/components/seo/json-ld";
import { fetchPublicFaqs } from "@/lib/data/public-faqs";
import { breadcrumbJsonLd } from "@/lib/json-ld";
import { proPaths } from "@/lib/pro-paths";
import { buildMetadata } from "@/lib/seo";
import { HERO_PRO_IMAGE } from "@/lib/site";

export const metadata = buildMetadata({
  title: "Pro FAQ | Questions from Service Companies",
  description:
    "Answers for service professionals on joining Request Service, verification, job requests, booking, subscriptions, and billing.",
  path: proPaths.faq,
});

/** Pro FAQ: only `audience: provider` FAQs, grouped by the admin's categories. */
export default async function ProFaqPage() {
  const items = await fetchPublicFaqs({ audience: "provider" });

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "For Pros", path: proPaths.home },
          { name: "FAQ", path: proPaths.faq },
        ])}
      />
      <FaqCategoryView
        audience="provider"
        initialItems={items}
        hero={{
          eyebrow: "Pro FAQ",
          title: "Answers for service companies",
          description:
            "Joining, verification, job requests, booking, subscriptions, and billing — sorted by topic.",
          image: HERO_PRO_IMAGE,
          imageAlt: "A service professional at work",
          primary: { href: proPaths.join, label: "Join as a Pro" },
          secondary: { href: "/contact", label: "Talk to the team" },
        }}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "For Pros", href: proPaths.home },
          { label: "FAQ" },
        ]}
      />
    </>
  );
}
