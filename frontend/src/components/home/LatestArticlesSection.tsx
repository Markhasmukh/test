"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Article } from "@/data/articles";
import { CATEGORIES, type CategorySlug } from "@/data/categories";
import { RuledHeading } from "@/components/shared/RuledHeading";
import { cardTitle, dottedGridRules } from "@/components/home/sectionParts";
import { cn } from "@/lib/utils";
import { EmptySection } from "@/components/shared/EmptySection";
import { ANALYTICS_EVENTS, trackEvent } from "@/lib/analytics";
import { headlineSerif as serif } from "@/lib/fonts";

/** How many headlines the grid shows: 4 columns x 4 rows on desktop. */
const LATEST_COUNT = 16;

interface LatestArticlesSectionProps {
  defaultArticles: Article[];
  allArticles: Article[];
}

type FilterValue = "all" | CategorySlug;

const FILTER_OPTIONS: Array<{ value: FilterValue; label: string }> = [
  { value: "all", label: "All" },
  ...CATEGORIES.map((c) => ({ value: c.slug, label: c.shortName })),
];

export function LatestArticlesSection({
  defaultArticles,
  allArticles,
}: LatestArticlesSectionProps) {
  const [selectedFilter, setSelectedFilter] = useState<FilterValue>("all");

  const visibleArticles = useMemo(() => {
    if (selectedFilter === "all") {
      return defaultArticles.slice(0, LATEST_COUNT);
    }
    return allArticles
      .filter((article) => article.categorySlug === selectedFilter)
      .slice(0, LATEST_COUNT);
  }, [selectedFilter, defaultArticles, allArticles]);

  return (
    <section
      aria-labelledby="latest-articles-heading"
      className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8"
    >
      {/* Heading + category filter */}
      <div className="mb-6">
        <RuledHeading id="latest-articles-heading" title="Latest Articles" className="mb-4" />

        <div className="flex justify-center">
          <div
            role="tablist"
            aria-label="Filter latest articles by category"
            className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-full border-2 border-ink bg-white p-1.5 shadow-card"
          >
            {FILTER_OPTIONS.map((option) => {
              const isActive = selectedFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    if (option.value === selectedFilter) return;
                    setSelectedFilter(option.value);
                    trackEvent(ANALYTICS_EVENTS.categoryClick, {
                      category_slug: option.value,
                      category_name: option.label,
                      link_location: "latest_filter_tab",
                      click_action: "filter_tab",
                    });
                  }}
                  className={cn(
                    "shrink-0 cursor-pointer whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-bold transition-all sm:px-5",
                    isActive
                      ? "bg-ink text-white"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Text-only headline grid: 4 columns x 4 rows, dotted rules */}
      {visibleArticles.length === 0 ? (
        <EmptySection
          message={
            selectedFilter === "all"
              ? "No articles yet. The latest stories will appear here."
              : "No articles in this category yet."
          }
        />
      ) : (
      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {visibleArticles.map((article, i) => {
          const rules = dottedGridRules(i, visibleArticles.length, 4);
          return (
          <li key={article.slug} className={rules.column}>
            <article className={cn("h-full py-5", rules.bottom)}>
              <h3
                className={cn(
                  serif.className,
                  "text-[21px] font-bold leading-[1.3] tracking-[-0.01em] text-ink"
                )}
              >
                <Link
                  href={`/articles/${article.slug}`}
                  className="decoration-1 underline-offset-[3px] hover:underline focus-visible:underline"
                >
                  {cardTitle(article.title)}
                </Link>
              </h3>
            </article>
          </li>
          );
        })}
      </ol>
      )}
    </section>
  );
}
