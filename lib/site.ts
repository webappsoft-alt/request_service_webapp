/** Marketing heroes that stay as local assets. Everything else comes from the API. */
export const HERO_HOME_IMAGE = "/images/home/hero-home.jpg";
export const HERO_PRO_IMAGE = "/images/home/split-provider.jpg";
/**
 * Customer landing page hero, first slide (components/home/hero-section.tsx): a pro at work.
 * Was the house exterior /images/home/hero-banner.jpg until 2026-12-12 (client: service images only,
 * no houses; the file stays on disk, unused). HERO_HOME_IMAGE stays the fallback for categories /
 * provider media / auth screens.
 */
// Handyman installing closet shelving, the "Closet Organizer System" box photo (public/images/home/new/,
// 2026-12-14; client kept this one and dropped the near-duplicate "Custom Closet Organizer" photo). Spaces in the
// file name are URL-encoded so next/image and plain <img> both resolve it.
export const HERO_BANNER_IMAGE = encodeURI("/images/home/new/Handyman Installing White Closet Shelving.jpg");

const DEFAULT_SITE_URL = "https://requestservice.com";

/** Never return "" — `new URL("")` throws and breaks Netlify/Next builds. */
function resolveSiteUrl() {
  const trimmed = String(process.env.NEXT_PUBLIC_SITE_URL || "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\/+$/, "");
  if (!trimmed) return DEFAULT_SITE_URL;
  try {
    return new URL(trimmed).origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export const siteConfig = {
  name: "Request Service",
  shortName: "Request",
  legalName: "Request Service, Inc.",
  tagline: "The professional marketplace for home services.",
  description:
    "Request Service connects homeowners with trusted local professionals for plumbing, HVAC, electrical, and more — and gives service businesses the tools to manage estimates, jobs, invoices, and payments.",
  url: resolveSiteUrl(),
  locale: "en_US",
  language: "en-US",
  country: "United States",
  email: "hello@requestservice.com",
  supportEmail: "support@requestservice.com",
  phone: "+1 (800) 555-0148",
  phoneHref: "tel:+18005550148",
  address: {
    street: "PO Box 371954",
    city: "Denver",
    state: "CO",
    postalCode: "80237",
    country: "US",
  },
  social: {
    twitter: "https://x.com/requestservices",
    linkedin: "https://www.linkedin.com/company/request-services",
    facebook: "https://www.facebook.com/requestservices",
    instagram: "https://www.instagram.com/requestservices",
  },
  /** Mobile app store links (footer badges + QR). Empty until the apps are published. */
  apps: {
    appStore: process.env.NEXT_PUBLIC_APP_STORE_URL || "",
    googlePlay: process.env.NEXT_PUBLIC_GOOGLE_PLAY_URL || "",
  },
  founder: "Request Service",
} as const;

export type SiteConfig = typeof siteConfig;

export function absoluteUrl(path = "/") {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return new URL(normalized, siteConfig.url).toString();
}
