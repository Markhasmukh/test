import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CATEGORIES } from "@/data/categories";
import { cn } from "@/lib/utils";

/**
 * Desktop: six portrait cards fanned in 3D. Each card is turned on its Y axis
 * (right edge recedes) and overlaps the previous one, later cards on top,
 * like a hand of cards seen from the left.
 */
export function ExploreInDepthSection() {
  return (
    <section
      aria-labelledby="explore-in-depth-heading"
      className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6"
    >
      <div className="relative overflow-hidden rounded-3xl border-2 border-ink bg-white shadow-card px-6 py-7 sm:px-8 sm:py-8 lg:px-10 lg:py-7">

        <div className="relative z-10 grid grid-cols-1 items-center gap-6 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
          {/* LEFT: eyebrow, heading, copy, CTA */}
          <div className="relative z-20">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-crimson">
              Explore in depth
            </p>
            <h2
              id="explore-in-depth-heading"
              className="mt-2 max-w-[340px] text-[24px] sm:text-[28px] xl:text-[30px] font-black leading-[1.08] tracking-[-0.02em] text-[#0B1023]"
            >
              Six Perspectives on the Technology of Tomorrow
            </h2>
            <p className="mt-2.5 max-w-[330px] text-sm leading-relaxed text-slate-700">
              From AI and open source to startups and cybersecurity — in-depth
              stories, guides and analysis for builders and decision-makers.
            </p>
            <Link
              href="/categories"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-vermilion hover:bg-vermilion-dark px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
            >
              <span>Explore All Categories</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {/* RIGHT: 3D fanned cards (desktop) */}
          <div className="relative z-10 min-w-0">
            <div className="hidden lg:flex items-center justify-center py-3 pl-2 pr-4">
              {CATEGORIES.map((category, idx) => (
                <Link
                  key={category.slug}
                  href={`/category/${category.slug}`}
                  aria-label={`${category.name} — explore category`}
                  data-analytics-event="category_click"
                  data-analytics-category-slug={category.slug}
                  data-analytics-category-name={category.name}
                  data-analytics-link-location="explore_cards"
                  className={cn(
                    "group relative block shrink-0 overflow-hidden rounded-[16px] border-2 bg-[#070B1E] transition-[transform,box-shadow] duration-500 ease-out",
                    "flex-1 min-w-0 max-w-[150px] aspect-[5/7]",
                    "[transform:perspective(900px)_rotateY(-30deg)] hover:[transform:perspective(900px)_rotateY(-8deg)_translateY(-10px)] hover:!z-40",
                    idx > 0 && "-ml-3 xl:-ml-4"
                  )}
                  style={{
                    zIndex: idx + 1,
                    transformOrigin: "left center",
                    borderColor: category.accentHex,
                    boxShadow: `0 14px 28px -8px rgba(15,23,42,0.45), 0 6px 14px -4px ${category.accentHex}59`,
                  }}
                >
                  <div className="relative h-full w-full">
                    <Image
                      src={category.exploreCardImage}
                      alt=""
                      fill
                      sizes="160px"
                      className="object-cover saturate-125 transition-transform duration-500 group-hover:scale-105"
                    />
                    {/* Accent tint + bottom fade for the label */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 mix-blend-soft-light"
                      style={{ background: `linear-gradient(160deg, ${category.accentHex}55, transparent 60%)` }}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent"
                    />
                    {/* Glass highlight on the top edge */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/10 to-transparent"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-1.5 p-2.5 pr-3.5">
                      <span className="min-w-0 whitespace-nowrap text-[12px] xl:text-[14px] font-extrabold leading-none tracking-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]">
                        {category.exploreCardLabel}
                      </span>
                      <span
                        className="flex h-6 w-6 xl:h-7 xl:w-7 shrink-0 items-center justify-center rounded-full text-white shadow-[0_4px_12px_rgba(0,0,0,0.35)] ring-1 ring-white/25 transition-colors group-hover:bg-white group-hover:text-slate-900"
                        style={{ backgroundColor: category.accentHex }}
                      >
                        <ArrowRight className="h-3 w-3 xl:h-3.5 xl:w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {/* Mobile & tablet: horizontal scroll */}
            <div className="flex lg:hidden gap-4 overflow-x-auto pb-3 snap-x snap-mandatory no-scrollbar">
              {CATEGORIES.map((category) => (
                <Link
                  key={category.slug}
                  href={`/category/${category.slug}`}
                  aria-label={`${category.name} — explore category`}
                  data-analytics-event="category_click"
                  data-analytics-category-slug={category.slug}
                  data-analytics-category-name={category.name}
                  data-analytics-link-location="explore_cards"
                  className={cn(
                    "group relative block w-[140px] sm:w-[150px] h-[200px] shrink-0 snap-start overflow-hidden rounded-[16px] border-2 bg-[#070B1E]"
                  )}
                  style={{
                    borderColor: category.accentHex,
                    boxShadow: `0 12px 24px -8px rgba(15,23,42,0.4), 0 4px 10px -4px ${category.accentHex}59`,
                  }}
                >
                  <div className="relative h-full w-full">
                    <Image
                      src={category.exploreCardImage}
                      alt=""
                      fill
                      sizes="176px"
                      className="object-cover saturate-125"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3.5">
                      <span className="text-base font-extrabold leading-none text-white">
                        {category.exploreCardLabel}
                      </span>
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white ring-1 ring-white/25"
                        style={{ backgroundColor: category.accentHex }}
                      >
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
