"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ArticleCardPreview } from "@/lib/article-preview";

export function CategoryTopicCarousel({
  topic,
  headingId,
  articles,
}: {
  topic: string;
  headingId: string;
  articles: ArticleCardPreview[];
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideStep, setSlideStep] = useState(0);

  useEffect(() => {
    const viewport = viewportRef.current;
    const firstCard = trackRef.current?.firstElementChild;
    if (!viewport || !(firstCard instanceof HTMLElement)) return;

    const updateSlideStep = () => {
      setSlideStep(firstCard.getBoundingClientRect().width + 16);
    };
    updateSlideStep();
    const observer = new ResizeObserver(updateSlideStep);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [articles.length]);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3
          id={headingId}
          className="flex items-center gap-1 text-sm font-extrabold uppercase tracking-wide text-slate-900"
        >
          {topic}
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </h3>
        {articles.length > 1 && (
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveIndex((index) => Math.max(0, index - 1))}
              disabled={activeIndex === 0}
              aria-label={`Previous ${topic} stories`}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-offset-2"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex((index) => Math.min(articles.length - 1, index + 1))}
              disabled={activeIndex >= articles.length - 1}
              aria-label={`Next ${topic} stories`}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-offset-2"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div
        ref={viewportRef}
        className="overflow-hidden"
        aria-label={`${topic} articles`}
      >
        <div
          ref={trackRef}
          className="flex gap-4 transition-transform duration-700 ease-in-out motion-reduce:transition-none"
          style={{ transform: `translate3d(-${activeIndex * slideStep}px, 0, 0)` }}
        >
        {articles.map((article) => (
          <article
            key={article.slug}
            className="group min-w-0 basis-[85%] shrink-0 sm:basis-[65%] lg:basis-[65%]"
          >
            <Link
              href={`/articles/${article.slug}`}
              aria-label={article.title}
              className="relative mb-3 block aspect-[16/9] overflow-hidden bg-slate-100"
            >
              <Image
                src={article.image}
                alt={article.imageAlt}
                fill
                sizes="(max-width: 640px) 100vw, 50vw"
                className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </Link>
            <h4 className="font-serif text-lg font-bold leading-snug text-slate-900 group-hover:text-crimson">
              <Link href={`/articles/${article.slug}`}>{article.title}</Link>
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {article.excerpt}
            </p>
            <p className="mt-3 text-xs text-slate-500">
              <time dateTime={article.publishedAt}>{article.displayDate}</time>
              <span aria-hidden="true" className="mx-2 text-slate-300">|</span>
              {article.subtopic}
            </p>
          </article>
        ))}
        </div>
      </div>
    </div>
  );
}
