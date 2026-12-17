"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  FileEdit,
  FileText,
  Home,
  Images,
  PenSquare,
  Plus,
  Radio,
  RefreshCw,
  UserPlus,
  Users,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { AUDIENCE_DATASETS } from "@/data/admin/analytics";
import { useToast } from "@/components/admin/Toast";
import { StatCard } from "@/components/admin/StatCard";
import { ChartCard } from "@/components/admin/ChartCard";
import { AudienceAreaChart } from "@/components/admin/AudienceAreaChart";
import { PublishingBarChart } from "@/components/admin/PublishingBarChart";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { SearchInput } from "@/components/admin/SearchInput";
import { FilterDropdown } from "@/components/admin/FilterDropdown";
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
import type { AdminArticle, DateRangeOption } from "@/types/admin";

export default function AdminDashboardPage() {
  const router = useRouter();
  const { articles, authors, categories, activities, siteSettings } =
    useAdminStore();
  const { showToast } = useToast();

  const [dateRange, setDateRange] = useState<DateRangeOption>("30d");
  const [refreshing, setRefreshing] = useState(false);
  const [recentQuery, setRecentQuery] = useState("");
  const [recentStatus, setRecentStatus] = useState("all");
  const [recentCategory, setRecentCategory] = useState("all");
  const [previewArticle, setPreviewArticle] = useState<AdminArticle | null>(null);

  const audience = AUDIENCE_DATASETS[dateRange];

  const kpis = useMemo(() => {
    const published = articles.filter((a) => a.status === "published").length;
    const drafts = articles.filter((a) => a.status === "draft").length;
    const scheduled = articles.filter((a) => a.status === "scheduled").length;
    const inReview = articles.filter((a) => a.status === "in_review").length;
    const totalArticleViews = articles.reduce((sum, a) => sum + a.views, 0);
    return {
      total: articles.length,
      published,
      drafts,
      scheduled,
      inReview,
      authorsCount: authors.length,
      viewsLabel:
        dateRange === "30d"
          ? formatCompactNumber(Math.max(audience.pageViews, totalArticleViews))
          : formatCompactNumber(audience.pageViews),
    };
  }, [articles, authors.length, audience.pageViews, dateRange]);

  const categoryStats = useMemo(() => {
    const rows = categories.map((cat) => {
      const catArticles = articles.filter((a) => a.categorySlug === cat.slug);
      const views = catArticles.reduce((sum, a) => sum + a.views, 0);
      return {
        category: cat,
        articleCount: catArticles.length,
        views,
      };
    });
    const totalViews = Math.max(
      1,
      rows.reduce((sum, r) => sum + r.views, 0)
    );
    return rows
      .map((r) => ({
        ...r,
        sharePct: Math.round((r.views / totalViews) * 100),
      }))
      .sort((a, b) => b.views - a.views);
  }, [articles, categories]);

  const recentArticles = useMemo(() => {
    return articles
      .filter((art) => {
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
      })
      .slice(0, 6);
  }, [articles, recentStatus, recentCategory, recentQuery]);

  function handleRefresh() {
    setRefreshing(true);
    window.setTimeout(() => {
      setRefreshing(false);
      showToast({
        title: "Newsroom metrics refreshed",
        description: `Synchronized demo dashboard figures for ${dateRange.toUpperCase()} window.`,
        variant: "info",
      });
    }, 450);
  }

  const todayFormatted = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date("2026-12-17T12:00:00Z"));

  return (
    <div className="space-y-6">
      {/* Dashboard Command Header */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight text-ink">
              Good morning, {siteSettings.account.name}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-2.5 py-0.5 text-[11px] font-semibold text-muted">
              <Clock className="h-3 w-3 text-cobalt" aria-hidden="true" />
              {todayFormatted}
            </span>
          </div>
          <p className="mt-1 text-[13.5px] text-muted">
            Here&apos;s what&apos;s happening across Klientyora today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date Range Selector */}
          <div
            role="group"
            aria-label="Dashboard date range"
            className="inline-flex items-center rounded-xl border border-border bg-white p-1"
          >
            {(
              [
                { value: "7d", label: "7 Days" },
                { value: "30d", label: "30 Days" },
                { value: "90d", label: "90 Days" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDateRange(opt.value)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer",
                  dateRange === opt.value
                    ? "bg-navy text-white"
                    : "text-muted hover:text-ink"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 text-[12.5px] font-semibold text-ink hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5 text-muted", refreshing && "animate-spin")}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>

          <Link
            href="/admin/articles/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-cobalt px-4 text-[12.5px] font-semibold text-white shadow-sm hover:bg-cobalt-dark transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create Article</span>
          </Link>
        </div>
      </section>

      {/* Six Varied KPI Cards */}
      <section aria-label="Key editorial metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Total Articles"
          value={kpis.total}
          delta="+4 this wk"
          deltaTone="positive"
          context={`${kpis.inReview} in review`}
          icon={FileText}
          accentColor="#315BFF"
          variant="accent-bar"
          sparkline={[19, 21, 22, 24, 25, 27, kpis.total]}
        />
        <StatCard
          label="Published"
          value={kpis.published}
          delta={`${Math.round((kpis.published / Math.max(1, kpis.total)) * 100)}% live`}
          deltaTone="positive"
          context="On site"
          icon={CheckCircle2}
          accentColor="#16A36A"
          variant="clean-spark"
        />
        <StatCard
          label="Drafts"
          value={kpis.drafts}
          delta={kpis.drafts > 0 ? "Active" : "Clear"}
          deltaTone="neutral"
          context="In editorial queue"
          icon={FileEdit}
          accentColor="#E8A23B"
          variant="accent-bar"
        />
        <StatCard
          label="Scheduled"
          value={kpis.scheduled}
          delta="Next Dec 19"
          deltaTone="neutral"
          context="Queued releases"
          icon={CalendarClock}
          accentColor="#8157E8"
          variant="clean-spark"
        />
        <StatCard
          label="Total Authors"
          value={kpis.authorsCount}
          delta={`${authors.filter((a) => a.status === "active").length} active`}
          deltaTone="positive"
          context="Staff & guests"
          icon={Users}
          accentColor="#12A594"
          variant="accent-bar"
        />
        <StatCard
          label="Total Views"
          value={kpis.viewsLabel}
          delta={audience.pageViewsDelta}
          deltaTone="positive"
          context={`${dateRange} demo`}
          icon={Eye}
          accentColor="#24B8D8"
          variant="tinted"
          sparkline={audience.series.map((s) => s.pageViews)}
        />
      </section>

      {/* Audience Overview + Publishing Activity */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <ChartCard
          title="Audience Overview"
          subtitle="Readership volume and engagement across Klientyora technology verticals"
          badge="Demo Data"
          className="xl:col-span-8"
          actions={
            <div className="inline-flex rounded-lg border border-border bg-canvas p-0.5">
              {(["7d", "30d", "90d"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setDateRange(r)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-[11px] font-bold uppercase cursor-pointer",
                    dateRange === r
                      ? "bg-white text-cobalt shadow-xs"
                      : "text-muted hover:text-ink"
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
          }
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-muted">
              <span>
                Sample readership telemetry modeled for frontend demonstration ({dateRange} window).
              </span>
              <Link
                href="/admin/analytics"
                className="inline-flex items-center gap-1 font-semibold text-cobalt hover:underline"
              >
                Full Analytics Report
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          }
        >
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-canvas/60 px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-muted">Page Views</p>
              <p className="mt-0.5 text-[18px] font-bold text-ink tabular-nums">
                {formatNumber(audience.pageViews)}
              </p>
              <p className="text-[11px] font-semibold text-success">
                {audience.pageViewsDelta}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-canvas/60 px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-muted">Unique Visitors</p>
              <p className="mt-0.5 text-[18px] font-bold text-ink tabular-nums">
                {formatNumber(audience.uniqueVisitors)}
              </p>
              <p className="text-[11px] font-semibold text-success">
                {audience.visitorsDelta}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-canvas/60 px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-muted">Sessions</p>
              <p className="mt-0.5 text-[18px] font-bold text-ink tabular-nums">
                {formatNumber(audience.sessions)}
              </p>
              <p className="text-[11px] font-semibold text-success">
                {audience.sessionsDelta}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-canvas/60 px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-muted">Avg. Engagement</p>
              <p className="mt-0.5 text-[18px] font-bold text-ink tabular-nums">
                {audience.avgEngagement}
              </p>
              <p className="text-[11px] font-semibold text-cobalt">
                {audience.engagementDelta} vs prev
              </p>
            </div>
          </div>
          <AudienceAreaChart data={audience.series} height={240} />
        </ChartCard>

        <ChartCard
          title="Publishing Activity"
          subtitle="Editorial cadence against weekly newsroom target"
          className="xl:col-span-4 flex flex-col justify-between"
          actions={
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 border border-amber-200">
              <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
              Goal: {audience.publishingTargetPerWeek}/wk
            </span>
          }
          footer={
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-muted">
                Total output in range:{" "}
                <strong className="text-ink tabular-nums">
                  {audience.series.reduce((s, d) => s + d.publishedCount, 0)} stories
                </strong>
              </span>
              <Link
                href="/admin/articles"
                className="font-semibold text-cobalt hover:underline"
              >
                Manage queue →
              </Link>
            </div>
          }
        >
          <PublishingBarChart
            data={audience.series}
            targetPerBucket={dateRange === "7d" ? 2 : dateRange === "30d" ? 5 : 7}
          />
        </ChartCard>
      </section>

      {/* Category Performance + Quick Actions + Editorial Activity */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Category Performance */}
        <section className="lg:col-span-5 rounded-2xl border border-border bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.03)]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold text-ink">
                Category Performance
              </h2>
              <p className="text-[12px] text-muted">
                Article distribution &amp; readership share across 6 beats
              </p>
            </div>
            <Link
              href="/admin/categories"
              className="text-[12px] font-semibold text-cobalt hover:underline shrink-0"
            >
              Categories →
            </Link>
          </div>

          <div className="mt-4 space-y-3.5">
            {categoryStats.map(({ category, articleCount, views, sharePct }) => (
              <div key={category.slug} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[12.5px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: category.accentHex }}
                    />
                    <span className="font-semibold text-ink truncate">
                      {category.name}
                    </span>
                    <span className="rounded bg-canvas px-1.5 py-0.5 text-[10.5px] font-semibold text-muted tabular-nums">
                      {articleCount} {articleCount === 1 ? "article" : "articles"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="font-semibold text-ink">
                      {formatCompactNumber(views)}
                    </span>
                    <span className="w-9 text-right text-[11px] font-semibold text-muted">
                      {sharePct}%
                    </span>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(4, sharePct)}%`,
                      backgroundColor: category.accentHex,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Editorial Activity Feed */}
        <section className="lg:col-span-4 rounded-2xl border border-border bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-bold text-ink">
                Editorial Activity
              </h2>
              <p className="text-[12px] text-muted">
                Latest newsroom updates &amp; workflow events
              </p>
            </div>
            <span className="rounded-full bg-canvas px-2 py-0.5 text-[10.5px] font-bold text-muted">
              Live Log
            </span>
          </div>

          <ol className="mt-4 space-y-3">
            {activities.slice(0, 5).map((act) => (
              <li key={act.id} className="flex items-start gap-3">
                <AuthorAvatar
                  name={act.actorName}
                  avatar={act.actorAvatar}
                  size="sm"
                  className="mt-0.5"
                />
                <div className="min-w-0 flex-1 border-b border-border/70 pb-2.5 last:border-b-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={act.href ?? "/admin"}
                      className="text-[12.5px] font-semibold text-ink hover:text-cobalt truncate"
                    >
                      {act.title}
                    </Link>
                    <span className="shrink-0 text-[10.5px] text-muted">
                      {formatRelativeTime(act.timestamp)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-muted line-clamp-2">
                    {act.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Quick Actions */}
        <section className="lg:col-span-3 rounded-2xl border border-border bg-navy p-5 text-white shadow-sm flex flex-col justify-between">
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-cyan">
              Newsroom Shortcuts
            </p>
            <h2 className="mt-1 text-[17px] font-bold text-white">
              Quick Actions
            </h2>
            <p className="mt-0.5 text-[12px] text-slate-300">
              Jump directly to common editorial workflows.
            </p>

            <div className="mt-4 space-y-2">
              {[
                {
                  label: "Write New Article",
                  sub: "Open structured story editor",
                  href: "/admin/articles/new",
                  icon: PenSquare,
                  color: "#315BFF",
                },
                {
                  label: "Add Author",
                  sub: "Create contributor bio & links",
                  href: "/admin/authors/new",
                  icon: UserPlus,
                  color: "#12A594",
                },
                {
                  label: "Upload Media",
                  sub: "Manage editorial imagery",
                  href: "/admin/media",
                  icon: Images,
                  color: "#8157E8",
                },
                {
                  label: "Create Live Blog",
                  sub: "Start real-time event feed",
                  href: "/admin/live-blogs",
                  icon: Radio,
                  color: "#F07868",
                },
                {
                  label: "Manage Homepage",
                  sub: "Curate hero & trending slots",
                  href: "/admin/homepage",
                  icon: Home,
                  color: "#E8A23B",
                },
              ].map((action) => {
                const Icon = action.icon;
                return (
                  <Link
                    key={action.href}
                    href={action.href}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 transition-colors hover:bg-white/12"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
                        style={{ backgroundColor: action.color }}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-semibold text-white truncate">
                          {action.label}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {action.sub}
                        </p>
                      </div>
                    </div>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-white"
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      </section>

      {/* Recent Articles Table */}
      <section className="rounded-2xl border border-border bg-white shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[16px] font-bold text-ink">Recent Articles</h2>
            <p className="text-[12px] text-muted">
              Latest stories across published, review, scheduled, and draft queues
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={recentQuery}
              onChange={setRecentQuery}
              placeholder="Filter recent titles..."
              className="w-full sm:w-52"
            />
            <FilterDropdown
              ariaLabel="Filter recent articles by status"
              value={recentStatus}
              onChange={setRecentStatus}
              options={[
                { value: "all", label: "All Statuses" },
                { value: "published", label: "Published" },
                { value: "draft", label: "Draft" },
                { value: "scheduled", label: "Scheduled" },
                { value: "in_review", label: "In Review" },
                { value: "archived", label: "Archived" },
              ]}
            />
            <FilterDropdown
              ariaLabel="Filter recent articles by category"
              value={recentCategory}
              onChange={setRecentCategory}
              options={[
                { value: "all", label: "All Categories" },
                ...categories.map((c) => ({ value: c.slug, label: c.shortName })),
              ]}
            />
            <Link
              href="/admin/articles"
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-canvas px-3 text-[12.5px] font-semibold text-ink hover:bg-slate-100"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto admin-scrollbar">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-canvas/70 text-[11px] font-bold uppercase tracking-[0.06em] text-muted">
                <th className="px-5 py-3">Article</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Author</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Views</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/80">
              {recentArticles.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-[13px] text-muted">
                    No articles match the selected dashboard filter.
                  </td>
                </tr>
              ) : (
                recentArticles.map((art) => {
                  const cat = categories.find((c) => c.slug === art.categorySlug);
                  const author = authors.find((a) => a.id === art.authorId);
                  return (
                    <tr
                      key={art.id}
                      className="transition-colors hover:bg-cobalt-soft/25"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3 min-w-0 max-w-[360px]">
                          <ArticleThumbnail
                            src={art.featuredImage}
                            alt={art.featuredImageAlt}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <Link
                              href={`/admin/articles/${art.id}/edit`}
                              className="block truncate text-[13px] font-semibold text-ink hover:text-cobalt"
                            >
                              {art.title}
                            </Link>
                            <p className="truncate text-[11px] text-muted">
                              {art.subtopic} · {art.readingMinutes} min read
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white whitespace-nowrap"
                          style={{ backgroundColor: cat?.accentHex ?? "#315BFF" }}
                        >
                          {cat?.shortName ?? art.categorySlug}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <AuthorAvatar
                            name={author?.name ?? "Staff"}
                            avatar={author?.avatar}
                            size="xs"
                          />
                          <span className="text-[12.5px] font-medium text-ink whitespace-nowrap">
                            {author?.name ?? "Klientyora Staff"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[12px] text-muted whitespace-nowrap tabular-nums">
                        {formatDisplayDate(art.publishedAt)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={art.status} />
                      </td>
                      <td className="px-4 py-3 text-right text-[12.5px] font-semibold text-ink tabular-nums">
                        {art.views > 0 ? formatNumber(art.views) : "—"}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewArticle(art)}
                            className="rounded-lg border border-border bg-white px-2.5 py-1 text-[11.5px] font-semibold text-ink hover:bg-slate-50 cursor-pointer"
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => router.push(`/admin/articles/${art.id}/edit`)}
                            className="rounded-lg bg-cobalt-soft px-2.5 py-1 text-[11.5px] font-semibold text-cobalt hover:bg-cobalt hover:text-white transition-colors cursor-pointer"
                          >
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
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
