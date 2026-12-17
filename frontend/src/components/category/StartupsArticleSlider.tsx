"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ArticleCardPreview } from "@/lib/article-preview";

interface StartupsArticleSliderProps {
  articles: ArticleCardPreview[];
}

export function StartupsArticleSlider({ articles }: StartupsArticleSliderProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hoveredSlide, setHoveredSlide] = useState<number | null>(null);

  const moveTo = useCallback((index: number, smooth = true) => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track || articles.length === 0) return;

    const cloneCount = Math.min(3, articles.length);
    const nextIndex = index < 0
      ? articles.length - 1
      : index >= articles.length + cloneCount
        ? 0
        : index;
    if (nextIndex === 0 && index >= articles.length + cloneCount) {
      viewport.scrollLeft = 0;
      setActiveIndex(0);
      return;
    }

    const slide = track.children[nextIndex] as HTMLElement | undefined;
    if (!slide) return;
    const left =
      viewport.scrollLeft +
      slide.getBoundingClientRect().left -
      viewport.getBoundingClientRect().left;
    viewport.scrollTo({ left, behavior: smooth ? "smooth" : "auto" });
    setActiveIndex(nextIndex);
  }, [articles.length]);

  useEffect(() => {
    if (activeIndex < articles.length) return;
    const timer = window.setTimeout(() => {
      if (viewportRef.current) viewportRef.current.scrollLeft = 0;
      setActiveIndex(0);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [activeIndex, articles.length]);

  useEffect(() => {
    if (paused || articles.length < 2) return;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    const timer = window.setInterval(() => {
      moveTo(activeIndex + 1);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeIndex, articles.length, moveTo, paused]);

  if (articles.length === 0) return null;

  const visibleSlides = Math.min(3, articles.length);
  const slides = [...articles, ...articles.slice(0, visibleSlides)];

  return (
    <section
      aria-label="More Startups and SaaS stories"
      aria-roledescription="carousel"
      className="mt-4"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setPaused(false);
        }
      }}
    >
      <div ref={viewportRef} className="overflow-hidden">
        <div ref={trackRef} className="flex gap-4">
          {slides.map((article, index) => (
            <article
              key={`${article.slug}-${index}`}
              className="group grid min-h-[140px] w-full shrink-0 basis-full grid-cols-[minmax(0,1fr)_96px] items-start gap-3 border-b border-slate-300 py-5 sm:basis-[calc((100%_-_1rem)/2)] sm:grid-cols-[minmax(0,1fr)_112px] lg:basis-[calc((100%_-_2rem)/3)]"
              aria-hidden={index >= articles.length ? true : undefined}
              onPointerEnter={() => setHoveredSlide(index)}
              onPointerLeave={() => setHoveredSlide(null)}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#9a3412]">
                  {article.subtopic}
                </p>
                <h2 className="mt-1.5 line-clamp-3 font-serif text-lg font-bold leading-snug text-slate-950">
                  <Link
                    href={`/articles/${article.slug}`}
                    tabIndex={index >= articles.length ? -1 : undefined}
                    className="hover:underline"
                  >
                    {article.title}
                  </Link>
                </h2>
                <p className="mt-2 text-xs italic text-slate-600">
                  {article.readingTime}
                </p>
              </div>
              <Link
                href={`/articles/${article.slug}`}
                aria-label={article.title}
                tabIndex={index >= articles.length ? -1 : undefined}
                className="relative block aspect-[4/3] overflow-hidden rounded-md bg-slate-100"
              >
                <Image
                  src={article.image}
                  alt={article.imageAlt}
                  fill
                  sizes="(max-width: 640px) 96px, 112px"
                  className="object-cover transition-transform duration-700 ease-out"
                  style={{ transform: hoveredSlide === index ? "scale(1.05)" : undefined }}
                />
              </Link>
            </article>
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <p className="text-xs tabular-nums text-slate-500" aria-live="polite">
          {(activeIndex % articles.length) + 1} / {articles.length}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => moveTo(activeIndex - 1)}
            aria-label="Previous Startups and SaaS story"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-offset-2"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => moveTo(activeIndex + 1)}
            aria-label="Next Startups and SaaS story"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-offset-2"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
