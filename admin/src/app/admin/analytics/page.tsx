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
import { PageHeader } from "@/components/admin/PageHeader";
import { StatCard } from "@/components/admin/StatCard";
import { ChartCard } from "@/components/admin/ChartCard";
import { AudienceAreaChart } from "@/components/admin/AudienceAreaChart";
import { PublishingBarChart } from "@/components/admin/PublishingBarChart";
import { WorldReachMap } from "@/components/admin/WorldReachMap";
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
      <PageHeader
        eyebrow="Audience Intelligence"
        eyebrowColor="#D49E35"
        title="Editorial Analytics"
        description="Audience acquisition, content engagement, and category readership across Klientyora."
        statsStrip={[
          { label: "Page Views", value: formatNumber(dataset.pageViews), dotColor: "#D49E35" },
          { label: "Visitors", value: formatNumber(dataset.uniqueVisitors), dotColor: "#3D5251" },
          { label: "Avg Time", value: dataset.avgEngagement, dotColor: "#2F7D75" },
        ]}
        actions={
          <div className="inline-flex rounded-full bg-[#E3ECEB] p-1">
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
                  "rounded-full px-3.5 py-1.5 text-[11.5px] font-bold uppercase tracking-wider cursor-pointer transition-colors",
                  dateRange === opt.value
                    ? "bg-[#3D5251] text-white shadow-xs"
                    : "text-[#566A68] hover:text-[#243332]"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        }
      />

      {/* Explicit Demo Data Banner */}
      <div className="flex items-center gap-2.5 rounded-[16px] bg-white px-4 py-3 text-[12.5px] text-[#243332] shadow-[0_6px_18px_-8px_rgba(36,51,50,0.12)]">
        <Info className="h-4 w-4 shrink-0 text-[#D49E35]" aria-hidden="true" />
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
          tone="cobalt"
          sparkline={dataset.series.map((s) => s.pageViews)}
        />
        <StatCard
          label="Unique Visitors"
          value={formatNumber(dataset.uniqueVisitors)}
          delta={dataset.visitorsDelta}
          deltaTone="positive"
          context={`${dataset.returningShare} returning`}
          icon={Users}
          tone="teal"
          progressPct={66}
        />
        <StatCard
          label="Sessions"
          value={formatNumber(dataset.sessions)}
          delta={dataset.sessionsDelta}
          deltaTone="positive"
          context={`Bounce ${dataset.bounceRate}`}
          icon={MousePointerClick}
          tone="violet"
          progressPct={74}
        />
        <StatCard
          label="Avg. Engagement Time"
          value={dataset.avgEngagement}
          delta={dataset.engagementDelta}
          deltaTone="positive"
          context="Active read time"
          icon={Clock}
          tone="navy"
          sparkline={dataset.series.map((s) => s.uniqueVisitors)}
        />
      </div>

      {/* Traffic & Publishing Trends */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <ChartCard
          title="Traffic Trends"
          subtitle="Page views vs unique visitors over selected timeframe"
          badge="Sample Series"
          accentColor="#315BFF"
          className="xl:col-span-8"
        >
          <AudienceAreaChart data={dataset.series} height={260} />
        </ChartCard>

        <ChartCard
          title="Publishing Cadence"
          subtitle="Stories published alongside weekly newsroom goal"
          accentColor="#8157E8"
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
        <section className="rounded-[20px] bg-white p-5 sm:p-6 space-y-4 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
          <div className="flex items-center justify-between">
            <h2 className="text-[15.5px] font-bold text-[#243332]">Traffic Sources</h2>
            <Activity className="h-4 w-4 text-[#D49E35]" />
          </div>
          <div className="space-y-3">
            {TRAFFIC_SOURCES.map((src, i) => (
              <div key={src.source} className="space-y-1.5">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-semibold text-[#243332]">{src.source}</span>
                  <span className="tabular-nums text-[#6C7E7C]">
                    <strong className="text-[#243332]">{src.share}%</strong> · {src.delta}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E3ECEB]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${src.share}%`,
                      backgroundColor: i === 0 ? "#D49E35" : i === 1 ? "#3D5251" : "#6C8987",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Device Breakdown */}
        <section className="rounded-[20px] bg-white p-5 sm:p-6 space-y-4 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
          <div className="flex items-center justify-between">
            <h2 className="text-[15.5px] font-bold text-[#243332]">Device Breakdown</h2>
            <Monitor className="h-4 w-4 text-[#3D5251]" />
          </div>
          {/* Stacked horizontal bar */}
          <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-[#E3ECEB]">
            {DEVICE_BREAKDOWN.map((dev, i) => (
              <div
                key={dev.device}
                style={{
                  width: `${dev.share}%`,
                  backgroundColor: i === 0 ? "#3D5251" : i === 1 ? "#D49E35" : "#8AA5A3",
                }}
                title={`${dev.device}: ${dev.share}%`}
              />
            ))}
          </div>
          <div className="space-y-2.5 pt-1">
            {DEVICE_BREAKDOWN.map((dev, i) => (
              <div
                key={dev.device}
                className="flex items-center justify-between rounded-[14px] bg-[#F5F8F8] px-3.5 py-2.5 text-[12.5px]"
              >
                <span className="flex items-center gap-2 font-semibold text-[#243332]">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor: i === 0 ? "#3D5251" : i === 1 ? "#D49E35" : "#8AA5A3",
                    }}
                  />
                  {dev.device}
                </span>
                <span className="tabular-nums text-[#6C7E7C]">
                  {formatNumber(dev.sessions)} sessions (
                  <strong className="text-[#243332]">{dev.share}%</strong>)
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Geographic Distribution (Pine Map Panel) */}
        <section className="rounded-[20px] bg-[#3D5251] p-5 sm:p-6 space-y-4 text-white shadow-[0_14px_34px_-12px_rgba(36,51,50,0.42)]">
          <div className="flex items-center justify-between">
            <h2 className="text-[15.5px] font-bold text-white">
              Global Reach &amp; Regions
            </h2>
            <Globe className="h-4 w-4 text-[#D49E35]" />
          </div>
          <div className="rounded-[14px] bg-[#314342]/70 p-2">
            <WorldReachMap showLabels />
          </div>
          <div className="divide-y divide-dashed divide-white/15">
            {GEO_DISTRIBUTION.map((geo) => (
              <div
                key={geo.code}
                className="flex items-center justify-between py-2 text-[12px]"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#314342] px-2 py-0.5 font-mono text-[10px] font-bold text-[#F4D078]">
                    {geo.code}
                  </span>
                  <span className="font-semibold text-white">{geo.country}</span>
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-[#BFD0CE]">{formatNumber(geo.readers)}</span>
                  <span className="w-8 text-right font-bold text-[#D49E35]">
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
        <section className="xl:col-span-8 rounded-[20px] bg-white overflow-hidden shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-[#CEDCDA] px-5 py-4">
            <div>
              <h2 className="text-[15.5px] font-bold text-[#243332]">
                Most Viewed Articles
              </h2>
              <p className="text-[12px] text-[#6C7E7C]">
                Top performing stories ranked by sample page views
              </p>
            </div>
            <select
              aria-label="Filter top articles by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 rounded-full bg-[#E3ECEB] px-3.5 text-[12px] font-semibold text-[#243332] focus:outline-none"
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
                <tr className="border-b border-dashed border-[#CEDCDA] bg-[#F7FAFA] text-[10.5px] font-bold uppercase tracking-wider text-[#6C7E7C]">
                  <th className="px-5 py-3.5">Article</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Author</th>
                  <th className="px-5 py-3.5 text-right">Views</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dashed divide-[#CEDCDA]">
                {topArticles.map((art) => {
                  const cat = categories.find((c) => c.slug === art.categorySlug);
                  const au = authors.find((a) => a.id === art.authorId);
                  return (
                    <tr key={art.id} className="hover:bg-[#F5F9F8]">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3 max-w-[340px]">
                          <ArticleThumbnail
                            src={art.featuredImage}
                            alt={art.featuredImageAlt}
                            size="sm"
                          />
                          <Link
                            href={`/admin/articles/${art.id}/edit`}
                            className="truncate text-[13px] font-bold text-[#243332] hover:text-[#BA8726]"
                          >
                            {art.title}
                          </Link>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white"
                          style={{ backgroundColor: cat?.accentHex }}
                        >
                          {cat?.shortName}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-[12.5px] text-[#6C7E7C]">
                        {au?.name}
                      </td>
                      <td className="px-5 py-3.5 text-right font-bold text-[#243332] tabular-nums">
                        {formatNumber(art.views)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="xl:col-span-4 rounded-[20px] bg-white p-5 sm:p-6 space-y-4 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
          <div>
            <h2 className="text-[15.5px] font-bold text-[#243332]">
              Most Popular Categories
            </h2>
            <p className="text-[12px] text-[#6C7E7C]">
              Cumulative views by publication section
            </p>
          </div>
          <div className="space-y-3.5">
            {categoryPerformance.map(({ cat, count, views, widthPct }) => (
              <div key={cat.slug} className="space-y-1.5">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-semibold text-[#243332]">{cat.name}</span>
                  <span className="tabular-nums text-[#6C7E7C]">
                    <strong className="text-[#243332]">{formatCompactNumber(views)}</strong>{" "}
                    ({count} posts)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E3ECEB]">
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
