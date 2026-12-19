import type {
  AdminArticle,
  AdminAuthor,
  AdminCategory,
  AdminLiveBlog,
  AdminLiveUpdate,
  AdminTag,
  CategorySlug,
  EditorialActivity,
  HomepageConfig,
  NewsletterSubscriber,
  SeoConfig,
  SiteSettings,
  TeamMember,
  TeamRole,
} from "@/types/admin";

export interface AdminBootstrapResponse {
  articles: AdminArticle[];
  authors: AdminAuthor[];
  categories: AdminCategory[];
  tags: Array<AdminTag & { articleCount?: number }>;
  liveBlogs: AdminLiveBlog[];
  subscribers: NewsletterSubscriber[];
  teamMembers: TeamMember[];
  activities: EditorialActivity[];
  homepageConfig: HomepageConfig;
  seoConfig: SeoConfig;
  siteSettings: SiteSettings;
}

export interface AdminAnalyticsResponse {
  range: string;
  startDate: string;
  endDate: string;
  trackingAvailable: boolean;
  counts: {
    totalArticles: number;
    publishedCount: number;
    draftCount: number;
    scheduledCount: number;
    inReviewCount: number;
    archivedCount: number;
    totalArticleViews: number;
    authorsCount: number;
    categoriesCount: number;
    tagsCount: number;
    liveBlogsCount: number;
    mediaCount: number;
    totalSubscribers: number;
    activeSubscribers: number;
    unsubscribedCount: number;
  };
  series: Array<{
    date: string;
    label: string;
    pageViews: number;
    uniqueVisitors: number;
    sessions: number;
    publishedCount: number;
  }>;
  categoryBreakdown: Array<{
    slug: string;
    name: string;
    articleCount: number;
    publishedCount: number;
    views: number;
  }>;
  topArticles: Array<{
    id: string;
    slug: string;
    title: string;
    categorySlug: string;
    publishedAt: string;
    views: number;
    readingMinutes: number;
  }>;
  newsletterGrowth: Array<{
    month: string;
    newSubscribers: number;
    total: number;
  }>;
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(`/api/admin/${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
  const text = await response.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      throw new Error(`Unexpected response from server (${response.status}).`);
    }
  }
  if (!response.ok) {
    if (
      response.status === 401 &&
      typeof window !== "undefined" &&
      !window.location.pathname.startsWith("/login")
    ) {
      const next = encodeURIComponent(window.location.pathname);
      window.location.assign(`/login?next=${next}`);
    }
    const err = data.error as { message?: string } | undefined;
    throw new Error(err?.message || `Request failed (${response.status}).`);
  }
  return data as T;
}

export const adminApi = {
  bootstrap: () => apiRequest<AdminBootstrapResponse>("bootstrap"),
  listActivities: (limit = 30) =>
    apiRequest<{ items: EditorialActivity[] }>(`activities?limit=${encodeURIComponent(String(limit))}`),
  getAnalytics: (params: { range?: string; start?: string; end?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.range) qs.set("range", params.range);
    if (params.start) qs.set("start", params.start);
    if (params.end) qs.set("end", params.end);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<AdminAnalyticsResponse>(`analytics${suffix}`);
  },

  // Articles
  createArticle: (payload: Omit<AdminArticle, "id" | "updatedAt" | "views">) =>
    apiRequest<{ article: AdminArticle }>("articles", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateArticle: (id: string, patch: Partial<AdminArticle>) =>
    apiRequest<{ article: AdminArticle }>(`articles/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  duplicateArticle: (id: string) =>
    apiRequest<{ article: AdminArticle }>(`articles/${encodeURIComponent(id)}/duplicate`, {
      method: "POST",
    }),
  deleteArticle: (id: string) =>
    apiRequest<{ ok: true }>(`articles/${encodeURIComponent(id)}`, { method: "DELETE" }),

  // Authors
  createAuthor: (payload: Omit<AdminAuthor, "id" | "joinedAt">) =>
    apiRequest<{ author: AdminAuthor }>("authors", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateAuthor: (id: string, patch: Partial<AdminAuthor>) =>
    apiRequest<{ author: AdminAuthor }>(`authors/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  deleteAuthor: (id: string) =>
    apiRequest<{ ok: true }>(`authors/${encodeURIComponent(id)}`, { method: "DELETE" }),

  // Categories
  updateCategory: (slug: CategorySlug, patch: Partial<AdminCategory>) =>
    apiRequest<{ category: AdminCategory }>(`categories/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  // Tags
  createTag: (payload: { name: string; slug?: string; description: string }) =>
    apiRequest<{ tag: AdminTag & { articleCount?: number } }>("tags", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateTag: (id: string, patch: Partial<AdminTag>) =>
    apiRequest<{ tag: AdminTag & { articleCount?: number } }>(`tags/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  deleteTag: (id: string) =>
    apiRequest<{ ok: true }>(`tags/${encodeURIComponent(id)}`, { method: "DELETE" }),

  // Homepage / SEO / Site settings
  saveHomepageConfig: (config: HomepageConfig) =>
    apiRequest<{ config: HomepageConfig }>("homepage", {
      method: "PUT",
      body: JSON.stringify(config),
    }),
  saveSeoConfig: (config: SeoConfig) =>
    apiRequest<{ config: SeoConfig }>("seo", {
      method: "PUT",
      body: JSON.stringify(config),
    }),
  saveSiteSettings: (settings: SiteSettings) =>
    apiRequest<{ settings: SiteSettings }>("settings", {
      method: "PUT",
      body: JSON.stringify(settings),
    }),

  // Live blogs
  createLiveBlog: (payload: Omit<AdminLiveBlog, "id" | "updates">) =>
    apiRequest<{ liveBlog: AdminLiveBlog }>("live-blogs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateLiveBlog: (id: string, patch: Partial<AdminLiveBlog>) =>
    apiRequest<{ liveBlog: AdminLiveBlog }>(`live-blogs/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  deleteLiveBlog: (id: string) =>
    apiRequest<{ ok: true }>(`live-blogs/${encodeURIComponent(id)}`, { method: "DELETE" }),
  addLiveUpdate: (blogId: string, payload: Omit<AdminLiveUpdate, "id">) =>
    apiRequest<{ update: AdminLiveUpdate }>(
      `live-blogs/${encodeURIComponent(blogId)}/updates`,
      { method: "POST", body: JSON.stringify(payload) }
    ),
  editLiveUpdate: (blogId: string, updateId: string, patch: Partial<AdminLiveUpdate>) =>
    apiRequest<{ update: AdminLiveUpdate }>(
      `live-blogs/${encodeURIComponent(blogId)}/updates/${encodeURIComponent(updateId)}`,
      { method: "PATCH", body: JSON.stringify(patch) }
    ),
  deleteLiveUpdate: (blogId: string, updateId: string) =>
    apiRequest<{ ok: true }>(
      `live-blogs/${encodeURIComponent(blogId)}/updates/${encodeURIComponent(updateId)}`,
      { method: "DELETE" }
    ),
  reorderLiveUpdate: (blogId: string, updateId: string, direction: "up" | "down") =>
    apiRequest<{ updates: AdminLiveUpdate[] }>(
      `live-blogs/${encodeURIComponent(blogId)}/updates/reorder`,
      { method: "POST", body: JSON.stringify({ updateId, direction }) }
    ),

  // Newsletter subscribers
  createSubscriber: (payload: {
    email: string;
    name: string;
    source: NewsletterSubscriber["source"];
  }) =>
    apiRequest<{ subscriber: NewsletterSubscriber }>("newsletter/subscribers", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateSubscriber: (
    id: string,
    patch: Partial<Pick<NewsletterSubscriber, "name" | "source" | "status">>
  ) =>
    apiRequest<{ subscriber: NewsletterSubscriber }>(
      `newsletter/subscribers/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify(patch) }
    ),
  deleteSubscriber: (id: string) =>
    apiRequest<{ ok: true }>(`newsletter/subscribers/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  // Team
  inviteTeamMember: (payload: {
    name: string;
    email: string;
    role: TeamRole;
    department: string;
  }) =>
    apiRequest<{ member: TeamMember }>("team", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateTeamMember: (id: string, patch: Partial<Pick<TeamMember, "name" | "role" | "department" | "status">>) =>
    apiRequest<{ member: TeamMember }>(`team/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  removeTeamMember: (id: string) =>
    apiRequest<{ ok: true }>(`team/${encodeURIComponent(id)}`, { method: "DELETE" }),
};
