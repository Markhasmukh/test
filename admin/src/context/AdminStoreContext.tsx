"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { adminApi } from "@/lib/admin-api";
import {
  deleteMediaAsset,
  listMediaAssets,
  updateMediaAsset,
  type DeleteMediaResponse,
} from "@/lib/media-client";
import { normalizeArticleRecord } from "@/schemas/articleOptimization";
import type {
  AdminArticle,
  AdminAuthor,
  AdminCategory,
  AdminLiveBlog,
  AdminLiveUpdate,
  AdminMediaItem,
  AdminTag,
  ArticleStatus,
  CategorySlug,
  EditorialActivity,
  HomepageConfig,
  NewsletterSubscriber,
  SeoConfig,
  SiteSettings,
  TeamMember,
  TeamRole,
} from "@/types/admin";

interface AdminPersistedState {
  articles: AdminArticle[];
  authors: AdminAuthor[];
  categories: AdminCategory[];
  tags: AdminTag[];
  media: AdminMediaItem[];
  homepageConfig: HomepageConfig;
  liveBlogs: AdminLiveBlog[];
  subscribers: NewsletterSubscriber[];
  seoConfig: SeoConfig;
  siteSettings: SiteSettings;
  teamMembers: TeamMember[];
  activities: EditorialActivity[];
}

const EMPTY_HOMEPAGE_CONFIG: HomepageConfig = {
  heroItems: [],
  trendingItems: [],
  latestSection: { title: "Latest Articles", count: 16, showCategoryTabs: true },
  exploreInDepth: { visible: true, heading: "", description: "", categoryOrder: [] },
  categorySections: [],
  newsletterBanner: { enabled: true, headline: "", description: "", ctaLabel: "Subscribe Free" },
};

const EMPTY_SEO_CONFIG: SeoConfig = {
  siteTitle: "Klientyora",
  titleTemplate: "%s | Klientyora",
  metaDescription: "",
  canonicalBaseUrl: "https://klientyora.com",
  trailingSlash: false,
  defaultOgImage: "",
  defaultOgTitle: "",
  defaultOgDescription: "",
  twitterHandle: "",
  robotsAllowIndex: true,
  robotsAllowFollow: true,
  sitemapUrl: "",
  rssUrl: "",
  robotsTxtPreview: "",
  articleSeoTemplate: "",
  categorySeoTemplate: "",
  authorSeoTemplate: "",
  enableArticleJsonLd: true,
  enableFaqJsonLd: true,
};

const EMPTY_SITE_SETTINGS: SiteSettings = {
  general: {
    siteName: "Klientyora",
    tagline: "",
    description: "",
    timezone: "UTC",
    dateFormat: "MMM d, yyyy",
    contactEmail: "",
  },
  branding: {
    primaryColor: "#315BFF",
    logoLight: "",
    logoDark: "",
    favicon: "",
    socialX: "",
    socialLinkedIn: "",
    socialGitHub: "",
    socialYouTube: "",
  },
  navigation: { headerLinks: [], footerLinks: [] },
  account: { name: "Admin", email: "", role: "Admin", avatar: "", location: "" },
  security: {
    twoFactorEnabled: false,
    sessionTimeoutMinutes: 120,
    sessions: [],
    loginActivity: [],
  },
};

function getEmptyState(): AdminPersistedState {
  return {
    articles: [],
    authors: [],
    categories: [],
    tags: [],
    media: [],
    homepageConfig: EMPTY_HOMEPAGE_CONFIG,
    liveBlogs: [],
    subscribers: [],
    seoConfig: EMPTY_SEO_CONFIG,
    siteSettings: EMPTY_SITE_SETTINGS,
    teamMembers: [],
    activities: [],
  };
}

interface AdminStoreContextValue extends AdminPersistedState {
  hydrated: boolean;
  storeLoading: boolean;
  storeError: string | null;
  mediaLoading: boolean;
  mediaError: string | null;
  cdnConfigured: boolean;
  refreshAll: () => Promise<void>;
  refreshMedia: () => Promise<void>;
  refreshActivities: () => Promise<void>;
  // Articles
  getArticleById: (id: string) => AdminArticle | undefined;
  createArticle: (article: Omit<AdminArticle, "id" | "updatedAt" | "views">) => Promise<AdminArticle>;
  updateArticle: (id: string, patch: Partial<AdminArticle>) => Promise<AdminArticle>;
  updateArticleStatus: (id: string, status: ArticleStatus, publishedAt?: string) => Promise<AdminArticle>;
  duplicateArticle: (id: string) => Promise<AdminArticle>;
  deleteArticle: (id: string) => Promise<void>;
  // Authors
  getAuthorById: (id: string) => AdminAuthor | undefined;
  createAuthor: (author: Omit<AdminAuthor, "id" | "joinedAt">) => Promise<AdminAuthor>;
  updateAuthor: (id: string, patch: Partial<AdminAuthor>) => Promise<AdminAuthor>;
  deleteAuthor: (id: string) => Promise<void>;
  // Categories
  getCategoryBySlug: (slug: CategorySlug) => AdminCategory | undefined;
  updateCategory: (slug: CategorySlug, patch: Partial<AdminCategory>) => Promise<AdminCategory>;
  // Tags
  createTag: (input: { name: string; slug?: string; description: string }) => Promise<AdminTag>;
  updateTag: (id: string, patch: Partial<AdminTag>) => Promise<AdminTag>;
  deleteTag: (id: string) => Promise<void>;
  // Media (backed by PostgreSQL + S3 via /api/media)
  registerUploadedMedia: (item: AdminMediaItem) => void;
  updateMediaItem: (id: string, patch: Partial<AdminMediaItem>) => Promise<void>;
  deleteMediaItem: (id: string) => Promise<DeleteMediaResponse>;
  // Homepage
  updateHomepageConfig: (next: HomepageConfig) => Promise<HomepageConfig>;
  // Live blogs
  createLiveBlog: (input: Omit<AdminLiveBlog, "id" | "updates">) => Promise<AdminLiveBlog>;
  updateLiveBlog: (id: string, patch: Partial<AdminLiveBlog>) => Promise<AdminLiveBlog>;
  deleteLiveBlog: (id: string) => Promise<void>;
  addLiveUpdate: (blogId: string, update: Omit<AdminLiveUpdate, "id">) => Promise<AdminLiveUpdate>;
  editLiveUpdate: (blogId: string, updateId: string, patch: Partial<AdminLiveUpdate>) => Promise<AdminLiveUpdate>;
  deleteLiveUpdate: (blogId: string, updateId: string) => Promise<void>;
  reorderLiveUpdate: (blogId: string, updateId: string, direction: "up" | "down") => Promise<void>;
  // Newsletter
  addSubscriber: (input: {
    email: string;
    name: string;
    source: NewsletterSubscriber["source"];
  }) => Promise<NewsletterSubscriber>;
  toggleSubscriberStatus: (id: string) => Promise<NewsletterSubscriber>;
  deleteSubscriber: (id: string) => Promise<void>;
  // SEO & Settings & Team
  updateSeoConfig: (next: SeoConfig) => Promise<SeoConfig>;
  updateSiteSettings: (next: SiteSettings) => Promise<SiteSettings>;
  inviteTeamMember: (input: {
    name: string;
    email: string;
    role: TeamRole;
    department: string;
  }) => Promise<TeamMember>;
  updateTeamMemberRole: (id: string, role: TeamRole) => Promise<TeamMember>;
  removeTeamMember: (id: string) => Promise<void>;
}

const AdminStoreContext = createContext<AdminStoreContextValue | null>(null);

export function AdminStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AdminPersistedState>(getEmptyState);
  const [hydrated, setHydrated] = useState(false);
  const [storeLoading, setStoreLoading] = useState(true);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [mediaLoading, setMediaLoading] = useState(true);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [cdnConfigured, setCdnConfigured] = useState(false);

  const refreshMedia = useCallback(async () => {
    setMediaLoading(true);
    try {
      const { items, cdnConfigured: configured } = await listMediaAssets();
      setCdnConfigured(configured);
      setMediaError(null);
      setState((prev) => ({ ...prev, media: items }));
    } catch (error) {
      setMediaError(error instanceof Error ? error.message : "Could not load uploaded media.");
    } finally {
      setMediaLoading(false);
    }
  }, []);

  const refreshActivities = useCallback(async () => {
    try {
      const { items } = await adminApi.listActivities(30);
      setState((prev) => ({ ...prev, activities: items }));
    } catch {
      // Activity feed refresh is non-blocking after a committed mutation.
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setStoreLoading(true);
    try {
      const data = await adminApi.bootstrap();
      setStoreError(null);
      setState((prev) => ({
        ...prev,
        articles: data.articles.map(normalizeArticleRecord),
        authors: data.authors,
        categories: data.categories,
        tags: data.tags,
        liveBlogs: data.liveBlogs,
        subscribers: data.subscribers,
        teamMembers: data.teamMembers,
        activities: data.activities,
        homepageConfig: data.homepageConfig,
        seoConfig: data.seoConfig,
        siteSettings: data.siteSettings,
      }));
    } catch (error) {
      setStoreError(
        error instanceof Error ? error.message : "Could not load admin data from the backend."
      );
    } finally {
      setStoreLoading(false);
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
    void refreshMedia();
  }, [refreshAll, refreshMedia]);

  /* -------- Articles -------- */

  const getArticleById = useCallback(
    (id: string) => state.articles.find((a) => a.id === id),
    [state.articles]
  );

  const createArticle = useCallback(
    async (input: Omit<AdminArticle, "id" | "updatedAt" | "views">) => {
      const { article } = await adminApi.createArticle(input);
      const normalized = normalizeArticleRecord(article);
      setState((prev) => ({
        ...prev,
        articles: [normalized, ...prev.articles],
      }));
      void refreshActivities();
      return normalized;
    },
    [refreshActivities]
  );

  const updateArticle = useCallback(
    async (id: string, patch: Partial<AdminArticle>) => {
      const { article } = await adminApi.updateArticle(id, patch);
      const normalized = normalizeArticleRecord(article);
      setState((prev) => ({
        ...prev,
        articles: prev.articles.map((a) => (a.id === id ? normalized : a)),
      }));
      void refreshActivities();
      return normalized;
    },
    [refreshActivities]
  );

  const updateArticleStatus = useCallback(
    async (id: string, status: ArticleStatus, publishedAt?: string) => {
      const patch: Partial<AdminArticle> = { status };
      if (publishedAt !== undefined) patch.publishedAt = publishedAt;
      const { article } = await adminApi.updateArticle(id, patch);
      const normalized = normalizeArticleRecord(article);
      setState((prev) => ({
        ...prev,
        articles: prev.articles.map((a) => (a.id === id ? normalized : a)),
      }));
      void refreshActivities();
      return normalized;
    },
    [refreshActivities]
  );

  const duplicateArticle = useCallback(
    async (id: string) => {
      const { article } = await adminApi.duplicateArticle(id);
      const normalized = normalizeArticleRecord(article);
      setState((prev) => ({
        ...prev,
        articles: [normalized, ...prev.articles],
      }));
      void refreshActivities();
      return normalized;
    },
    [refreshActivities]
  );

  const deleteArticle = useCallback(
    async (id: string) => {
      await adminApi.deleteArticle(id);
      setState((prev) => ({
        ...prev,
        articles: prev.articles.filter((a) => a.id !== id),
        homepageConfig: {
          ...prev.homepageConfig,
          heroItems: prev.homepageConfig.heroItems.filter((h) => h.articleId !== id),
          trendingItems: prev.homepageConfig.trendingItems.filter((t) => t.articleId !== id),
        },
      }));
      void refreshActivities();
    },
    [refreshActivities]
  );

  /* -------- Authors -------- */

  const getAuthorById = useCallback(
    (id: string) => state.authors.find((a) => a.id === id),
    [state.authors]
  );

  const createAuthor = useCallback(
    async (input: Omit<AdminAuthor, "id" | "joinedAt">) => {
      const { author } = await adminApi.createAuthor(input);
      setState((prev) => ({ ...prev, authors: [author, ...prev.authors] }));
      void refreshActivities();
      return author;
    },
    [refreshActivities]
  );

  const updateAuthor = useCallback(
    async (id: string, patch: Partial<AdminAuthor>) => {
      const { author } = await adminApi.updateAuthor(id, patch);
      setState((prev) => ({
        ...prev,
        authors: prev.authors.map((a) => (a.id === id ? author : a)),
      }));
      void refreshActivities();
      return author;
    },
    [refreshActivities]
  );

  const deleteAuthor = useCallback(
    async (id: string) => {
      await adminApi.deleteAuthor(id);
      setState((prev) => ({
        ...prev,
        authors: prev.authors.filter((a) => a.id !== id),
      }));
      void refreshActivities();
    },
    [refreshActivities]
  );

  /* -------- Categories -------- */

  const getCategoryBySlug = useCallback(
    (slug: CategorySlug) => state.categories.find((c) => c.slug === slug),
    [state.categories]
  );

  const updateCategory = useCallback(
    async (slug: CategorySlug, patch: Partial<AdminCategory>) => {
      const { category } = await adminApi.updateCategory(slug, patch);
      setState((prev) => ({
        ...prev,
        categories: prev.categories.map((c) => (c.slug === slug ? category : c)),
      }));
      void refreshActivities();
      return category;
    },
    [refreshActivities]
  );

  /* -------- Tags -------- */

  const createTag = useCallback(
    async (input: { name: string; slug?: string; description: string }) => {
      const { tag } = await adminApi.createTag(input);
      const clean: AdminTag = {
        id: tag.id,
        name: tag.name,
        slug: tag.slug,
        description: tag.description,
      };
      setState((prev) => ({ ...prev, tags: [...prev.tags, clean].sort((a, b) => a.name.localeCompare(b.name)) }));
      return clean;
    },
    []
  );

  const updateTag = useCallback(async (id: string, patch: Partial<AdminTag>) => {
    const oldTag = state.tags.find((t) => t.id === id);
    const { tag } = await adminApi.updateTag(id, patch);
    const clean: AdminTag = {
      id: tag.id,
      name: tag.name,
      slug: tag.slug,
      description: tag.description,
    };
    setState((prev) => ({
      ...prev,
      tags: prev.tags.map((t) => (t.id === id ? clean : t)),
      articles:
        oldTag && oldTag.slug !== clean.slug
          ? prev.articles.map((a) => ({
              ...a,
              tags: a.tags.map((tg) => (tg === oldTag.slug ? clean.slug : tg)),
            }))
          : prev.articles,
    }));
    return clean;
  }, [state.tags]);

  const deleteTag = useCallback(async (id: string) => {
    const target = state.tags.find((t) => t.id === id);
    await adminApi.deleteTag(id);
    setState((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t.id !== id),
      articles: target
        ? prev.articles.map((a) => ({
            ...a,
            tags: a.tags.filter((tg) => tg !== target.slug),
          }))
        : prev.articles,
    }));
  }, [state.tags]);

  /* -------- Media -------- */

  const registerUploadedMedia = useCallback(
    (created: AdminMediaItem) => {
      setState((prev) => ({
        ...prev,
        media: [created, ...prev.media.filter((m) => m.id !== created.id)],
      }));
    },
    []
  );

  const updateMediaItem = useCallback(async (id: string, patch: Partial<AdminMediaItem>) => {
    const updated = await updateMediaAsset(id, {
      alt: patch.alt,
      caption: patch.caption,
      folder: patch.folder,
    });
    setState((prev) => ({
      ...prev,
      media: prev.media.map((m) => (m.id === id ? updated : m)),
    }));
  }, []);

  const deleteMediaItem = useCallback(async (id: string): Promise<DeleteMediaResponse> => {
    const result = await deleteMediaAsset(id);
    setState((prev) => ({
      ...prev,
      media: prev.media.filter((m) => m.id !== id),
    }));
    return result;
  }, []);

  /* -------- Homepage -------- */

  const updateHomepageConfig = useCallback(
    async (next: HomepageConfig) => {
      const { config } = await adminApi.saveHomepageConfig(next);
      setState((prev) => ({
        ...prev,
        homepageConfig: config,
        articles: prev.articles.map((a) => ({
          ...a,
          featured: config.heroItems.some((h) => h.enabled && h.articleId === a.id),
        })),
      }));
      void refreshActivities();
      return config;
    },
    [refreshActivities]
  );

  /* -------- Live Blogs -------- */

  const createLiveBlog = useCallback(
    async (input: Omit<AdminLiveBlog, "id" | "updates">) => {
      const { liveBlog } = await adminApi.createLiveBlog(input);
      setState((prev) => ({ ...prev, liveBlogs: [liveBlog, ...prev.liveBlogs] }));
      void refreshActivities();
      return liveBlog;
    },
    [refreshActivities]
  );

  const updateLiveBlog = useCallback(
    async (id: string, patch: Partial<AdminLiveBlog>) => {
      const { liveBlog } = await adminApi.updateLiveBlog(id, patch);
      setState((prev) => ({
        ...prev,
        liveBlogs: prev.liveBlogs.map((b) => (b.id === id ? liveBlog : b)),
      }));
      void refreshActivities();
      return liveBlog;
    },
    [refreshActivities]
  );

  const deleteLiveBlog = useCallback(
    async (id: string) => {
      await adminApi.deleteLiveBlog(id);
      setState((prev) => ({
        ...prev,
        liveBlogs: prev.liveBlogs.filter((b) => b.id !== id),
      }));
      void refreshActivities();
    },
    [refreshActivities]
  );

  const addLiveUpdate = useCallback(
    async (blogId: string, update: Omit<AdminLiveUpdate, "id">) => {
      const { update: created } = await adminApi.addLiveUpdate(blogId, update);
      setState((prev) => ({
        ...prev,
        liveBlogs: prev.liveBlogs.map((b) =>
          b.id === blogId ? { ...b, updates: [created, ...b.updates] } : b
        ),
      }));
      void refreshActivities();
      return created;
    },
    [refreshActivities]
  );

  const editLiveUpdate = useCallback(
    async (blogId: string, updateId: string, patch: Partial<AdminLiveUpdate>) => {
      const { update } = await adminApi.editLiveUpdate(blogId, updateId, patch);
      setState((prev) => ({
        ...prev,
        liveBlogs: prev.liveBlogs.map((b) =>
          b.id === blogId
            ? { ...b, updates: b.updates.map((u) => (u.id === updateId ? update : u)) }
            : b
        ),
      }));
      return update;
    },
    []
  );

  const deleteLiveUpdate = useCallback(async (blogId: string, updateId: string) => {
    await adminApi.deleteLiveUpdate(blogId, updateId);
    setState((prev) => ({
      ...prev,
      liveBlogs: prev.liveBlogs.map((b) =>
        b.id === blogId
          ? { ...b, updates: b.updates.filter((u) => u.id !== updateId) }
          : b
      ),
    }));
  }, []);

  const reorderLiveUpdate = useCallback(
    async (blogId: string, updateId: string, direction: "up" | "down") => {
      const { updates } = await adminApi.reorderLiveUpdate(blogId, updateId, direction);
      setState((prev) => ({
        ...prev,
        liveBlogs: prev.liveBlogs.map((b) => (b.id === blogId ? { ...b, updates } : b)),
      }));
    },
    []
  );

  /* -------- Newsletter Subscribers -------- */

  const addSubscriber = useCallback(
    async (input: { email: string; name: string; source: NewsletterSubscriber["source"] }) => {
      const { subscriber } = await adminApi.createSubscriber(input);
      setState((prev) => ({
        ...prev,
        subscribers: [subscriber, ...prev.subscribers],
      }));
      return subscriber;
    },
    []
  );

  const toggleSubscriberStatus = useCallback(
    async (id: string) => {
      const target = state.subscribers.find((s) => s.id === id);
      if (!target) throw new Error("Subscriber not found.");
      const nextStatus = target.status === "active" ? "unsubscribed" : "active";
      const { subscriber } = await adminApi.updateSubscriber(id, { status: nextStatus });
      setState((prev) => ({
        ...prev,
        subscribers: prev.subscribers.map((s) => (s.id === id ? subscriber : s)),
      }));
      return subscriber;
    },
    [state.subscribers]
  );

  const deleteSubscriber = useCallback(async (id: string) => {
    await adminApi.deleteSubscriber(id);
    setState((prev) => ({
      ...prev,
      subscribers: prev.subscribers.filter((s) => s.id !== id),
    }));
  }, []);

  /* -------- SEO, Settings, Team -------- */

  const updateSeoConfig = useCallback(
    async (next: SeoConfig) => {
      const { config } = await adminApi.saveSeoConfig(next);
      setState((prev) => ({ ...prev, seoConfig: config }));
      void refreshActivities();
      return config;
    },
    [refreshActivities]
  );

  const updateSiteSettings = useCallback(
    async (next: SiteSettings) => {
      const { settings } = await adminApi.saveSiteSettings(next);
      setState((prev) => ({ ...prev, siteSettings: settings }));
      void refreshActivities();
      return settings;
    },
    [refreshActivities]
  );

  const inviteTeamMember = useCallback(
    async (input: { name: string; email: string; role: TeamRole; department: string }) => {
      const { member } = await adminApi.inviteTeamMember(input);
      setState((prev) => ({ ...prev, teamMembers: [...prev.teamMembers, member] }));
      void refreshActivities();
      return member;
    },
    [refreshActivities]
  );

  const updateTeamMemberRole = useCallback(async (id: string, role: TeamRole) => {
    const { member } = await adminApi.updateTeamMember(id, { role });
    setState((prev) => ({
      ...prev,
      teamMembers: prev.teamMembers.map((m) => (m.id === id ? member : m)),
    }));
    return member;
  }, []);

  const removeTeamMember = useCallback(
    async (id: string) => {
      await adminApi.removeTeamMember(id);
      setState((prev) => ({
        ...prev,
        teamMembers: prev.teamMembers.filter((m) => m.id !== id),
      }));
      void refreshActivities();
    },
    [refreshActivities]
  );

  return (
    <AdminStoreContext.Provider
      value={{
        ...state,
        hydrated,
        storeLoading,
        storeError,
        mediaLoading,
        mediaError,
        cdnConfigured,
        refreshAll,
        refreshMedia,
        refreshActivities,
        getArticleById,
        createArticle,
        updateArticle,
        updateArticleStatus,
        duplicateArticle,
        deleteArticle,
        getAuthorById,
        createAuthor,
        updateAuthor,
        deleteAuthor,
        getCategoryBySlug,
        updateCategory,
        createTag,
        updateTag,
        deleteTag,
        registerUploadedMedia,
        updateMediaItem,
        deleteMediaItem,
        updateHomepageConfig,
        createLiveBlog,
        updateLiveBlog,
        deleteLiveBlog,
        addLiveUpdate,
        editLiveUpdate,
        deleteLiveUpdate,
        reorderLiveUpdate,
        addSubscriber,
        toggleSubscriberStatus,
        deleteSubscriber,
        updateSeoConfig,
        updateSiteSettings,
        inviteTeamMember,
        updateTeamMemberRole,
        removeTeamMember,
      }}
    >
      {children}
    </AdminStoreContext.Provider>
  );
}

export function useAdminStore(): AdminStoreContextValue {
  const ctx = useContext(AdminStoreContext);
  if (!ctx) {
    throw new Error("useAdminStore must be used inside AdminStoreProvider");
  }
  return ctx;
}
