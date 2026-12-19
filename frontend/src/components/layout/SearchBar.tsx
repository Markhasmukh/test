"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Search, X } from "lucide-react";
import { CATEGORY_MAP, type CategorySlug } from "@/data/categories";
import {
  ANALYTICS_EVENTS,
  sanitizeSearchTerm,
  trackEvent,
} from "@/lib/analytics";

export interface SearchArticleSummary {
  slug: string;
  title: string;
  excerpt: string;
  categorySlug: CategorySlug;
  displayDate: string;
  readingTime: string;
}

interface SearchBarProps {
  articles: SearchArticleSummary[];
  remoteSearchEnabled?: boolean;
}

export function SearchBar({ articles, remoteSearchEnabled = false }: SearchBarProps) {
  const [query, setQuery] = useState("");
  const [remoteResults, setRemoteResults] = useState<SearchArticleSummary[]>([]);
  const [settledRemoteQuery, setSettledRemoteQuery] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastTrackedQueryRef = useRef<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (!expanded || !remoteSearchEnabled) return;
    const trimmed = query.trim();
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: trimmed, limit: trimmed ? "6" : "5" });
        const response = await fetch(`/api/v1/search?${params}`, { signal: controller.signal });
        if (!response.ok) return;
        const result = await response.json() as { data: SearchArticleSummary[] };
        setRemoteResults(result.data);
        setSettledRemoteQuery(trimmed);
      } catch {
        if (!controller.signal.aborted) {
          setRemoteResults([]);
          setSettledRemoteQuery(trimmed);
        }
      }
    }, trimmed ? 180 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [expanded, query, remoteSearchEnabled]);

  const localResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return articles.slice(0, 5);
    return articles
      .filter((article) =>
        `${article.title} ${article.excerpt} ${CATEGORY_MAP[article.categorySlug].name}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6);
  }, [articles, query]);
  const results = remoteSearchEnabled ? remoteResults : localResults;

  // Fire custom search only after a settled dropdown query (>= 2 chars), avoiding per-keystroke noise.
  useEffect(() => {
    const trimmed = query.trim();
    if (!expanded || trimmed.length < 2) {
      if (!trimmed) lastTrackedQueryRef.current = null;
      return;
    }
    if (remoteSearchEnabled && settledRemoteQuery !== trimmed) return;

    const sanitized = sanitizeSearchTerm(trimmed);
    const trackingKey = `${sanitized.toLowerCase()}::${results.length}`;
    if (!sanitized || lastTrackedQueryRef.current === trackingKey) return;

    const timer = setTimeout(() => {
      if (lastTrackedQueryRef.current === trackingKey) return;
      lastTrackedQueryRef.current = trackingKey;
      trackEvent(ANALYTICS_EVENTS.search, {
        search_term: sanitized,
        result_count: results.length,
        search_surface: "header_dropdown",
      });
    }, 800);

    return () => clearTimeout(timer);
  }, [expanded, query, remoteSearchEnabled, results.length, settledRemoteQuery]);

  function closeSearch() {
    setExpanded(false);
    setPinnedOpen(false);
    setQuery("");
    setSettledRemoteQuery(null);
    lastTrackedQueryRef.current = null;
    inputRef.current?.blur();
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    closeSearch();
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") closeSearch();
  }

  return (
    <div
      ref={containerRef}
      className="relative shrink-0"
      onFocusCapture={() => setExpanded(true)}
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => {
        if (!pinnedOpen && document.activeElement !== inputRef.current) setExpanded(false);
      }}
      onBlur={(event) => {
        if (!containerRef.current?.contains(event.relatedTarget as Node | null) && !pinnedOpen) {
          setExpanded(false);
        }
      }}
    >
      <form
        role="search"
        onSubmit={handleSubmit}
        className={`flex h-9 items-center overflow-hidden rounded-full border-2 transition-[width,background-color,box-shadow] duration-300 ease-out motion-reduce:transition-none ${
          expanded
            ? "w-[min(250px,calc(100vw-2rem))] border-ink bg-white shadow-md sm:w-[260px]"
            : "w-9 border-ink bg-slate-50 hover:bg-slate-100"
        }`}
      >
        <button
          type="button"
          onClick={() => {
            if (expanded && pinnedOpen) {
              closeSearch();
              return;
            }
            setExpanded(true);
            setPinnedOpen(true);
            requestAnimationFrame(() => inputRef.current?.focus());
          }}
          aria-label={expanded && pinnedOpen ? "Close search" : "Search articles"}
          aria-expanded={expanded}
          className="flex h-8 w-8 shrink-0 items-center justify-center text-slate-700 transition-colors hover:text-crimson"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
        </button>
        <input
          ref={inputRef}
          type="search"
          value={query}
          onFocus={() => setExpanded(true)}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          aria-label="Search articles"
          aria-controls="header-search-results"
          placeholder="Search articles..."
          tabIndex={expanded ? 0 : -1}
          className={`h-full min-w-0 flex-1 bg-transparent pr-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-opacity duration-200 motion-reduce:transition-none ${
            expanded ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        />
        {expanded && query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="mr-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </form>

      {expanded && (
        <div
          id="header-search-results"
          className="absolute right-0 top-[calc(100%+10px)] z-50 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border-2 border-ink bg-white shadow-xl"
        >
          {results.length > 0 ? (
            <ul className="no-scrollbar max-h-[min(60vh,420px)] divide-y divide-ink/15 overflow-y-auto">
              {results.map((item, idx) => {
                const category = CATEGORY_MAP[item.categorySlug];
                return (
                  <li key={item.slug}>
                    <Link
                      href={`/articles/${item.slug}`}
                      onClick={() => {
                        const sanitized = sanitizeSearchTerm(query);
                        if (sanitized) {
                          trackEvent(ANALYTICS_EVENTS.searchResultClick, {
                            search_term: sanitized,
                            target_slug: item.slug,
                            target_category_slug: item.categorySlug,
                            search_surface: "header_dropdown",
                            result_position: idx + 1,
                          });
                        }
                        closeSearch();
                      }}
                      className="group flex items-start justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50"
                    >
                      <span>
                        <span className={`block text-[11px] font-semibold ${category.textAccentClass}`}>
                          {category.name}
                          <span className="font-normal text-slate-500"> · {item.displayDate}</span>
                        </span>
                        <span className="mt-1 block text-sm font-bold text-slate-900 transition-colors group-hover:text-crimson">
                          {item.title}
                        </span>
                      </span>
                      <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-slate-400 transition-colors group-hover:text-crimson" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-6 text-center text-sm text-slate-500">
              No matching articles found{query.trim() ? ` for “${query.trim()}”` : ""}.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
