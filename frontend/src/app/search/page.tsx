import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { searchArticles as searchStaticArticles } from "@/data/articles";
import { CATEGORIES } from "@/data/categories";
import { ArticleCard } from "@/components/shared/ArticleCard";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { SearchPageTracker } from "@/components/analytics/SearchPageTracker";
import { sanitizeSearchTerm } from "@/lib/analytics";
import { buildMetadata } from "@/lib/seo";
import { connection } from "next/server";
import { contentSource } from "@/lib/content-source";
import { backendGet } from "@/lib/backend-api";
import { toArticlePreview } from "@/lib/backend-content";
import type { ArticleSummary } from "@/lib/backend-api-types";

export const metadata: Metadata = buildMetadata({
  title: "Search Articles",
  description:
    "Search Klientyora coverage across AI agents, Go and TypeScript engineering, open source, startups, cybersecurity, and digital business.",
  path: "/search",
  noIndex: true,
});

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  let results;
  if (contentSource === "database") {
    await connection();
    const params = new URLSearchParams({ q, limit: "50" });
    const result = await backendGet<{ data: ArticleSummary[] }>(`/api/v1/search?${params}`);
    results = result.data.map(toArticlePreview);
  } else {
    results = searchStaticArticles(q);
  }

  const trimmedQuery = q.trim();
  const sanitizedQuery = sanitizeSearchTerm(trimmedQuery);

  return (
    <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-8 pb-14">
      {trimmedQuery && (
        <SearchPageTracker query={trimmedQuery} resultCount={results.length} />
      )}
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Search" }]} />

      <div className="max-w-2xl">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
          Search Klientyora
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600">
          Explore reporting, engineering guides, and benchmarks across all six
          editorial verticals.
        </p>

        <form action="/search" method="GET" className="mt-6">
          <label htmlFor="page-search-input" className="sr-only">
            Search articles
          </label>
          <div className="flex items-center gap-2 rounded-2xl border-2 border-ink bg-white p-1.5 shadow-card focus-within:ring-2 focus-within:ring-crimson/25">
            <Search className="h-5 w-5 text-slate-400 ml-3 shrink-0" aria-hidden="true" />
            <input
              id="page-search-input"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Search AI agents, Go, open source, zero-trust, SaaS..."
              className="flex-1 bg-transparent px-2 py-2 text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-ink px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:opacity-95 transition-opacity cursor-pointer"
            >
              Search
            </button>
          </div>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">Popular topics:</span>
          {["AI Agents", "Go", "Self-Hosted", "Cybersecurity", "SaaS"].map(
            (term) => (
              <Link
                key={term}
                href={`/search?q=${encodeURIComponent(term)}`}
                className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700 hover:bg-slate-200 transition-colors"
              >
                {term}
              </Link>
            )
          )}
        </div>
      </div>

      <div className="mt-10">
        <p className="text-sm font-semibold text-slate-700 mb-5">
          {q.trim()
            ? `${results.length} ${results.length === 1 ? "result" : "results"} for "${q.trim()}"`
            : `Showing all ${results.length} published articles`}
        </p>

        {results.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {results.map((article, idx) => (
              <ArticleCard
                key={article.slug}
                article={article}
                tracking={
                  sanitizedQuery
                    ? {
                        event: "search_result_click",
                        searchTerm: sanitizedQuery,
                        searchSurface: "search_page",
                        resultPosition: idx + 1,
                      }
                    : undefined
                }
              />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border-2 border-ink bg-slate-50 p-10 text-center">
            <p className="text-base font-bold text-slate-900">
              No articles matched &ldquo;{q.trim()}&rdquo;
            </p>
            <p className="mt-2 text-sm text-slate-600">
              Try searching for a broader keyword or browse one of our six
              verticals directly:
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {CATEGORIES.map((cat) => (
                <Link
                  key={cat.slug}
                  href={`/category/${cat.slug}`}
                  data-analytics-event="category_click"
                  data-analytics-category-slug={cat.slug}
                  data-analytics-category-name={cat.name}
                  data-analytics-link-location="search_empty"
                  className="rounded-full border-2 border-ink bg-white px-4 py-1.5 text-xs font-semibold text-slate-800 hover:bg-ink hover:text-white"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
