"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  toArticleCardPreview,
  type ArticleCardPreview,
} from "@/lib/article-preview";
import type { CategoryDefinition } from "@/data/categories";
import { RuledHeading } from "@/components/shared/RuledHeading";
import { ScrollableTabs } from "@/components/shared/ScrollableTabs";
import { CategoryTopicCarousel } from "@/components/category/CategoryTopicCarousel";
import { cn } from "@/lib/utils";
import { toArticlePreview } from "@/lib/backend-content";

interface CategoryArticleGridProps {
  category: CategoryDefinition;
  articles: ArticleCardPreview[];
  initialHasMore?: boolean;
  serverPaginated?: boolean;
}

const PAGE_SIZE = 8;

export function CategoryArticleGrid({
  category,
  articles,
  initialHasMore = false,
  serverPaginated = false,
}: CategoryArticleGridProps) {
  const [selectedTopic, setSelectedTopic] = useState<string>("All");
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [storyOffset, setStoryOffset] = useState(0);
  const [loadedArticles, setLoadedArticles] = useState<ArticleCardPreview[]>(articles);
  const [subtopicArticles, setSubtopicArticles] = useState<Record<string, ArticleCardPreview[]>>(
    () => Object.fromEntries(category.subtopics.map((topic) => [
      topic,
      articles.filter((article) => article.subtopic === topic),
    ]))
  );
  const [remoteHasMore, setRemoteHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);

  const filteredArticles = useMemo(() => {
    if (selectedTopic === "All") return loadedArticles;
    return loadedArticles.filter((a) => a.subtopic === selectedTopic);
  }, [loadedArticles, selectedTopic]);

  const visibleArticles = filteredArticles.slice(storyOffset, storyOffset + visibleCount);
  const hasMore = visibleCount < filteredArticles.length || remoteHasMore;

  useEffect(() => {
    if (!serverPaginated) return;
    const controller = new AbortController();

    async function loadSubtopicArticles() {
      const results = await Promise.allSettled(
        category.subtopics.map(async (topic) => {
          const url = new URL(
            `/api/v1/categories/${category.slug}/articles`,
            window.location.origin
          );
          url.searchParams.set("limit", "10");
          url.searchParams.set("subtopic", topic);
          const response = await fetch(url, { signal: controller.signal });
          if (!response.ok) {
            throw new Error(`Could not load ${topic} articles (${response.status})`);
          }
          const result = await response.json() as {
            data: Parameters<typeof toArticlePreview>[0][];
          };
          return [topic, result.data.map((item) =>
            toArticleCardPreview(toArticlePreview(item))
          )] as const;
        })
      );

      if (controller.signal.aborted) return;

      setSubtopicArticles((current) => {
        const nextSubtopicArticles = { ...current };
        results.forEach((result, index) => {
          const topic = category.subtopics[index];
          if (result.status === "fulfilled") {
            nextSubtopicArticles[topic] = result.value[1];
          } else {
            console.error(`Failed to load ${topic} articles:`, result.reason);
          }
        });
        return nextSubtopicArticles;
      });
    }

    void loadSubtopicArticles();
    return () => controller.abort();
  }, [category.slug, category.subtopics, serverPaginated]);

  async function handleSelectTopic(topic: string) {
    setSelectedTopic(topic);
    setVisibleCount(PAGE_SIZE);
    setStoryOffset(0);
    if (serverPaginated) {
      setLoading(true);
      try {
        const url = new URL(`/api/v1/categories/${category.slug}/articles`, window.location.origin);
        url.searchParams.set("limit", "50");
        if (topic !== "All") url.searchParams.set("subtopic", topic);
        const response = await fetch(url);
        if (response.ok) {
          const result = await response.json() as { data: Parameters<typeof toArticlePreview>[0][]; meta: { hasMore: boolean } };
          setLoadedArticles(result.data.map((item) =>
            toArticleCardPreview(toArticlePreview(item))
          ));
          setRemoteHasMore(result.meta.hasMore);
        }
      } catch {
        // Keep the already-rendered page usable if a later page request fails.
      } finally {
        setLoading(false);
      }
    }
  }

  async function handleLoadMore() {
    if (visibleCount < filteredArticles.length) {
      setVisibleCount((prev) => prev + PAGE_SIZE);
      return;
    }
    if (!serverPaginated || !remoteHasMore || loading) return;
    setLoading(true);
    try {
      const url = new URL(`/api/v1/categories/${category.slug}/articles`, window.location.origin);
      url.searchParams.set("limit", "50");
      url.searchParams.set("offset", String(loadedArticles.length));
      if (selectedTopic !== "All") url.searchParams.set("subtopic", selectedTopic);
      const response = await fetch(url);
      if (!response.ok) return;
      const result = await response.json() as { data: Parameters<typeof toArticlePreview>[0][]; meta: { hasMore: boolean } };
      setLoadedArticles((current) => [
        ...current,
        ...result.data.map((item) => toArticleCardPreview(toArticlePreview(item))),
      ]);
      setRemoteHasMore(result.meta.hasMore);
      setVisibleCount((current) => current + PAGE_SIZE);
    } catch {
      // Keep the current results available if loading a later page fails.
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      aria-labelledby="category-latest-heading"
      className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6"
    >
      {/* Header + Topic Filters */}
      <div className="mb-6">
        <RuledHeading
          id="category-latest-heading"
          title={`Latest in ${category.name}`}
          className="mb-4"
        />

        <div className="flex justify-center">
          <ScrollableTabs
            ariaLabel={`Filter ${category.name} articles by subtopic`}
            activeKey={selectedTopic}
          >
            {["All", ...category.subtopics].map((topic) => {
              const isActive = selectedTopic === topic;
              return (
                <button
                  key={topic}
                  id={`topic-${topic.toLowerCase().replace(/\s+/g, "-")}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => void handleSelectTopic(topic)}
                  className={cn(
                    "shrink-0 cursor-pointer whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-bold transition-all sm:px-5",
                    isActive
                      ? "bg-ink text-white"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                  )}
                >
                  {topic}
                </button>
              );
            })}
          </ScrollableTabs>
        </div>
      </div>

      {/* Article Cards Grid */}
      {visibleArticles.length > 0 ? (
        <>
        <div className="grid grid-cols-1 gap-x-5 gap-y-8 border-t border-slate-300 pt-5 lg:grid-cols-12">
          {visibleArticles[0] && (
            <article className="group lg:col-span-9">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:gap-5">
                <div className="md:col-span-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {visibleArticles[0].subtopic}
                  </p>
                  <h3 className="mt-2 font-serif text-2xl font-bold leading-tight text-slate-900 group-hover:text-crimson sm:text-3xl">
                    <Link href={`/articles/${visibleArticles[0].slug}`}>
                      {visibleArticles[0].title}
                    </Link>
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {visibleArticles[0].excerpt}
                  </p>
                  <p className="mt-4 text-xs text-slate-500">
                    <time dateTime={visibleArticles[0].publishedAt}>
                      {visibleArticles[0].displayDate}
                    </time>
                    <span aria-hidden="true" className="mx-2 text-slate-300">|</span>
                    {visibleArticles[0].readingTime}
                  </p>
                </div>
                <Link
                  href={`/articles/${visibleArticles[0].slug}`}
                  aria-label={visibleArticles[0].title}
                  className="relative block aspect-[16/9] overflow-hidden bg-slate-100 md:col-span-8 md:aspect-auto md:min-h-[280px] lg:min-h-[340px]"
                >
                  <Image
                    src={visibleArticles[0].image}
                    alt={visibleArticles[0].imageAlt}
                    fill
                    priority
                    sizes="(max-width: 768px) 100vw, (max-width: 1280px) 65vw, 780px"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </Link>
              </div>
            </article>
          )}

          {visibleArticles.length > 1 && (
            <aside aria-label={`More ${category.name} stories`} className="lg:col-span-3">
              <ul className="divide-y divide-slate-300 border-y border-slate-300">
                {visibleArticles.slice(1, 4).map((article, index) => (
                  <li key={article.slug} className="py-4 first:pt-0 last:pb-0">
                    {index === 0 && (
                      <Link
                        href={`/articles/${article.slug}`}
                        className="group relative mb-3 block aspect-[16/9] overflow-hidden bg-slate-100"
                        aria-label={article.title}
                      >
                        <Image
                          src={article.image}
                          alt={article.imageAlt}
                          fill
                          sizes="(max-width: 1024px) 100vw, 300px"
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      </Link>
                    )}
                    <h3 className="font-serif text-lg font-bold leading-snug text-slate-900 hover:text-crimson">
                      <Link href={`/articles/${article.slug}`}>{article.title}</Link>
                    </h3>
                    <p className="mt-2 line-clamp-3 text-sm leading-snug text-slate-600">
                      {article.excerpt}
                    </p>
                    <p className="mt-3 text-xs text-slate-500">
                      <time dateTime={article.publishedAt}>{article.displayDate}</time>
                      <span aria-hidden="true" className="mx-2 text-slate-300">|</span>
                      {article.subtopic}
                    </p>
                  </li>
                ))}
              </ul>
            </aside>
          )}

          {visibleArticles.length > 4 && (
            <div className="grid grid-cols-2 gap-x-4 gap-y-6 lg:col-span-9 lg:grid-cols-4">
              {visibleArticles.slice(4, 8).map((article) => (
                <article key={article.slug} className="group min-w-0">
                  <Link
                    href={`/articles/${article.slug}`}
                    aria-label={article.title}
                    className="relative mb-3 block aspect-[16/9] overflow-hidden bg-slate-100"
                  >
                    <Image
                      src={article.image}
                      alt={article.imageAlt}
                      fill
                      sizes="(max-width: 1024px) 50vw, 220px"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </Link>
                  <h3 className="font-serif text-base font-bold leading-snug text-slate-900 group-hover:text-crimson">
                    <Link href={`/articles/${article.slug}`}>{article.title}</Link>
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-snug text-slate-600">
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
          )}
        </div>
        {filteredArticles.length > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-300 pt-3">
            <p className="text-xs tabular-nums text-slate-500" aria-live="polite">
              Story {storyOffset + 1} of {filteredArticles.length}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStoryOffset((offset) => Math.max(0, offset - 1))}
                disabled={storyOffset === 0}
                aria-label={`Previous ${category.name} stories`}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-offset-2"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setStoryOffset((offset) => Math.min(filteredArticles.length - 1, offset + 1))}
                disabled={storyOffset >= filteredArticles.length - 1}
                aria-label={`Next ${category.name} stories`}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-offset-2"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
        </>
      ) : (
        <div className="rounded-2xl border-2 border-ink bg-slate-50 p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            No articles matched the subtopic &ldquo;{selectedTopic}&rdquo;.
          </p>
          <button
            type="button"
          onClick={() => void handleSelectTopic("All")}
            className="mt-3 text-xs font-semibold text-crimson hover:underline cursor-pointer"
          >
            Reset topic filter
          </button>
        </div>
      )}

      {selectedTopic === "All" && (
        <div className="mt-10 space-y-10">
          {category.subtopics.map((topic) => {
            const topicSlug = topic.toLowerCase().replace(/\s+/g, "-");
            const topicStories = subtopicArticles[topic] ?? [];
            if (topicStories.length === 0) return null;

            return (
              <section
                key={topic}
                aria-labelledby={`subtopic-heading-${topicSlug}`}
                className="border-t border-slate-300 pt-4"
              >
                <CategoryTopicCarousel
                  topic={topic}
                  headingId={`subtopic-heading-${topicSlug}`}
                  articles={topicStories}
                />
              </section>
            );
          })}
        </div>
      )}

      {/* Load More / Pagination Control */}
      <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-ink/40 pt-6">
        <p className="text-xs text-slate-500">
          Showing {visibleArticles.length} of {filteredArticles.length}{" "}
          {filteredArticles.length === 1 ? "article" : "articles"}
          {selectedTopic !== "All" ? ` in ${selectedTopic}` : ""}
        </p>

        {hasMore ? (
          <button
            type="button"
            onClick={() => void handleLoadMore()}
            disabled={loading}
            className="rounded-full px-6 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
            style={{ backgroundColor: category.accentHex }}
          >
            {loading
              ? "Loading Articles…"
              : visibleCount < filteredArticles.length
                ? `Load More Articles (${filteredArticles.length - visibleCount} more)`
                : "Load More Articles"}
          </button>
        ) : (
          filteredArticles.length > PAGE_SIZE && (
            <button
              type="button"
              onClick={() => setVisibleCount(PAGE_SIZE)}
              className="rounded-full border-2 border-ink bg-white px-5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Show Fewer
            </button>
          )
        )}
      </div>
    </section>
  );
}
