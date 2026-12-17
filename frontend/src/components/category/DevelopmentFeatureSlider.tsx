"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CategoryDefinition } from "@/data/categories";
import type { ArticleCardPreview } from "@/lib/article-preview";

interface DevelopmentFeatureSliderProps {
  category: CategoryDefinition;
  articles: ArticleCardPreview[];
}

export function DevelopmentFeatureSlider({
  category,
  articles,
}: DevelopmentFeatureSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const activeArticle = articles[activeIndex];

  useEffect(() => {
    if (paused || articles.length < 2) return;
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % articles.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [articles.length, paused]);

  if (!activeArticle) return null;

  function showPrevious() {
    setActiveIndex((index) => (index - 1 + articles.length) % articles.length);
  }

  function showNext() {
    setActiveIndex((index) => (index + 1) % articles.length);
  }

  return (
    <article
      aria-label="Featured Software and Development story"
      aria-roledescription="carousel"
      className="group min-w-0"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setPaused(false);
        }
      }}
    >
      <Link
        href={`/articles/${activeArticle.slug}`}
        aria-label={`Read: ${activeArticle.title}`}
        className="relative mb-3 block aspect-[16/10] overflow-hidden bg-slate-100 lg:aspect-[1.7/1]"
      >
        <Image
          src={activeArticle.image}
          alt={activeArticle.imageAlt}
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 650px"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
      </Link>

      <p className="text-xs font-bold uppercase tracking-wide text-[#5B2A86]">
        {activeArticle.subtopic}
      </p>
      <h1 className="mt-2 font-serif text-2xl font-bold leading-tight text-slate-900 group-hover:text-crimson sm:text-3xl">
        <Link href={`/articles/${activeArticle.slug}`}>{activeArticle.title}</Link>
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-700 sm:text-base">
        {activeArticle.excerpt}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          <time dateTime={activeArticle.publishedAt}>{activeArticle.displayDate}</time>
          <span aria-hidden="true" className="mx-2 text-slate-300">|</span>
          {activeArticle.readingTime}
        </p>

        {articles.length > 1 && (
          <div className="flex items-center gap-2" aria-label="Choose featured story">
            <button
              type="button"
              onClick={showPrevious}
              aria-label="Previous featured story"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-offset-2"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-10 text-center text-xs tabular-nums text-slate-500" aria-live="polite">
              {activeIndex + 1} / {articles.length}
            </span>
            <button
              type="button"
              onClick={showNext}
              aria-label="Next featured story"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-offset-2"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {articles.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2" aria-label={`${category.name} featured stories`}>
          {articles.map((article, index) => (
            <button
              key={article.slug}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={`Show story ${index + 1}: ${article.title}`}
              aria-current={index === activeIndex ? "true" : undefined}
              className={`h-1.5 rounded-full transition-all ${
                index === activeIndex
                  ? "w-7 bg-[#5B2A86]"
                  : "w-2 bg-slate-300 hover:bg-slate-500"
              }`}
            />
          ))}
        </div>
      )}
    </article>
  );
}
