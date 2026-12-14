import { FaqCategoryView } from "@/components/shared/faq-category-view";
import { JsonLd } from "@/components/seo/json-ld";
import { fetchPublicFaqs } from "@/lib/data/public-faqs";
import { breadcrumbJsonLd } from "@/lib/json-ld";
import { buildMetadata } from "@/lib/seo";
import { HERO_HOME_IMAGE } from "@/lib/site";

export const metadata = buildMetadata({
  title: "Frequently Asked Questions",
  description:
    "Answers for homeowners on finding a pro, booking, estimates, payments, and your account on Request Service.",
  path: "/faq",
});

/** Customer FAQ: only `audience: customer` FAQs, grouped by the admin's categories. */
export default async function FaqPage() {
  const items = await fetchPublicFaqs({ audience: "customer" });

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "FAQ", path: "/faq" },
        ])}
      />
      <FaqCategoryView
        audience="customer"
        initialItems={items}
        hero={{
          eyebrow: "Customer FAQ",
          title: "Answers before you hire",
          description:
            "Finding a pro, requesting work, comparing estimates, payments, and your account — sorted by topic.",
          image: HERO_HOME_IMAGE,
          imageAlt: "A home ready for service work",
          primary: { href: "/get-a-quote", label: "Get a written estimate" },
          secondary: { href: "/contact", label: "Contact us" },
        }}
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "FAQ" }]}
      />
    </>
  );
}
