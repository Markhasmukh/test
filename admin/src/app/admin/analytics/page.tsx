"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Clock,
  Eye,
  Globe,
  Info,
  Monitor,
  MousePointerClick,
  Users,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import {
  AUDIENCE_DATASETS,
  DEVICE_BREAKDOWN,
  GEO_DISTRIBUTION,
  TRAFFIC_SOURCES,
} from "@/data/admin/analytics";
import { StatCard } from "@/components/admin/StatCard";
import { ChartCard } from "@/components/admin/ChartCard";
import { AudienceAreaChart } from "@/components/admin/AudienceAreaChart";
import { PublishingBarChart } from "@/components/admin/PublishingBarChart";
import { ArticleThumbnail } from "@/components/admin/ArticleThumbnail";
import { cn, formatCompactNumber, formatNumber } from "@/lib/utils";
import type { DateRangeOption } from "@/types/admin";

export default function AnalyticsPage() {
  const { articles, categories, authors } = useAdminStore();
  const [dateRange, setDateRange] = useState<DateRangeOption>("30d");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const dataset = AUDIENCE_DATASETS[dateRange];

  const topArticles = useMemo(() => {
    return articles
      .filter((a) => a.status === "published")
      .filter((a) =>
        categoryFilter === "all" ? true : a.categorySlug === categoryFilter
      )
      .sort((a, b) => b.views - a.views)
      .slice(0, 8);
  }, [articles, categoryFilter]);

  const categoryPerformance = useMemo(() => {
    const rows = categories.map((cat) => {
      const catArts = articles.filter((a) => a.categorySlug === cat.slug);
      const views = catArts.reduce((s, a) => s + a.views, 0);
      return { cat, count: catArts.length, views };
    });
    const maxViews = Math.max(1, ...rows.map((r) => r.views));
    return rows
      .map((r) => ({ ...r, widthPct: Math.round((r.views / maxViews) * 100) }))
      .sort((a, b) => b.views - a.views);
  }, [articles, categories]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-ink">
            Editorial Analytics
          </h1>
          <p className="mt-0.5 text-[13.5px] text-muted">
            Audience acquisition, content engagement, and category readership across Klientyora.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-border bg-white p-1">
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
                  "rounded-lg px-3 py-1.5 text-[12px] font-semibold cursor-pointer",
                  dateRange === opt.value
                    ? "bg-navy text-white"
                    : "text-muted hover:text-ink"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Explicit Demo Data Banner */}
      <div className="flex items-center gap-2.5 rounded-xl border border-cobalt/25 bg-cobalt-soft/45 px-4 py-2.5 text-[12.5px] text-ink">
        <Info className="h-4 w-4 shrink-0 text-cobalt" aria-hidden="true" />
        <span>
          <strong>Demonstration Analytics Mode:</strong> All traffic curves, session totals, device ratios, and regional splits use realistic sample datasets rather than live tracking telemetry.
        </span>
      </div>

      {/* Overview KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Page Views"
          value={formatNumber(dataset.pageViews)}
          delta={dataset.pageViewsDelta}
          deltaTone="positive"
          context={`${dateRange} window`}
          icon={Eye}
          accentColor="#315BFF"
          variant="accent-bar"
          sparkline={dataset.series.map((s) => s.pageViews)}
        />
        <StatCard
          label="Unique Visitors"
          value={formatNumber(dataset.uniqueVisitors)}
          delta={dataset.visitorsDelta}
          deltaTone="positive"
          context={`${dataset.returningShare} returning`}
          icon={Users}
          accentColor="#12A594"
          variant="clean-spark"
        />
        <StatCard
          label="Sessions"
          value={formatNumber(dataset.sessions)}
          delta={dataset.sessionsDelta}
          deltaTone="positive"
          context={`Bounce ${dataset.bounceRate}`}
          icon={MousePointerClick}
          accentColor="#8157E8"
          variant="accent-bar"
        />
        <StatCard
          label="Avg. Engagement Time"
          value={dataset.avgEngagement}
          delta={dataset.engagementDelta}
          deltaTone="positive"
          context="Active read time"
          icon={Clock}
          accentColor="#24B8D8"
          variant="tinted"
        />
      </div>

      {/* Traffic & Publishing Trends */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <ChartCard
          title="Traffic Trends"
          subtitle="Page views vs unique visitors over selected timeframe"
          badge="Sample Series"
          className="xl:col-span-8"
        >
          <AudienceAreaChart data={dataset.series} height={260} />
        </ChartCard>

        <ChartCard
          title="Publishing Cadence"
          subtitle="Stories published alongside weekly newsroom goal"
          className="xl:col-span-4"
        >
          <PublishingBarChart
            data={dataset.series}
            targetPerBucket={dateRange === "7d" ? 2 : dateRange === "30d" ? 5 : 7}
          />
        </ChartCard>
      </div>

      {/* Audience: Sources, Devices, Geography */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Traffic Sources */}
        <section className="rounded-2xl border border-border bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[15.5px] font-bold text-ink">Traffic Sources</h2>
            <Activity className="h-4 w-4 text-cobalt" />
          </div>
          <div className="space-y-3">
            {TRAFFIC_SOURCES.map((src) => (
              <div key={src.source} className="space-y-1">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-semibold text-ink">{src.source}</span>
                  <span className="tabular-nums text-muted">
                    <strong className="text-ink">{src.share}%</strong> · {src.delta}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${src.share}%`,
                      backgroundColor: src.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Device Breakdown */}
        <section className="rounded-2xl border border-border bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[15.5px] font-bold text-ink">Device Breakdown</h2>
            <Monitor className="h-4 w-4 text-teal" />
          </div>
          {/* Stacked horizontal bar */}
          <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
            {DEVICE_BREAKDOWN.map((dev) => (
              <div
                key={dev.device}
                style={{ width: `${dev.share}%`, backgroundColor: dev.color }}
                title={`${dev.device}: ${dev.share}%`}
              />
            ))}
          </div>
          <div className="space-y-2.5 pt-1">
            {DEVICE_BREAKDOWN.map((dev) => (
              <div
                key={dev.device}
                className="flex items-center justify-between rounded-xl border border-border bg-canvas/50 px-3.5 py-2.5 text-[12.5px]"
              >
                <span className="flex items-center gap-2 font-semibold text-ink">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: dev.color }}
                  />
                  {dev.device}
                </span>
                <span className="tabular-nums text-muted">
                  {formatNumber(dev.sessions)} sessions (
                  <strong className="text-ink">{dev.share}%</strong>)
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Geographic Distribution */}
        <section className="rounded-2xl border border-border bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[15.5px] font-bold text-ink">
              Geographic Distribution
            </h2>
            <Globe className="h-4 w-4 text-violet" />
          </div>
          <div className="divide-y divide-border/70">
            {GEO_DISTRIBUTION.map((geo) => (
              <div
                key={geo.code}
                className="flex items-center justify-between py-2 text-[12.5px]"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-muted border border-border">
                    {geo.code}
                  </span>
                  <span className="font-semibold text-ink">{geo.country}</span>
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-muted">{formatNumber(geo.readers)}</span>
                  <span className="w-8 text-right font-bold text-ink">
                    {geo.share}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Content Performance: Top Articles + Popular Categories */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <section className="xl:col-span-8 rounded-2xl border border-border bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <h2 className="text-[15.5px] font-bold text-ink">
                Most Viewed Articles
              </h2>
              <p className="text-[12px] text-muted">
                Top performing stories ranked by sample page views
              </p>
            </div>
            <select
              aria-label="Filter top articles by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-8 rounded-lg border border-border bg-white px-2.5 text-[12px] font-semibold text-ink"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto admin-scrollbar">
            <table className="w-full min-w-[600px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-canvas/75 text-[11px] font-bold uppercase tracking-wider text-muted">
                  <th className="px-5 py-3">Article</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Author</th>
                  <th className="px-5 py-3 text-right">Views</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {topArticles.map((art) => {
                  const cat = categories.find((c) => c.slug === art.categorySlug);
                  const au = authors.find((a) => a.id === art.authorId);
                  return (
                    <tr key={art.id} className="hover:bg-cobalt-soft/20">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3 max-w-[340px]">
                          <ArticleThumbnail
                            src={art.featuredImage}
                            alt={art.featuredImageAlt}
                            size="sm"
                          />
                          <Link
                            href={`/admin/articles/${art.id}/edit`}
                            className="truncate text-[13px] font-semibold text-ink hover:text-cobalt"
                          >
                            {art.title}
                          </Link>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white"
                          style={{ backgroundColor: cat?.accentHex }}
                        >
                          {cat?.shortName}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[12.5px] text-muted">
                        {au?.name}
                      </td>
                      <td className="px-5 py-3 text-right font-bold text-ink tabular-nums">
                        {formatNumber(art.views)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="xl:col-span-4 rounded-2xl border border-border bg-white p-5 space-y-4">
          <div>
            <h2 className="text-[15.5px] font-bold text-ink">
              Most Popular Categories
            </h2>
            <p className="text-[12px] text-muted">
              Cumulative views by publication section
            </p>
          </div>
          <div className="space-y-3.5">
            {categoryPerformance.map(({ cat, count, views, widthPct }) => (
              <div key={cat.slug} className="space-y-1.5">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-semibold text-ink">{cat.name}</span>
                  <span className="tabular-nums text-muted">
                    <strong className="text-ink">{formatCompactNumber(views)}</strong>{" "}
                    ({count} posts)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(8, widthPct)}%`,
                      backgroundColor: cat.accentHex,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
