"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Code,
  Cpu,
  GitBranch,
  Newspaper,
  Rocket,
  Shield,
  type LucideIcon,
} from "lucide-react";
import type { Article } from "@/data/articles";
import { CATEGORY_MAP } from "@/data/categories";
import { bodySerif } from "@/lib/fonts";
import { cn, truncateText } from "@/lib/utils";
import { EmptySection } from "@/components/shared/EmptySection";

/** Excerpt limit under the main story, in characters. */
const HERO_EXCERPT_MAX = 160;

/** Time each slide stays on screen before moving on, in milliseconds. */
const AUTOPLAY_MS = 5000;

/** Side column: two picture cards, then this many text-only rows. */
const SIDE_IMAGE_COUNT = 2;
const SIDE_TEXT_COUNT = 3;

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  "artificial-intelligence": Cpu,
  "software-development": Code,
  "open-source": GitBranch,
  "startups-saas": Rocket,
  cybersecurity: Shield,
  "digital-business": Briefcase,
};

interface HeroCarouselProps {
  heroArticles: Article[];
  trendingArticles: Article[];
  /** Extra stories used to fill the side column when trending runs short. */
  moreArticles?: Article[];
}

/** Category label + read time, e.g. "[icon] BUSINESS | 8 min read". */
function StoryMeta({ article }: { article: Article }) {
  const cat = CATEGORY_MAP[article.categorySlug];
  const Icon = CATEGORY_ICONS[article.categorySlug] ?? Newspaper;
  return (
    <p className="mt-3 flex items-center gap-2 text-[13px]">
      <Icon
        className={cn("h-4 w-4 shrink-0", cat?.textAccentClass ?? "text-vermilion")}
        aria-hidden="true"
      />
      <Link
        href={`/category/${article.categorySlug}`}
        data-analytics-event="category_click"
        data-analytics-category-slug={article.categorySlug}
        data-analytics-category-name={cat?.name}
        data-analytics-link-location="hero_meta"
        className={cn(
          "font-medium uppercase tracking-wide hover:underline",
          cat?.textAccentClass ?? "text-vermilion"
        )}
      >
        {cat?.shortName ?? "News"}
      </Link>
      <span className="h-3.5 w-px bg-slate-400" aria-hidden="true" />
      <span className="text-slate-600">{article.readingTime}</span>
    </p>
  );
}

export function HeroCarousel({
  heroArticles,
  trendingArticles,
  moreArticles = [],
}: HeroCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const current = heroArticles[activeIndex] ?? heroArticles[0];

  function goPrev() {
    setActiveIndex((prev) => (prev === 0 ? heroArticles.length - 1 : prev - 1));
  }

  function goNext() {
    setActiveIndex((prev) => (prev === heroArticles.length - 1 ? 0 : prev + 1));
  }

  // Auto-advance. Restarts whenever the slide changes (so a manual click gets
  // a full 5 s too), stops while hovered or focused, and stays off for users
  // who ask the OS for reduced motion.
  useEffect(() => {
    if (isPaused || heroArticles.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % heroArticles.length);
    }, AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [activeIndex, isPaused, heroArticles.length]);

  // No featured stories: keep the section and its layout, with placeholders.
  if (!current) {
    return (
      <section
        aria-label="Top stories"
        className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-6 pb-4"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <EmptySection
            message="No top stories yet. Featured articles will appear here."
            className="lg:col-span-7 flex min-h-[260px] items-center justify-center"
          />
          <EmptySection
            message="More top stories will appear here."
            className="lg:col-span-5 flex min-h-[260px] items-center justify-center"
          />
        </div>
      </section>
    );
  }

  // Side column: trending first, then other stories; never repeat a slide.
  const heroSlugs = new Set(heroArticles.map((a) => a.slug));
  const seen = new Set<string>();
  const sideArticles = [...trendingArticles, ...moreArticles].filter((a) => {
    if (heroSlugs.has(a.slug) || seen.has(a.slug)) return false;
    seen.add(a.slug);
    return true;
  });
  const sideImageArticles = sideArticles.slice(0, SIDE_IMAGE_COUNT);
  const sideTextArticles = sideArticles.slice(
    SIDE_IMAGE_COUNT,
    SIDE_IMAGE_COUNT + SIDE_TEXT_COUNT
  );

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowLeft") goPrev();
    if (e.key === "ArrowRight") goNext();
  }

  return (
    <section
      aria-label="Top stories"
      className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-6 pb-4"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* LEFT: main story, auto-sliding (7 cols on lg) */}
        <div
          className="lg:col-span-7 outline-none"
          onKeyDown={handleKeyDown}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocus={() => setIsPaused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsPaused(false);
          }}
          tabIndex={0}
          aria-roledescription="carousel"
          aria-label="Featured articles"
        >
          <div className="group relative aspect-[16/9] overflow-hidden rounded-xl bg-slate-200">
            {/* All slides stacked; the active one fades in. */}
            {heroArticles.map((slide, idx) => (
              <Link
                key={slide.slug}
                href={`/articles/${slide.slug}`}
                tabIndex={idx === activeIndex ? 0 : -1}
                aria-hidden={idx !== activeIndex}
                className={cn(
                  "absolute inset-0 transition-opacity duration-700 ease-out",
                  idx === activeIndex ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
                )}
              >
                <Image
                  src={slide.image}
                  alt={slide.imageAlt}
                  fill
                  priority={idx === 0}
                  sizes="(max-width: 1024px) 100vw, 720px"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
              </Link>
            ))}

            {/* Bottom fade so the controls stay readable on any photo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-20 bg-gradient-to-t from-black/50 to-transparent"
            />

            {heroArticles.length > 1 && (
              <div className="absolute bottom-4 right-4 z-20 flex items-center gap-3">
                <div className="flex items-center gap-1.5" role="tablist" aria-label="Choose featured slide">
                  {heroArticles.map((slide, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={slide.slug}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`Slide ${idx + 1}: ${slide.title}`}
                        onClick={() => setActiveIndex(idx)}
                        className={cn(
                          "h-1.5 rounded-full transition-all duration-200 cursor-pointer",
                          isActive ? "w-5 bg-white" : "w-1.5 bg-white/55 hover:bg-white/80"
                        )}
                      />
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous featured article"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-black/25 text-white backdrop-blur-md hover:bg-black/45 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next featured article"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-black/25 text-white backdrop-blur-md hover:bg-black/45 transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* Text under the image follows the active slide */}
          <div key={current.slug} className="animate-tile-in">
            <h1
              className={cn(
                bodySerif.className,
                "mt-6 text-[26px] sm:text-[32px] font-normal leading-[1.3] text-slate-950"
              )}
            >
              <Link href={`/articles/${current.slug}`} className="hover:text-crimson transition-colors">
                {current.title}
              </Link>
            </h1>
            <p className="mt-3 text-[17px] leading-relaxed text-slate-700 line-clamp-2">
              {truncateText(current.excerpt, HERO_EXCERPT_MAX)}
            </p>
            <StoryMeta article={current} />
          </div>
        </div>

        {/* RIGHT: more top stories (5 cols on lg) */}
        <aside aria-label="More top stories" className="lg:col-span-5">
          {sideArticles.length === 0 && (
            <EmptySection message="More top stories will appear here." className="flex h-full min-h-[200px] items-center justify-center" />
          )}

          {sideImageArticles.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {sideImageArticles.map((article) => (
                <article key={article.slug} className="group">
                  <Link href={`/articles/${article.slug}`} className="block">
                    <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-slate-200">
                      <Image
                        src={article.image}
                        alt={article.imageAlt}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 260px"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <h2
                      className={cn(
                        bodySerif.className,
                        "mt-3 text-[19px] font-normal leading-snug text-slate-950 group-hover:text-crimson transition-colors line-clamp-4"
                      )}
                    >
                      {article.title}
                    </h2>
                  </Link>
                  <StoryMeta article={article} />
                </article>
              ))}
            </div>
          )}

          {sideTextArticles.length > 0 && (
            <ul className="mt-6">
              {sideTextArticles.map((article) => (
                <li
                  key={article.slug}
                  className="border-t border-dashed border-slate-400 py-5 last:pb-0"
                >
                  <Link href={`/articles/${article.slug}`} className="group block">
                    <h2
                      className={cn(
                        bodySerif.className,
                        "text-[19px] font-normal leading-snug text-slate-950 group-hover:text-crimson transition-colors line-clamp-2"
                      )}
                    >
                      {article.title}
                    </h2>
                  </Link>
                  <StoryMeta article={article} />
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </section>
  );
}
