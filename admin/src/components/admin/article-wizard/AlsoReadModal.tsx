"use client";

import { useEffect, useMemo, useState } from "react";
import { Newspaper, Search, Sparkles, X } from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";

export interface AlsoReadSelection {
  mode: "manual" | "auto";
  articleSlug?: string;
  articleTitle?: string;
}

interface AlsoReadModalProps {
  open: boolean;
  initial?: AlsoReadSelection;
  onClose: () => void;
  onSelect: (selection: AlsoReadSelection) => void;
}

type DateFilterOption = "all" | "7d" | "30d" | "90d";

function isWithinDays(isoDate: string, days: number): boolean {
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return false;
  const diffMs = Date.now() - parsed;
  return diffMs >= 0 && diffMs <= days * 24 * 60 * 60 * 1000;
}

export function AlsoReadModal({
  open,
  initial,
  onClose,
  onSelect,
}: AlsoReadModalProps) {
  const { articles, categories, tags: storeTags } = useAdminStore();
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [selectedDateRange, setSelectedDateRange] =
    useState<DateFilterOption>("all");

  const [customTitle, setCustomTitle] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [showCustom, setShowCustom] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setSelectedCategory("all");
    setSelectedTag("all");
    setSelectedDateRange("all");
    setCustomTitle(initial?.articleTitle ?? "");
    setCustomSlug(initial?.articleSlug ?? "");
    setShowCustom(false);

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, initial, onClose]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, { name: string; accentHex: string }>();
    for (const c of categories) {
      map.set(c.slug, { name: c.name, accentHex: c.accentHex });
    }
    return map;
  }, [categories]);

  const tagOptions = useMemo(() => {
    const set = new Set<string>();
    for (const t of storeTags) {
      if (t.name.trim()) set.add(t.name.trim());
    }
    for (const a of articles) {
      for (const t of a.tags) {
        if (t.trim()) set.add(t.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [articles, storeTags]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles
      .filter((a) => {
        if (selectedCategory !== "all" && a.categorySlug !== selectedCategory) {
          return false;
        }
        if (selectedTag !== "all") {
          const hasTag = a.tags.some(
            (t) => t.toLowerCase() === selectedTag.toLowerCase()
          );
          if (!hasTag) return false;
        }
        if (selectedDateRange === "7d" && !isWithinDays(a.publishedAt, 7)) {
          return false;
        }
        if (selectedDateRange === "30d" && !isWithinDays(a.publishedAt, 30)) {
          return false;
        }
        if (selectedDateRange === "90d" && !isWithinDays(a.publishedAt, 90)) {
          return false;
        }
        if (!q) return true;
        const catName =
          categoryMap.get(a.categorySlug)?.name.toLowerCase() ?? "";
        return (
          a.title.toLowerCase().includes(q) ||
          catName.includes(q) ||
          a.categorySlug.toLowerCase().includes(q) ||
          a.subtopic.toLowerCase().includes(q) ||
          a.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  }, [
    articles,
    categoryMap,
    query,
    selectedCategory,
    selectedTag,
    selectedDateRange,
  ]);

  if (!open) return null;

  const hasActiveFilters =
    Boolean(query.trim()) ||
    selectedCategory !== "all" ||
    selectedTag !== "all" ||
    selectedDateRange !== "all";

  function handleCustomSubmit(e: React.FormEvent) {
    e.preventDefault();
    const title = customTitle.trim();
    const slug = customSlug
      .trim()
      .replace(/^\/articles\//i, "")
      .replace(/^\/+/, "");
    if (!title || !slug) return;
    onSelect({
      mode: "manual",
      articleTitle: title,
      articleSlug: slug,
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0B1120]/65 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Insert Also Read Divider"
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[12px] border border-[#A9BDBB] bg-white text-[#111C1B] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#D8E3E1] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#314342] text-[#F4D078]">
              <Newspaper className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-[15px] font-bold text-[#111C1B]">
                Insert &ldquo;ALSO READ&rdquo; Section Break
              </h2>
              <p className="text-[12px] text-[#455655]">
                Choose a story to link or let Klientyora auto-match one.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Also Read picker"
            className="rounded-lg p-1.5 text-[#455655] hover:bg-[#EDF3F2] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Auto-Match Option + Live Preview */}
        <div className="border-b border-[#E4ECEB] bg-[#F8FAFA] px-5 py-3 space-y-2.5">
          <div className="border-y border-[#111C1B]/25 bg-white px-3 py-2 font-serif text-[14.5px] font-bold text-[#111C1B]">
            <span className="text-[#B91C1C]">ALSO READ</span>
            <span className="mx-1.5 text-[#64748B]">|</span>
            <span>
              {customTitle.trim() || "Choose an article below or auto-match"}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              onSelect({ mode: "auto" });
              onClose();
            }}
            className="flex w-full items-center justify-between rounded-[9px] border border-[#3D5251]/35 bg-white px-3.5 py-2 text-left hover:border-[#314342] hover:bg-[#EDF3F2] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-[#D49E35] shrink-0" />
              <span>
                <span className="block text-[13px] font-bold text-[#111C1B]">
                  Auto-Match Related Story
                </span>
                <span className="block text-[11.5px] text-[#455655]">
                  Automatically picks the next story from the same category
                </span>
              </span>
            </span>
            <span className="rounded bg-[#314342] px-2.5 py-1 text-[11px] font-bold text-white">
              Insert Auto
            </span>
          </button>
        </div>

        {/* Search & Filters (Category · Tag · Date) */}
        <div className="border-b border-[#E4ECEB] bg-white px-5 py-3 space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5B6D6B]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by title, category, or tag..."
                aria-label="Search articles"
                className="h-9 w-full rounded-[8px] border border-[#A9BDBB] bg-white pl-8.5 pr-3 text-[13px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:border-[#314342] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowCustom((v) => !v)}
              className="h-9 rounded-[8px] border border-[#A9BDBB] bg-white px-3 text-[12px] font-semibold text-[#243332] hover:bg-[#EDF3F2] cursor-pointer"
            >
              {showCustom ? "Hide Custom" : "Custom URL"}
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Filter by category"
              className="h-8.5 rounded-[7px] border border-[#A9BDBB] bg-white px-2.5 text-[12.5px] font-medium text-[#111C1B] focus:border-[#314342] focus:outline-none cursor-pointer"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
              aria-label="Filter by tag"
              className="h-8.5 rounded-[7px] border border-[#A9BDBB] bg-white px-2.5 text-[12.5px] font-medium text-[#111C1B] focus:border-[#314342] focus:outline-none cursor-pointer"
            >
              <option value="all">All Tags</option>
              {tagOptions.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>

            <select
              value={selectedDateRange}
              onChange={(e) =>
                setSelectedDateRange(e.target.value as DateFilterOption)
              }
              aria-label="Filter by date"
              className="h-8.5 rounded-[7px] border border-[#A9BDBB] bg-white px-2.5 text-[12.5px] font-medium text-[#111C1B] focus:border-[#314342] focus:outline-none cursor-pointer"
            >
              <option value="all">All Dates</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
            </select>
          </div>

          <div className="flex items-center justify-between text-[11.5px] font-medium text-[#5B6D6B]">
            <span>
              {filtered.length}{" "}
              {filtered.length === 1 ? "article" : "articles"} available
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSelectedCategory("all");
                  setSelectedTag("all");
                  setSelectedDateRange("all");
                }}
                className="font-semibold text-[#314342] hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {showCustom && (
          <form
            onSubmit={handleCustomSubmit}
            className="grid gap-2 border-b border-[#E4ECEB] bg-[#FAFBFB] px-5 py-3 sm:grid-cols-[1fr_200px_auto]"
          >
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Headline shown next to ALSO READ"
              required
              className="h-8.5 rounded-[7px] border border-[#A9BDBB] bg-white px-2.5 text-[12.5px]"
            />
            <input
              type="text"
              value={customSlug}
              onChange={(e) => setCustomSlug(e.target.value)}
              placeholder="article-url-slug"
              required
              className="h-8.5 rounded-[7px] border border-[#A9BDBB] bg-white px-2.5 font-mono text-[12px]"
            />
            <button
              type="submit"
              className="h-8.5 rounded-[7px] bg-[#314342] px-3 text-[12px] font-bold text-white hover:bg-[#243332] cursor-pointer"
            >
              Insert Link
            </button>
          </form>
        )}

        {/* Clean List: Only Category Badge + Clear Article Title + Select */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#E4ECEB] px-5 py-2">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#5B6D6B]">
              No articles match your filters.
            </p>
          ) : (
            filtered.slice(0, 50).map((art) => {
              const catInfo = categoryMap.get(art.categorySlug);
              const catLabel =
                catInfo?.name ?? art.categorySlug.replace(/-/g, " ");
              return (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => {
                    onSelect({
                      mode: "manual",
                      articleSlug: art.slug,
                      articleTitle: art.title,
                    });
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-4 py-3 px-2.5 text-left hover:bg-[#F3F7F6] rounded-[8px] transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <span
                      className="inline-flex items-center rounded-full border border-[#CBD8D6] bg-[#F8FAFA] px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap"
                      style={{
                        color: catInfo?.accentHex ?? "#314342",
                      }}
                    >
                      {catLabel}
                    </span>
                    <p className="text-[14px] font-semibold leading-snug text-[#111C1B]">
                      {art.title}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-[7px] border border-[#A9BDBB] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#243332]">
                    Select
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
