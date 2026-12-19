"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpDown,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Eye,
  FileEdit,
  FileText,
  Home,
  Images,
  PenSquare,
  Plus,
  Radio,
  RefreshCw,
  Search,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { adminApi, type AdminAnalyticsResponse } from "@/lib/admin-api";
import { useToast } from "@/components/admin/Toast";
import { AudienceAreaChart } from "@/components/admin/AudienceAreaChart";
import { PublishingBarChart } from "@/components/admin/PublishingBarChart";
import { WorldReachMap } from "@/components/admin/WorldReachMap";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ArticleThumbnail } from "@/components/admin/ArticleThumbnail";
import { AuthorAvatar } from "@/components/admin/AuthorAvatar";
import { ArticlePreviewModal } from "@/components/admin/ArticlePreview";
import {
  cn,
  formatCompactNumber,
  formatDisplayDate,
  formatNumber,
  formatRelativeTime,
} from "@/lib/utils";
import type {
  AdminArticle,
  ArticleStatus,
  DashboardDatePreset,
  DateRangeOption,
} from "@/types/admin";

export default function AdminDashboardPage() {
  const router = useRouter();
  const { articles, authors, categories, liveBlogs, activities, siteSettings, refreshAll } =
    useAdminStore();
  const { showToast } = useToast();

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const weekAgoIso = useMemo(
    () => new Date(Date.now() - 6 * 86_400_000).toISOString().slice(0, 10),
    []
  );
  const yesterdayIso = useMemo(
    () => new Date(Date.now() - 86_400_000).toISOString().slice(0, 10),
    []
  );

  // Top Command Bar State
  const [headerFilter, setHeaderFilter] = useState<DashboardDatePreset>("today");
  const [customStart, setCustomStart] = useState(weekAgoIso);
  const [customEnd, setCustomEnd] = useState(todayIso);
  const [customPickerOpen, setCustomPickerOpen] = useState(false);
  const [chartOverrideRange, setChartOverrideRange] =
    useState<DateRangeOption | null>(null);
  const [darkPanelMode, setDarkPanelMode] = useState<"map" | "chart">("chart");

  const [recentQuery, setRecentQuery] = useState("");
  const [recentStatus, setRecentStatus] = useState<"all" | ArticleStatus>("all");
  const [recentCategory, setRecentCategory] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "views">("newest");
  const [refreshing, setRefreshing] = useState(false);
  const [previewArticle, setPreviewArticle] = useState<AdminArticle | null>(null);
  const [analytics, setAnalytics] = useState<AdminAnalyticsResponse | null>(null);

  useEffect(() => {
    let active = true;
    const params = chartOverrideRange
      ? { range: chartOverrideRange }
      : headerFilter === "today"
        ? { start: todayIso, end: todayIso }
        : headerFilter === "yesterday"
          ? { start: yesterdayIso, end: yesterdayIso }
          : { start: customStart, end: customEnd };
    adminApi
      .getAnalytics(params)
      .then((res) => {
        if (active) setAnalytics(res);
      })
      .catch(() => {
        if (active) setAnalytics(null);
      });
    return () => {
      active = false;
    };
  }, [chartOverrideRange, headerFilter, customStart, customEnd, todayIso, yesterdayIso, articles.length]);

  const activeFilterLabel = useMemo(() => {
    if (chartOverrideRange) return chartOverrideRange.toUpperCase();
    if (headerFilter === "today") return "Today";
    if (headerFilter === "yesterday") return "Yesterday";
    return `${formatDisplayDate(customStart)} – ${formatDisplayDate(customEnd)}`;
  }, [chartOverrideRange, headerFilter, customStart, customEnd]);

  const nextScheduled = useMemo(() => {
    const dates = articles
      .filter((a) => a.status === "scheduled" && a.publishedAt)
      .map((a) => a.publishedAt)
      .sort();
    return dates[0] ?? "";
  }, [articles]);

  const kpis = useMemo(() => {
    const published = articles.filter((a) => a.status === "published").length;
    const drafts = articles.filter((a) => a.status === "draft").length;
    const scheduled = articles.filter((a) => a.status === "scheduled").length;
    const inReview = articles.filter((a) => a.status === "in_review").length;
    const liveStreams = liveBlogs.filter((b) => b.status === "live").length;
    const totalArticleViews =
      analytics?.counts.totalArticleViews ??
      articles.reduce((sum, a) => sum + a.views, 0);
    return {
      total: articles.length,
      published,
      drafts,
      scheduled,
      inReview,
      liveStreams,
      authorsCount: authors.length,
      totalArticleViews,
      viewsLabel: formatCompactNumber(totalArticleViews),
    };
  }, [articles, authors.length, liveBlogs, analytics]);

  const series = useMemo(
    () =>
      (analytics?.series ?? []).map((pt) => ({
        label: pt.label,
        pageViews: pt.pageViews,
        uniqueVisitors: pt.uniqueVisitors,
        sessions: pt.sessions,
        publishedCount: pt.publishedCount,
      })),
    [analytics]
  );

  const categoryStats = useMemo(() => {
    const rows = categories.map((cat) => {
      const catArticles = articles.filter((a) => a.categorySlug === cat.slug);
      const views = catArticles.reduce((sum, a) => sum + a.views, 0);
      return { category: cat, articleCount: catArticles.length, views };
    });
    const totalViews = Math.max(
      1,
      rows.reduce((sum, r) => sum + r.views, 0)
    );
    return rows
      .map((r) => ({ ...r, sharePct: Math.round((r.views / totalViews) * 100) }))
      .sort((a, b) => b.views - a.views);
  }, [articles, categories]);

  const recentArticles = useMemo(() => {
    const list = articles.filter((art) => {
      if (recentStatus !== "all" && art.status !== recentStatus) return false;
      if (recentCategory !== "all" && art.categorySlug !== recentCategory)
        return false;
      if (recentQuery.trim()) {
        const q = recentQuery.toLowerCase();
        if (
          !art.title.toLowerCase().includes(q) &&
          !art.subtopic.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
    const sorted =
      sortBy === "views"
        ? [...list].sort((a, b) => b.views - a.views)
        : [...list].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    return sorted.slice(0, 5);
  }, [articles, recentStatus, recentCategory, recentQuery, sortBy]);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await refreshAll();
      const params = chartOverrideRange
        ? { range: chartOverrideRange }
        : { start: customStart, end: customEnd };
      const fresh = await adminApi.getAnalytics(params);
      setAnalytics(fresh);
      showToast({
        title: "Newsroom metrics refreshed",
        description: `Synchronized live PostgreSQL data for ${activeFilterLabel}.`,
        variant: "info",
      });
    } catch (error) {
      showToast({
        title: "Refresh failed",
        description: error instanceof Error ? error.message : "Could not reach backend.",
        variant: "error",
      });
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. TOP WHITE COMMAND CARD (Matches Reference Top Search/Filter White Card) */}
      <section className="relative rounded-[18px] bg-white p-4 sm:p-5 shadow-[0_6px_22px_-8px_rgba(36,51,50,0.12)]">
        {/* Row 1: Greeting + Pill Search + Date Filter + Refresh */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_auto_auto]">
          {/* Dual-pill Search & Swap Bar */}
          <div className="flex flex-wrap items-center gap-2 rounded-full bg-[#E3ECEB] px-3.5 py-1.5">
            <Search className="h-4 w-4 text-[#3D5251] shrink-0" aria-hidden="true" />
            <input
              type="search"
              value={recentQuery}
              onChange={(e) => setRecentQuery(e.target.value)}
              placeholder={`Good morning, ${siteSettings.account.name} — search Klientyora stories...`}
              aria-label="Search editorial stories"
              className="h-7 min-w-[180px] flex-1 bg-transparent text-[12.5px] font-semibold text-ink placeholder:text-[#5F7270] focus:outline-none"
            />
            {recentQuery && (
              <button
                type="button"
                onClick={() => setRecentQuery("")}
                aria-label="Clear filter"
                className="rounded-full p-1 text-muted hover:text-ink cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <span className="hidden sm:inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#3D5251] text-white">
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="hidden sm:inline text-[11px] font-bold uppercase tracking-wider text-[#3D5251] pr-1">
              {formatDisplayDate(todayIso)}
            </span>
          </div>

          {/* Date Filter Pill (Today | Yesterday | Custom Date) */}
          <div className="relative">
            <div
              role="group"
              aria-label="Dashboard date filter"
              className="inline-flex h-10 w-full sm:w-auto items-center justify-between rounded-full bg-[#E3ECEB] p-1"
            >
              {(
                [
                  { value: "today", label: "Today" },
                  { value: "yesterday", label: "Yesterday" },
                  { value: "custom", label: "Custom Date" },
                ] as const
              ).map((opt) => {
                const isActive =
                  !chartOverrideRange && headerFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setChartOverrideRange(null);
                      setHeaderFilter(opt.value);
                      if (opt.value === "custom") {
                        setCustomPickerOpen((prev) => !prev);
                      } else {
                        setCustomPickerOpen(false);
                      }
                    }}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer",
                      isActive
                        ? "bg-[#3D5251] text-white shadow-xs"
                        : "text-[#3D5251] hover:bg-white/60"
                    )}
                  >
                    {opt.value === "custom" && (
                      <Calendar className="h-3.5 w-3.5 text-[#D49E35]" />
                    )}
                    <span>
                      {opt.value === "custom" &&
                      !chartOverrideRange &&
                      headerFilter === "custom"
                        ? `${formatDisplayDate(customStart).replace(/,\s*\d{4}$/, "")} – ${formatDisplayDate(customEnd).replace(/,\s*\d{4}$/, "")}`
                        : opt.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {customPickerOpen && (
              <div
                role="dialog"
                aria-label="Select custom date range"
                className="absolute left-0 sm:left-auto sm:right-0 top-[calc(100%+10px)] z-40 w-[min(310px,calc(100vw-3rem))] rounded-lg border border-border bg-white p-4 text-ink shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-border pb-2.5">
                  <span className="text-[12px] font-bold uppercase tracking-wider text-ink">
                    Custom Date Range
                  </span>
                  <button
                    type="button"
                    onClick={() => setCustomPickerOpen(false)}
                    aria-label="Close date picker"
                    className="rounded-md p-1 text-muted hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-3 space-y-3">
                  <div>
                    <label
                      htmlFor="dash-start-date"
                      className="block text-[10.5px] font-bold uppercase tracking-wider text-muted mb-1"
                    >
                      From Date
                    </label>
                    <input
                      id="dash-start-date"
                      type="date"
                      value={customStart}
                      max={customEnd}
                      onChange={(e) => {
                        setChartOverrideRange(null);
                        setHeaderFilter("custom");
                        setCustomStart(e.target.value);
                      }}
                      className="h-9 w-full rounded-full bg-[#E3ECEB] px-3.5 text-[12.5px] font-semibold text-ink tabular-nums focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="dash-end-date"
                      className="block text-[10.5px] font-bold uppercase tracking-wider text-muted mb-1"
                    >
                      To Date
                    </label>
                    <input
                      id="dash-end-date"
                      type="date"
                      value={customEnd}
                      min={customStart}
                      max={todayIso}
                      onChange={(e) => {
                        setChartOverrideRange(null);
                        setHeaderFilter("custom");
                        setCustomEnd(e.target.value);
                      }}
                      className="h-9 w-full rounded-full bg-[#E3ECEB] px-3.5 text-[12.5px] font-semibold text-ink tabular-nums focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderFilter("custom");
                      setChartOverrideRange(null);
                      setCustomPickerOpen(false);
                      showToast({
                        title: "Custom date range applied",
                        description: `${formatDisplayDate(customStart)} – ${formatDisplayDate(customEnd)}`,
                        variant: "info",
                      });
                    }}
                    className="h-9 w-full rounded-full bg-[#D49E35] text-[11.5px] font-bold uppercase tracking-wider text-white hover:bg-[#BA8726] cursor-pointer"
                  >
                    Apply Date Range
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Refresh Sage Pill */}
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#E3ECEB] px-4 text-[11px] font-bold uppercase tracking-wider text-[#3D5251] hover:bg-[#D5E2E0] cursor-pointer"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5 text-[#D49E35]", refreshing && "animate-spin")}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>

        {/* Row 2: Status Segmented Bar + Category Pill + Gold CTA */}
        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[1fr_auto_auto]">
          {/* Segmented Status Pills (Matches ONE WAY | ROUND TRIP | MULTI CITY) */}
          <div className="flex flex-wrap items-center gap-1 rounded-full bg-[#E3ECEB] p-1">
            {(
              [
                { value: "all", label: "All Stories" },
                { value: "published", label: "Published" },
                { value: "draft", label: "Drafts" },
                { value: "scheduled", label: "Scheduled" },
                { value: "in_review", label: "In Review" },
              ] as const
            ).map((st) => {
              const active = recentStatus === st.value;
              return (
                <button
                  key={st.value}
                  type="button"
                  onClick={() => setRecentStatus(st.value)}
                  className={cn(
                    "flex-1 min-w-[84px] rounded-full px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap",
                    active
                      ? "bg-[#3D5251] text-white shadow-xs"
                      : "text-[#4D615F] hover:text-[#243332]"
                  )}
                >
                  {st.label}
                </button>
              );
            })}
          </div>

          {/* Category Selector Pill */}
          <div className="flex items-center rounded-full bg-[#E3ECEB] px-4 h-10">
            <select
              aria-label="Filter by category"
              value={recentCategory}
              onChange={(e) => setRecentCategory(e.target.value)}
              className="bg-transparent text-[11.5px] font-bold uppercase tracking-wider text-[#3D5251] focus:outline-none cursor-pointer"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Solid Mustard-Gold Primary CTA (Matches SEARCH button) */}
          <Link
            href="/admin/articles/new"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#D49E35] px-6 text-[11.5px] font-extrabold uppercase tracking-wider text-white shadow-[0_6px_16px_-6px_rgba(212,158,53,0.75)] hover:bg-[#BA8726] transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create Article</span>
          </Link>
        </div>
      </section>

      {/* 2. COMPACT KPI STRIP (Pine, White, Gold & Sage Varied Cards) */}
      <section
        aria-label="Editorial KPIs"
        className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6"
      >
        {/* Total Articles - Deep Pine */}
        <div className="rounded-[14px] bg-[#3D5251] p-4 text-white shadow-[0_6px_18px_-8px_rgba(36,51,50,0.4)]">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#B8C9C7]">
              Total Articles
            </span>
            <FileText className="h-4 w-4 text-[#D49E35]" />
          </div>
          <p className="mt-2 text-[26px] font-extrabold leading-none tabular-nums">
            {kpis.total}
          </p>
          <p className="mt-2 text-[11px] font-semibold text-[#EED49B]">
            {kpis.inReview} in review
          </p>
        </div>

        {/* Published - Crisp White */}
        <div className="rounded-[14px] bg-white p-4 shadow-[0_6px_18px_-8px_rgba(36,51,50,0.12)]">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted">
              Published
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#2B8A5E]" />
          </div>
          <p className="mt-2 text-[26px] font-extrabold leading-none text-ink tabular-nums">
            {kpis.published}
          </p>
          <p className="mt-2 text-[11px] font-bold text-[#2B8A5E]">
            Live on site
          </p>
        </div>

        {/* Drafts - Crisp White + Gold */}
        <div className="rounded-[14px] bg-white p-4 shadow-[0_6px_18px_-8px_rgba(36,51,50,0.12)]">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted">
              Drafts
            </span>
            <FileEdit className="h-4 w-4 text-[#D49E35]" />
          </div>
          <p className="mt-2 text-[26px] font-extrabold leading-none text-ink tabular-nums">
            {kpis.drafts}
          </p>
          <p className="mt-2 text-[11px] font-semibold text-[#B37E18]">
            In editorial queue
          </p>
        </div>

        {/* Scheduled - Crisp White */}
        <div className="rounded-[14px] bg-white p-4 shadow-[0_6px_18px_-8px_rgba(36,51,50,0.12)]">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted">
              Scheduled
            </span>
            <CalendarClock className="h-4 w-4 text-[#3D5251]" />
          </div>
          <p className="mt-2 text-[26px] font-extrabold leading-none text-ink tabular-nums">
            {kpis.scheduled}
          </p>
          <p className="mt-2 text-[11px] font-semibold text-muted">
            {nextScheduled ? `Next ${formatDisplayDate(nextScheduled)}` : "None queued"}
          </p>
        </div>

        {/* Total Authors - Crisp White */}
        <div className="rounded-[14px] bg-white p-4 shadow-[0_6px_18px_-8px_rgba(36,51,50,0.12)]">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted">
              Authors
            </span>
            <Users className="h-4 w-4 text-[#2F7D75]" />
          </div>
          <p className="mt-2 text-[26px] font-extrabold leading-none text-ink tabular-nums">
            {kpis.authorsCount}
          </p>
          <p className="mt-2 text-[11px] font-semibold text-[#2F7D75]">
            {authors.filter((a) => a.status === "active").length} active staff
          </p>
        </div>

        {/* Total Views - Warm Mustard Gold Hero Metric */}
        <div className="rounded-[14px] bg-[#D49E35] p-4 text-white shadow-[0_8px_20px_-8px_rgba(212,158,53,0.65)]">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-white/85">
              Total Views
            </span>
            <Eye className="h-4 w-4 text-white" />
          </div>
          <p className="mt-2 text-[26px] font-extrabold leading-none tabular-nums">
            {kpis.viewsLabel}
          </p>
          <p className="mt-2 truncate text-[11px] font-bold text-white/90">
            Stored article views
          </p>
        </div>
      </section>

      {/* 3. MID HEADER BAR ("EDITORIAL QUEUE (28)" + White FILTER & SORT Pills) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-3">
          <h1 className="text-[18px] sm:text-[19px] font-extrabold uppercase tracking-[0.06em] text-[#243332]">
            Recent Stories ({recentArticles.length} of {articles.length})
          </h1>
          <span className="text-[12px] text-muted hidden sm:inline">
            Here&apos;s what&apos;s happening across Klientyora today.
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSortBy((s) => (s === "newest" ? "views" : "newest"))}
            className="h-8 rounded-full bg-white px-4 text-[11px] font-bold uppercase tracking-wider text-[#3D5251] shadow-[0_2px_8px_-4px_rgba(36,51,50,0.2)] hover:bg-slate-50 cursor-pointer"
          >
            Sort: {sortBy === "newest" ? "Newest" : "Most Viewed"}
          </button>
          <Link
            href="/admin/articles"
            className="inline-flex h-8 items-center gap-1 rounded-full bg-white px-4 text-[11px] font-bold uppercase tracking-wider text-[#3D5251] shadow-[0_2px_8px_-4px_rgba(36,51,50,0.2)] hover:bg-slate-50"
          >
            View All →
          </Link>
        </div>
      </div>

      {/* 4. SIGNATURE SPLIT LAYOUT: White Ticket-Style Story List (Left) + Dark Pine Audience Panel (Right) */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* LEFT COLUMN: Stacked White Cards with Dotted Horizontal Separators */}
        <div className="xl:col-span-7 overflow-hidden rounded-[18px] bg-white shadow-[0_8px_24px_-10px_rgba(36,51,50,0.14)]">
          {recentArticles.length === 0 ? (
            <div className="p-10 text-center text-[13px] text-muted">
              No stories match your filter. Clear search or status tabs above.
            </div>
          ) : (
            <div className="divide-y divide-dashed divide-[#CEDCDA]">
              {recentArticles.map((art) => {
                const cat = categories.find((c) => c.slug === art.categorySlug);
                const author = authors.find((a) => a.id === art.authorId);
                return (
                  <article
                    key={art.id}
                    className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4 hover:bg-[#F7FAFA] transition-colors"
                  >
                    {/* Left: Thumbnail + Headline + Author */}
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <ArticleThumbnail
                        src={art.featuredImage}
                        alt={art.featuredImageAlt}
                        size="sm"
                        className="rounded-lg border-[#D3DFDD]"
                      />
                      <div className="min-w-0">
                        <Link
                          href={`/admin/articles/${art.id}/edit`}
                          className="block truncate text-[14px] font-bold text-[#243332] hover:text-[#D49E35] transition-colors"
                        >
                          {art.title}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-muted">
                          <span className="font-semibold text-[#3D5251]">
                            {author?.name ?? "Staff"}
                          </span>
                          <span>·</span>
                          <span>{formatDisplayDate(art.publishedAt)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Center: Gold Read Time + Beat & Status */}
                    <div className="flex sm:flex-col items-center sm:items-center justify-between sm:justify-center gap-2 shrink-0 text-center sm:min-w-[110px]">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-muted">
                        {cat?.shortName ?? art.categorySlug}
                      </span>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#D49E35] tabular-nums">
                        {art.readingMinutes} MIN READ
                      </span>
                      <StatusBadge status={art.status} />
                    </div>

                    {/* Right: Views + Gold Action Pill */}
                    <div className="flex items-center justify-between sm:flex-col sm:items-end gap-1.5 shrink-0">
                      <p className="text-[15px] font-extrabold text-[#243332] tabular-nums">
                        {art.views > 0 ? `${formatNumber(art.views)}` : "—"}
                        <span className="ml-1 text-[10px] font-semibold uppercase text-muted">
                          views
                        </span>
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewArticle(art)}
                          className="rounded-full bg-[#E3ECEB] px-3 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#3D5251] hover:bg-[#D5E2E0] cursor-pointer"
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => router.push(`/admin/articles/${art.id}/edit`)}
                          className="rounded-full bg-[#D49E35] px-4 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-white hover:bg-[#BA8726] cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Iconic Deep Pine #3D5251 Audience Overview & Global Reach Card */}
        <aside className="xl:col-span-5 flex flex-col justify-between rounded-[18px] bg-[#3D5251] p-5 sm:p-6 text-white shadow-[0_12px_28px_-10px_rgba(36,51,50,0.45)]">
          <div>
            {/* Top Two-Column Header (Matches FROM JFK — NON-STOP — TO BOM) */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#B8C9C7]">
                  Article Views
                </p>
                <p className="mt-0.5 text-[24px] font-extrabold tracking-tight tabular-nums">
                  {formatCompactNumber(kpis.totalArticleViews)}
                </p>
              </div>
              <div className="text-center">
                <span className="rounded-full bg-[#314342] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#D49E35]">
                  {activeFilterLabel} · Live DB
                </span>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#B8C9C7]">
                  Subscribers
                </p>
                <p className="mt-0.5 text-[24px] font-extrabold tracking-tight tabular-nums">
                  {formatCompactNumber(analytics?.counts.activeSubscribers ?? 0)}
                </p>
              </div>
            </div>

            {/* Map / Trend Chart Visual Canvas */}
            <div className="my-5">
              {darkPanelMode === "map" ? (
                <div className="rounded-[14px] bg-[#354847]/70 p-3">
                  <WorldReachMap showLabels />
                  <p className="mt-2 text-center text-[10.5px] text-[#BFD0CE]">
                    Regional telemetry requires an external analytics integration.
                  </p>
                </div>
              ) : (
                <AudienceAreaChart data={series} height={190} dark />
              )}
            </div>

            {/* Dark Pill Tabs (Matches NON STOP | ONE STOP | MORE STOP) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDarkPanelMode("map")}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-[10.5px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer",
                    darkPanelMode === "map"
                      ? "bg-[#D49E35] text-white"
                      : "bg-[#314342] text-[#C5D6D4] hover:text-white"
                  )}
                >
                  Global Reach
                </button>
                <button
                  type="button"
                  onClick={() => setDarkPanelMode("chart")}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-[10.5px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer",
                    darkPanelMode === "chart"
                      ? "bg-[#D49E35] text-white"
                      : "bg-[#314342] text-[#C5D6D4] hover:text-white"
                  )}
                >
                  Trend Chart
                </button>
              </div>

              <div className="flex items-center gap-1 rounded-full bg-[#314342] p-0.5">
                {(["7d", "30d", "90d"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setChartOverrideRange(r);
                      setDarkPanelMode("chart");
                    }}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[10px] font-bold uppercase cursor-pointer",
                      chartOverrideRange === r
                        ? "bg-[#D49E35] text-white"
                        : "text-[#B8C9C7] hover:text-white"
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom Gold Range Indicator (Matches PRICE $500 — $2500 slider) */}
          <div className="mt-6 pt-4 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider text-[#B8C9C7]">
              <span>Database Inventory</span>
              <span className="text-[#D49E35]">PostgreSQL Live</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#D49E35] px-3 py-1 text-[11px] font-extrabold text-white tabular-nums">
                {formatNumber(analytics?.counts.mediaCount ?? 0)} Media Assets
              </span>
              <span className="rounded-full bg-[#D49E35] px-3 py-1 text-[11px] font-extrabold text-white tabular-nums">
                {formatNumber(kpis.liveStreams)} Live Desks
              </span>
            </div>
          </div>
        </aside>
      </section>

      {/* 5. PUBLISHING ACTIVITY + CATEGORY PERFORMANCE + ACTIVITY + QUICK ACTIONS */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Publishing Activity Bar Chart */}
        <section className="lg:col-span-5 rounded-[18px] bg-white p-5 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[17px] sm:text-[18px] font-extrabold tracking-tight text-[#243332]">
                Publishing Activity
              </h2>
              <p className="text-[12px] text-muted">
                Cadence vs newsroom target ({activeFilterLabel})
              </p>
            </div>
            <span className="rounded-full bg-[#FBF4E4] px-3 py-1 text-[11px] font-bold text-[#B37E18]">
              {kpis.published} published
            </span>
          </div>
          <PublishingBarChart data={series} targetPerBucket={1} />
        </section>

        {/* Category Performance */}
        <section className="lg:col-span-4 rounded-[18px] bg-white p-5 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
                <h2 className="text-[17px] sm:text-[18px] font-extrabold tracking-tight text-[#243332]">
                Category Performance
              </h2>
              <p className="text-[12px] text-muted">
                6 Klientyora technology verticals
              </p>
            </div>
            <Link
              href="/admin/categories"
              className="rounded-full bg-[#E3ECEB] px-3 py-1 text-[11px] font-bold text-[#3D5251] hover:bg-[#3D5251] hover:text-white transition-colors"
            >
              Manage
            </Link>
          </div>
          <div className="space-y-3">
            {categoryStats.map(({ category, articleCount, views, sharePct }) => (
              <div key={category.slug} className="space-y-1">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-bold text-ink truncate">
                    {category.name}{" "}
                    <span className="text-[11px] font-medium text-muted">
                      ({articleCount})
                    </span>
                  </span>
                  <span className="font-bold text-[#3D5251] tabular-nums">
                    {formatCompactNumber(views)} ·{" "}
                    <span className="text-[#D49E35]">{sharePct}%</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E3ECEB]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(6, sharePct)}%`,
                      backgroundColor: sharePct > 25 ? "#D49E35" : "#3D5251",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Editorial Activity + Quick Actions */}
        <section className="lg:col-span-3 flex flex-col justify-between gap-4">
          <div className="rounded-[18px] bg-white p-5 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[16.5px] font-extrabold tracking-tight text-[#243332]">
                Activity Feed
              </h2>
              <span className="rounded-full bg-[#E3ECEB] px-2.5 py-0.5 text-[10px] font-bold text-[#3D5251]">
                Recent
              </span>
            </div>
            <ol className="space-y-2.5">
              {activities.slice(0, 4).map((act) => (
                <li
                  key={act.id}
                  className="flex items-start gap-2.5 border-b border-dashed border-[#D3DFDD] pb-2 last:border-b-0 last:pb-0"
                >
                  <AuthorAvatar
                    name={act.actorName}
                    avatar={act.actorAvatar}
                    size="xs"
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={act.href ?? "/admin"}
                      className="block truncate text-[12px] font-bold text-ink hover:text-[#D49E35]"
                    >
                      {act.title}
                    </Link>
                    <p className="text-[10.5px] text-muted">
                      {formatRelativeTime(act.timestamp)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-[18px] bg-[#3D5251] p-4 text-white shadow-[0_10px_24px_-10px_rgba(36,51,50,0.4)]">
            <p className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-[#D49E35] mb-2.5">
              Quick Actions
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "New Article", href: "/admin/articles/new", icon: PenSquare },
                { label: "Add Author", href: "/admin/authors/new", icon: UserPlus },
                { label: "Media", href: "/admin/media", icon: Images },
                { label: "Live Blog", href: "/admin/live-blogs", icon: Radio },
                { label: "Homepage", href: "/admin/homepage", icon: Home },
                { label: "Analytics", href: "/admin/analytics", icon: ArrowRight },
              ].map((qa) => {
                const Icon = qa.icon;
                return (
                  <Link
                    key={qa.href}
                    href={qa.href}
                    className="flex items-center gap-1.5 rounded-full bg-[#314342] px-3 py-2 text-[11px] font-bold text-white hover:bg-[#D49E35] transition-colors"
                  >
                    <Icon className="h-3.5 w-3.5 text-[#D49E35] group-hover:text-white shrink-0" />
                    <span className="truncate">{qa.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      </section>

      <ArticlePreviewModal
        open={previewArticle !== null}
        onClose={() => setPreviewArticle(null)}
        article={previewArticle}
        category={categories.find((c) => c.slug === previewArticle?.categorySlug)}
        author={authors.find((a) => a.id === previewArticle?.authorId)}
      />
    </div>
  );
}
