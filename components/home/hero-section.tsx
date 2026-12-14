import Image from "next/image";
import { FileCheck2, ShieldCheck, Wallet } from "lucide-react";
import { Container } from "@/components/layout/container";
import { HERO_BANNER_IMAGE } from "@/lib/site";

const trustMarkers = [
  { icon: ShieldCheck, label: "Local professionals" },
  { icon: FileCheck2, label: "Written estimates" },
  { icon: Wallet, label: "Clear project details" },
];

/** Landing slideshow (2026-12-14, client: only the new photos in public/images/home/new/, 1672×941):
 *  handyman (closet organizer) first, then cleaning, roofing, painting, plumbing, closet shelving.
 *  Every subject sits right of centre, clear of the copy on the left. `position` (x% y%): the wide,
 *  short desktop hero can only show a horizontal band of a 16:9 photo, so y anchors the band just above
 *  the worker's head and the rest of the scene (hands, tools, work area) fills the band below it.
 *  Phones crop the sides instead, so x keeps the worker in view there.
 *  Same cross-fade + slow zoom for every slide; timings for 6 slides live in globals.css. */
const newHeroImage = (name: string) => encodeURI(`/images/home/new/${name}.jpg`);
const HERO_SLIDES = [
  { src: HERO_BANNER_IMAGE, position: "object-[55%_10%]" },
  { src: newHeroImage("Cleaning Ladies Cleans The House"), position: "object-[68%_8%]" },
  { src: newHeroImage("Roofing Crew in Action"), position: "object-[70%_6%]" },
  { src: newHeroImage("Painter Spraying House Siding"), position: "object-[75%_4%]" },
  { src: newHeroImage("Hardworking Plumber in a Rusty Utility Room"), position: "object-[48%_6%]" },
  { src: newHeroImage("Handyman Installing White Closet Shelving"), position: "object-[50%_18%]" },
] as const;

export function HeroSection({ slideshow = false }: { slideshow?: boolean }) {
  return (
    <section className="relative isolate">
      {/* Phones: content-sized (min 18rem) so the eyebrow/headline never clip under the header. */}
      {/* Desktop matches the shared hero height (38 / 43rem, all photo heroes; was 40 / 45, 36 / 40, 32 / 35, 26 / 28rem, before that 22 / 24rem) so the full-width photo shows more of the
          scene without stretching. (A split layout with a navy block was tried; the client
          prefers the full-width photo.) */}
      <div className="relative min-h-72 w-full sm:h-[24rem] lg:h-[38rem] xl:h-[43rem]">
        {slideshow ? (
          // Landing page only: 6 photos cross-fade with a slow zoom (CSS `hero-slide` in globals.css;
          // no horizontal slide, and reduced motion shows slide 1 only). sizes=105vw covers the 1.04x zoom
          // so the zoomed frame stays sharp.
          <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
            {HERO_SLIDES.map((slide, index) => (
              <div key={slide.src} className="hero-slide absolute inset-0">
                <Image
                  src={slide.src}
                  alt=""
                  fill
                  preload={index === 0}
                  sizes="105vw"
                  quality={80}
                  className={`object-cover ${slide.position}`}
                />
              </div>
            ))}
          </div>
        ) : (
          <Image
            // Same first photo as the slideshow (handyman at work; Next serves sized AVIF/WebP).
            src={HERO_BANNER_IMAGE}
            alt=""
            fill
            preload
            sizes="100vw"
            quality={80}
            className="object-cover object-[55%_10%]"
          />
        )}

        {/* Navy scrim: a wide side-lit wash on desktop so the copy stays crisp on the left, a flat wash on
            narrow screens where the copy spans the full width. */}
        <div
          className="absolute inset-0 bg-[rgba(4,26,54,0.66)] lg:hidden"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 hidden bg-[linear-gradient(100deg,rgba(4,26,54,0.88)_0%,rgba(4,26,54,0.74)_30%,rgba(4,26,54,0.46)_54%,rgba(4,26,54,0.14)_74%,rgba(4,26,54,0.02)_90%)] lg:block"
          aria-hidden="true"
        />
        <div
          className="absolute inset-x-0 bottom-0 h-28 bg-linear-to-t from-[rgba(4,26,54,0.5)] to-transparent"
          aria-hidden="true"
        />

        <Container className="relative flex min-h-72 items-center pt-8 pb-20 sm:h-full sm:min-h-0 sm:pt-0 sm:pb-16 lg:pb-18">
          <div className="enter-stagger flex max-w-3xl flex-col items-start gap-3 text-white">
            <span className="flex items-center gap-3">
              <span className="h-px w-8 bg-white/50" aria-hidden="true" />
              <span className="eyebrow text-white/80">Home services, made simple.</span>
            </span>

            <h1 className="text-[1.85rem] leading-[1.08] text-white sm:text-[2.35rem] lg:text-[3rem]">
              <span className="block">Big Project. Small Repair.</span>
              <span className="block">Find the Right Pro.</span>
            </h1>

            <p className="max-w-2xl text-sm text-white/80 md:text-base">
              Connect with local home service professionals for repairs, maintenance, and
              remodeling. Explore profiles, compare written estimates, and choose with confidence.
            </p>

            <ul className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
              {trustMarkers.map((marker) => (
                <li key={marker.label} className="flex items-center gap-2 text-sm text-white/75">
                  <marker.icon className="size-4 text-white/60" aria-hidden="true" />
                  {marker.label}
                </li>
              ))}
            </ul>
          </div>
        </Container>

      </div>
    </section>
  );
}
