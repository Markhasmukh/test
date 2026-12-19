"use client";

import { useEffect, useMemo, useState } from "react";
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
import { adminApi, type AdminAnalyticsResponse } from "@/lib/admin-api";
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
  const [analytics, setAnalytics] = useState<AdminAnalyticsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    adminApi
      .getAnalytics({ range: dateRange })
      .then((res) => {
        if (active) {
          setAnalytics(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load analytics.");
        }
      });
    return () => {
      active = false;
    };
  }, [dateRange]);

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

  const totalViews = analytics?.counts.totalArticleViews ?? 0;
  const activeSubs = analytics?.counts.activeSubscribers ?? 0;
  const mediaCount = analytics?.counts.mediaCount ?? 0;
  const publishedCount = analytics?.counts.publishedCount ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Audience Intelligence"
        eyebrowColor="#D49E35"
        title="Editorial Analytics"
        description="Real PostgreSQL publishing metrics, stored article views, and subscriber counts."
        statsStrip={[
          { label: "Article Views", value: formatNumber(totalViews), dotColor: "#D49E35" },
          { label: "Published", value: formatNumber(publishedCount), dotColor: "#3D5251" },
          { label: "Subscribers", value: formatNumber(activeSubs), dotColor: "#2F7D75" },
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

      {/* Honest Telemetry Status Notice */}
      <div className="flex items-center gap-2.5 rounded-[16px] bg-white px-4 py-3 text-[12.5px] text-[#243332] shadow-[0_6px_18px_-8px_rgba(36,51,50,0.12)]">
        <Info className="h-4 w-4 shrink-0 text-[#D49E35]" aria-hidden="true" />
        <span>
          {error ? (
            <strong>Analytics error: {error}</strong>
          ) : (
            <>
              <strong>Live Database Metrics:</strong> Article counts, publishing cadence, stored article views, and subscriber totals come from PostgreSQL. Unique visitor, session, device, traffic-source, and regional telemetry require connecting an external web analytics provider (e.g. GA4 or PostHog).
            </>
          )}
        </span>
      </div>

      {/* Overview KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Article Views"
          value={formatNumber(totalViews)}
          delta={`${dateRange} window`}
          deltaTone="neutral"
          context="Stored in PostgreSQL"
          icon={Eye}
          tone="cobalt"
          sparkline={series.length ? series.map((s) => s.pageViews) : [0, 0]}
        />
        <StatCard
          label="Published Articles"
          value={formatNumber(publishedCount)}
          delta={`${analytics?.counts.draftCount ?? 0} drafts`}
          deltaTone="neutral"
          context="Live editorial catalog"
          icon={Users}
          tone="teal"
          progressPct={
            analytics?.counts.totalArticles
              ? Math.round((publishedCount / analytics.counts.totalArticles) * 100)
              : 0
          }
        />
        <StatCard
          label="Active Subscribers"
          value={formatNumber(activeSubs)}
          delta={`${analytics?.counts.unsubscribedCount ?? 0} unsub`}
          deltaTone="neutral"
          context="Newsletter database"
          icon={MousePointerClick}
          tone="violet"
          progressPct={
            analytics?.counts.totalSubscribers
              ? Math.round((activeSubs / analytics.counts.totalSubscribers) * 100)
              : 0
          }
        />
        <StatCard
          label="Media Assets"
          value={formatNumber(mediaCount)}
          delta={`${analytics?.counts.liveBlogsCount ?? 0} live desks`}
          deltaTone="neutral"
          context="Ready S3 records"
          icon={Clock}
          tone="navy"
          sparkline={series.length ? series.map((s) => s.publishedCount) : [0, 0]}
        />
      </div>

      {/* Traffic & Publishing Trends */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <ChartCard
          title="Article Views Trend"
          subtitle="Stored article views grouped by publication/creation day"
          badge="Live DB"
          accentColor="#315BFF"
          className="xl:col-span-8"
        >
          <AudienceAreaChart data={series} height={260} />
        </ChartCard>

        <ChartCard
          title="Publishing Cadence"
          subtitle="Published articles per day over selected window"
          accentColor="#8157E8"
          className="xl:col-span-4"
        >
          <PublishingBarChart data={series} targetPerBucket={1} />
        </ChartCard>
      </div>

      {/* External Telemetry Notice Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="rounded-[20px] bg-white p-5 sm:p-6 space-y-4 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
          <div className="flex items-center justify-between">
            <h2 className="text-[15.5px] font-bold text-[#243332]">Traffic Sources</h2>
            <Activity className="h-4 w-4 text-[#D49E35]" />
          </div>
          <p className="rounded-[14px] border border-dashed border-[#CEDCDA] bg-[#F5F8F8] p-4 text-[12.5px] text-[#6C7E7C]">
            Not connected. Connect GA4 or PostHog to populate referral and organic search traffic splits.
          </p>
        </section>

        <section className="rounded-[20px] bg-white p-5 sm:p-6 space-y-4 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
          <div className="flex items-center justify-between">
            <h2 className="text-[15.5px] font-bold text-[#243332]">Device Breakdown</h2>
            <Monitor className="h-4 w-4 text-[#3D5251]" />
          </div>
          <p className="rounded-[14px] border border-dashed border-[#CEDCDA] bg-[#F5F8F8] p-4 text-[12.5px] text-[#6C7E7C]">
            Not connected. Connect GA4 or PostHog to record desktop, mobile, and tablet session ratios.
          </p>
        </section>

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
          <p className="text-[12px] text-[#BFD0CE]">
            Geo-distribution data is unavailable until a web analytics provider is connected.
          </p>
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
                Published stories ranked by stored article views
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
                {topArticles.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-[13px] text-[#6C7E7C]">
                      No published articles yet.
                    </td>
                  </tr>
                ) : (
                  topArticles.map((art) => {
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
                  })
                )}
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
              Article counts and views by publication section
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
                      width: `${Math.max(count > 0 ? 8 : 2, widthPct)}%`,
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
