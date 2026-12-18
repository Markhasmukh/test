import type { DateRangeOption, TrafficPoint } from "@/types/admin";

export interface AudienceSummary {
  pageViews: number;
  uniqueVisitors: number;
  sessions: number;
  avgEngagement: string;
  bounceRate: string;
  returningShare: string;
  pageViewsDelta: string;
  visitorsDelta: string;
  sessionsDelta: string;
  engagementDelta: string;
  series: TrafficPoint[];
  publishingTargetPerWeek: number;
  targetPerBucket?: number;
}

export const TODAY_AUDIENCE: AudienceSummary = {
  pageViews: 2480,
  uniqueVisitors: 1720,
  sessions: 2040,
  avgEngagement: "3m 48s",
  bounceRate: "35.9%",
  returningShare: "43%",
  pageViewsDelta: "+11.4% vs yday",
  visitorsDelta: "+11.7%",
  sessionsDelta: "+12.7%",
  engagementDelta: "+9s",
  publishingTargetPerWeek: 7,
  targetPerBucket: 1,
  series: [
    { label: "00:00", pageViews: 140, uniqueVisitors: 98, sessions: 115, publishedCount: 0 },
    { label: "03:00", pageViews: 110, uniqueVisitors: 78, sessions: 92, publishedCount: 0 },
    { label: "06:00", pageViews: 230, uniqueVisitors: 165, sessions: 190, publishedCount: 1 },
    { label: "09:00", pageViews: 460, uniqueVisitors: 320, sessions: 380, publishedCount: 1 },
    { label: "12:00", pageViews: 520, uniqueVisitors: 360, sessions: 425, publishedCount: 0 },
    { label: "15:00", pageViews: 490, uniqueVisitors: 340, sessions: 405, publishedCount: 1 },
    { label: "18:00", pageViews: 330, uniqueVisitors: 225, sessions: 270, publishedCount: 0 },
    { label: "21:00", pageViews: 200, uniqueVisitors: 134, sessions: 163, publishedCount: 0 },
  ],
};

export const YESTERDAY_AUDIENCE: AudienceSummary = {
  pageViews: 2226,
  uniqueVisitors: 1540,
  sessions: 1810,
  avgEngagement: "3m 39s",
  bounceRate: "37.2%",
  returningShare: "40%",
  pageViewsDelta: "+6.2% vs prior",
  visitorsDelta: "+5.8%",
  sessionsDelta: "+6.9%",
  engagementDelta: "+4s",
  publishingTargetPerWeek: 7,
  targetPerBucket: 1,
  series: [
    { label: "00:00", pageViews: 125, uniqueVisitors: 88, sessions: 102, publishedCount: 0 },
    { label: "03:00", pageViews: 96, uniqueVisitors: 68, sessions: 80, publishedCount: 0 },
    { label: "06:00", pageViews: 210, uniqueVisitors: 148, sessions: 172, publishedCount: 0 },
    { label: "09:00", pageViews: 415, uniqueVisitors: 290, sessions: 340, publishedCount: 1 },
    { label: "12:00", pageViews: 470, uniqueVisitors: 325, sessions: 385, publishedCount: 0 },
    { label: "15:00", pageViews: 430, uniqueVisitors: 295, sessions: 348, publishedCount: 0 },
    { label: "18:00", pageViews: 300, uniqueVisitors: 208, sessions: 242, publishedCount: 0 },
    { label: "21:00", pageViews: 180, uniqueVisitors: 118, sessions: 141, publishedCount: 0 },
  ],
};

export function buildCustomRangeAudience(
  startIso: string,
  endIso: string
): AudienceSummary {
  const startMs = new Date(`${startIso}T12:00:00Z`).getTime();
  const endMs = new Date(`${endIso}T12:00:00Z`).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return TODAY_AUDIENCE;
  }

  const fromMs = Math.min(startMs, endMs);
  const toMs = Math.max(startMs, endMs);
  const totalDays = Math.max(1, Math.round((toMs - fromMs) / 86400000) + 1);

  if (totalDays === 1) {
    const labelDate = new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
    }).format(new Date(fromMs));
    const seed = new Date(fromMs).getUTCDate();
    const factor = 0.85 + (seed % 5) * 0.08;
    const series = TODAY_AUDIENCE.series.map((pt, idx) => ({
      label: `${labelDate} ${pt.label}`,
      pageViews: Math.round(pt.pageViews * factor),
      uniqueVisitors: Math.round(pt.uniqueVisitors * factor),
      sessions: Math.round(pt.sessions * factor),
      publishedCount: (seed + idx) % 4 === 0 ? 1 : 0,
    }));
    const pageViews = series.reduce((s, d) => s + d.pageViews, 0);
    const uniqueVisitors = series.reduce((s, d) => s + d.uniqueVisitors, 0);
    const sessions = series.reduce((s, d) => s + d.sessions, 0);
    return {
      pageViews,
      uniqueVisitors,
      sessions,
      avgEngagement: "3m 44s",
      bounceRate: "36.4%",
      returningShare: "41%",
      pageViewsDelta: "Single day",
      visitorsDelta: "+7.4%",
      sessionsDelta: "+8.1%",
      engagementDelta: "+6s",
      publishingTargetPerWeek: 7,
      targetPerBucket: 1,
      series,
    };
  }

  const pointCount = Math.min(totalDays, 12);
  const stepDays = totalDays / pointCount;
  const formatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  });

  const series: TrafficPoint[] = [];
  for (let i = 0; i < pointCount; i++) {
    const pointDate = new Date(fromMs + Math.round(i * stepDays) * 86400000);
    const daySeed = pointDate.getUTCDate() + pointDate.getUTCMonth() * 31;
    const dailyViews = Math.round(
      (1650 + ((daySeed * 137) % 620) + i * 45) * Math.max(1, stepDays)
    );
    const uniqueVisitors = Math.round(dailyViews * 0.68);
    const sessions = Math.round(dailyViews * 0.82);
    const publishedCount = Math.max(1, Math.round(((daySeed % 3) + 1) * Math.max(1, stepDays * 0.7)));
    series.push({
      label: formatter.format(pointDate),
      pageViews: dailyViews,
      uniqueVisitors,
      sessions,
      publishedCount,
    });
  }

  const pageViews = series.reduce((s, d) => s + d.pageViews, 0);
  const uniqueVisitors = series.reduce((s, d) => s + d.uniqueVisitors, 0);
  const sessions = series.reduce((s, d) => s + d.sessions, 0);

  return {
    pageViews,
    uniqueVisitors,
    sessions,
    avgEngagement: "3m 45s",
    bounceRate: "37.8%",
    returningShare: "39%",
    pageViewsDelta: `${totalDays}d custom`,
    visitorsDelta: "+12.8%",
    sessionsDelta: "+13.9%",
    engagementDelta: "+11s",
    publishingTargetPerWeek: 7,
    targetPerBucket: Math.max(2, Math.round(stepDays * 1.4)),
    series,
  };
}

export const AUDIENCE_DATASETS: Record<DateRangeOption, AudienceSummary> = {
  "7d": {
    pageViews: 13420,
    uniqueVisitors: 9180,
    sessions: 11240,
    avgEngagement: "3m 54s",
    bounceRate: "36.8%",
    returningShare: "41%",
    pageViewsDelta: "+14.2%",
    visitorsDelta: "+11.8%",
    sessionsDelta: "+12.5%",
    engagementDelta: "+18s",
    publishingTargetPerWeek: 7,
    targetPerBucket: 2,
    series: [
      { label: "Dec 12", pageViews: 1620, uniqueVisitors: 1140, sessions: 1380, publishedCount: 2 },
      { label: "Dec 13", pageViews: 1790, uniqueVisitors: 1210, sessions: 1490, publishedCount: 0 },
      { label: "Dec 14", pageViews: 1940, uniqueVisitors: 1350, sessions: 1620, publishedCount: 2 },
      { label: "Dec 15", pageViews: 1810, uniqueVisitors: 1240, sessions: 1510, publishedCount: 2 },
      { label: "Dec 16", pageViews: 2150, uniqueVisitors: 1480, sessions: 1820, publishedCount: 3 },
      { label: "Dec 17", pageViews: 2290, uniqueVisitors: 1560, sessions: 1910, publishedCount: 2 },
      { label: "Dec 18", pageViews: 2480, uniqueVisitors: 1720, sessions: 2040, publishedCount: 1 },
    ],
  },
  "30d": {
    pageViews: 48620,
    uniqueVisitors: 32410,
    sessions: 39280,
    avgEngagement: "3m 42s",
    bounceRate: "38.4%",
    returningShare: "39%",
    pageViewsDelta: "+18.4%",
    visitorsDelta: "+15.1%",
    sessionsDelta: "+16.3%",
    engagementDelta: "+12s",
    publishingTargetPerWeek: 7,
    targetPerBucket: 5,
    series: [
      { label: "Nov 19", pageViews: 2980, uniqueVisitors: 2040, sessions: 2450, publishedCount: 3 },
      { label: "Nov 23", pageViews: 3210, uniqueVisitors: 2180, sessions: 2630, publishedCount: 2 },
      { label: "Nov 27", pageViews: 3490, uniqueVisitors: 2350, sessions: 2820, publishedCount: 4 },
      { label: "Dec 01", pageViews: 3680, uniqueVisitors: 2460, sessions: 2980, publishedCount: 3 },
      { label: "Dec 04", pageViews: 3920, uniqueVisitors: 2610, sessions: 3170, publishedCount: 5 },
      { label: "Dec 07", pageViews: 4140, uniqueVisitors: 2790, sessions: 3340, publishedCount: 4 },
      { label: "Dec 10", pageViews: 4580, uniqueVisitors: 3060, sessions: 3690, publishedCount: 6 },
      { label: "Dec 12", pageViews: 4890, uniqueVisitors: 3250, sessions: 3950, publishedCount: 5 },
      { label: "Dec 14", pageViews: 5340, uniqueVisitors: 3520, sessions: 4320, publishedCount: 6 },
      { label: "Dec 16", pageViews: 5980, uniqueVisitors: 3940, sessions: 4820, publishedCount: 8 },
      { label: "Dec 18", pageViews: 6410, uniqueVisitors: 4210, sessions: 5110, publishedCount: 7 },
    ],
  },
  "90d": {
    pageViews: 138450,
    uniqueVisitors: 91280,
    sessions: 112640,
    avgEngagement: "3m 31s",
    bounceRate: "39.9%",
    returningShare: "36%",
    pageViewsDelta: "+24.6%",
    visitorsDelta: "+21.2%",
    sessionsDelta: "+22.0%",
    engagementDelta: "+9s",
    publishingTargetPerWeek: 7,
    targetPerBucket: 7,
    series: [
      { label: "Sep W3", pageViews: 8400, uniqueVisitors: 5600, sessions: 6900, publishedCount: 5 },
      { label: "Sep W4", pageViews: 9150, uniqueVisitors: 6050, sessions: 7450, publishedCount: 6 },
      { label: "Oct W1", pageViews: 9820, uniqueVisitors: 6480, sessions: 8010, publishedCount: 5 },
      { label: "Oct W2", pageViews: 10340, uniqueVisitors: 6810, sessions: 8420, publishedCount: 7 },
      { label: "Oct W3", pageViews: 10890, uniqueVisitors: 7190, sessions: 8890, publishedCount: 6 },
      { label: "Oct W4", pageViews: 11650, uniqueVisitors: 7680, sessions: 9480, publishedCount: 8 },
      { label: "Nov W1", pageViews: 12120, uniqueVisitors: 7990, sessions: 9860, publishedCount: 7 },
      { label: "Nov W2", pageViews: 12680, uniqueVisitors: 8340, sessions: 10310, publishedCount: 6 },
      { label: "Nov W3", pageViews: 13150, uniqueVisitors: 8670, sessions: 10720, publishedCount: 8 },
      { label: "Nov W4", pageViews: 13580, uniqueVisitors: 8940, sessions: 11050, publishedCount: 7 },
      { label: "Dec W1", pageViews: 14120, uniqueVisitors: 9310, sessions: 11490, publishedCount: 9 },
      { label: "Dec W2", pageViews: 12550, uniqueVisitors: 8220, sessions: 10060, publishedCount: 8 },
    ],
  },
};

export const TRAFFIC_SOURCES = [
  { source: "Organic Search", sessions: 16490, share: 42, color: "#315BFF", delta: "+16%" },
  { source: "Direct & Bookmarks", sessions: 9820, share: 25, color: "#12A594", delta: "+22%" },
  { source: "Newsletter Referrals", sessions: 5890, share: 15, color: "#8157E8", delta: "+29%" },
  { source: "Social (X & LinkedIn)", sessions: 4320, share: 11, color: "#24B8D8", delta: "+9%" },
  { source: "Developer Communities", sessions: 2760, share: 7, color: "#E8A23B", delta: "+14%" },
];

export const DEVICE_BREAKDOWN = [
  { device: "Desktop", share: 64, sessions: 25139, color: "#315BFF" },
  { device: "Mobile", share: 31, sessions: 12177, color: "#12A594" },
  { device: "Tablet", share: 5, sessions: 1964, color: "#8157E8" },
];

export const GEO_DISTRIBUTION = [
  { country: "United States", code: "US", readers: 12640, share: 39 },
  { country: "United Kingdom", code: "UK", readers: 4860, share: 15 },
  { country: "Germany", code: "DE", readers: 3565, share: 11 },
  { country: "Canada", code: "CA", readers: 2917, share: 9 },
  { country: "India", code: "IN", readers: 2593, share: 8 },
  { country: "Sweden & Nordics", code: "SE", readers: 1945, share: 6 },
  { country: "Rest of World", code: "GL", readers: 3890, share: 12 },
];

export const NEWSLETTER_GROWTH = [
  { month: "Jul", total: 2410, added: 310 },
  { month: "Aug", total: 2790, added: 380 },
  { month: "Sep", total: 3240, added: 450 },
  { month: "Oct", total: 3760, added: 520 },
  { month: "Nov", total: 4310, added: 550 },
  { month: "Dec", total: 4890, added: 580 },
];
