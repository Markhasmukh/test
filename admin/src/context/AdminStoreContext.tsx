"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { INITIAL_ARTICLES } from "@/data/admin/articles";
import { INITIAL_AUTHORS } from "@/data/admin/authors";
import { INITIAL_CATEGORIES } from "@/data/admin/categories";
import { INITIAL_MEDIA } from "@/data/admin/media";
import {
  INITIAL_ACTIVITIES,
  INITIAL_HOMEPAGE_CONFIG,
  INITIAL_LIVE_BLOGS,
  INITIAL_SEO_CONFIG,
  INITIAL_SITE_SETTINGS,
  INITIAL_SUBSCRIBERS,
  INITIAL_TEAM_MEMBERS,
} from "@/data/admin/operations";
import { INITIAL_TAGS } from "@/data/admin/tags";
import { normalizeArticleRecord } from "@/schemas/articleOptimization";
import type {
  ActivityType,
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
import { slugify } from "@/lib/utils";

const STORAGE_KEY = "klientyora_admin_demo_v1";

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

function getDefaultState(): AdminPersistedState {
  return {
    articles: INITIAL_ARTICLES.map(normalizeArticleRecord),
    authors: INITIAL_AUTHORS,
    categories: INITIAL_CATEGORIES,
    tags: INITIAL_TAGS,
    media: INITIAL_MEDIA,
    homepageConfig: INITIAL_HOMEPAGE_CONFIG,
    liveBlogs: INITIAL_LIVE_BLOGS,
    subscribers: INITIAL_SUBSCRIBERS,
    seoConfig: INITIAL_SEO_CONFIG,
    siteSettings: INITIAL_SITE_SETTINGS,
    teamMembers: INITIAL_TEAM_MEMBERS,
    activities: INITIAL_ACTIVITIES,
  };
}

interface AdminStoreContextValue extends AdminPersistedState {
  hydrated: boolean;
  // Articles
  getArticleById: (id: string) => AdminArticle | undefined;
  createArticle: (article: Omit<AdminArticle, "id" | "updatedAt" | "views">) => AdminArticle;
  updateArticle: (id: string, patch: Partial<AdminArticle>, activityNote?: string) => void;
  updateArticleStatus: (id: string, status: ArticleStatus) => void;
  duplicateArticle: (id: string) => AdminArticle | null;
  deleteArticle: (id: string) => void;
  // Authors
  getAuthorById: (id: string) => AdminAuthor | undefined;
  createAuthor: (author: Omit<AdminAuthor, "id" | "joinedAt">) => AdminAuthor;
  updateAuthor: (id: string, patch: Partial<AdminAuthor>) => void;
  deleteAuthor: (id: string) => void;
  // Categories
  getCategoryBySlug: (slug: CategorySlug) => AdminCategory | undefined;
  updateCategory: (slug: CategorySlug, patch: Partial<AdminCategory>) => void;
  // Tags
  createTag: (input: { name: string; slug?: string; description: string }) => AdminTag;
  updateTag: (id: string, patch: Partial<AdminTag>) => void;
  deleteTag: (id: string) => void;
  // Media
  addMediaItem: (item: Omit<AdminMediaItem, "id" | "uploadedAt">) => AdminMediaItem;
  updateMediaItem: (id: string, patch: Partial<AdminMediaItem>) => void;
  deleteMediaItem: (id: string) => void;
  // Homepage
  updateHomepageConfig: (next: HomepageConfig) => void;
  // Live blogs
  createLiveBlog: (input: Omit<AdminLiveBlog, "id" | "updates">) => AdminLiveBlog;
  updateLiveBlog: (id: string, patch: Partial<AdminLiveBlog>) => void;
  addLiveUpdate: (blogId: string, update: Omit<AdminLiveUpdate, "id">) => void;
  editLiveUpdate: (blogId: string, updateId: string, patch: Partial<AdminLiveUpdate>) => void;
  deleteLiveUpdate: (blogId: string, updateId: string) => void;
  reorderLiveUpdate: (blogId: string, updateId: string, direction: "up" | "down") => void;
  // Newsletter
  addSubscriber: (input: { email: string; name: string; source: NewsletterSubscriber["source"] }) => void;
  toggleSubscriberStatus: (id: string) => void;
  // SEO & Settings & Team
  updateSeoConfig: (next: SeoConfig) => void;
  updateSiteSettings: (next: SiteSettings) => void;
  inviteTeamMember: (input: { name: string; email: string; role: TeamRole; department: string }) => void;
  updateTeamMemberRole: (id: string, role: TeamRole) => void;
  removeTeamMember: (id: string) => void;
  // Reset demo
  resetDemoState: () => void;
}

const AdminStoreContext = createContext<AdminStoreContextValue | null>(null);

export function AdminStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AdminPersistedState>(getDefaultState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<AdminPersistedState>;
        setState((prev) => ({
          ...prev,
          ...parsed,
          articles: (parsed.articles ?? prev.articles).map(normalizeArticleRecord),
        }));
      }
    } catch {
      // Ignore invalid session storage payloads
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota exceeded in browser preview
    }
  }, [state, hydrated]);

  const prependActivity = useCallback(
    (
      prev: AdminPersistedState,
      input: {
        type: ActivityType;
        title: string;
        description: string;
        actorName?: string;
        actorAvatar?: string;
        href?: string;
      }
    ): EditorialActivity[] => {
      const entry: EditorialActivity = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        type: input.type,
        title: input.title,
        description: input.description,
        actorName: input.actorName ?? prev.siteSettings.account.name,
        actorAvatar: input.actorAvatar ?? prev.siteSettings.account.avatar,
        timestamp: new Date().toISOString(),
        href: input.href,
      };
      return [entry, ...prev.activities].slice(0, 24);
    },
    []
  );

  const getArticleById = useCallback(
    (id: string) => state.articles.find((a) => a.id === id),
    [state.articles]
  );

  const createArticle = useCallback(
    (input: Omit<AdminArticle, "id" | "updatedAt" | "views">) => {
      const id = `art-${Date.now().toString(36)}`;
      const created = normalizeArticleRecord({
        ...input,
        id,
        updatedAt: new Date().toISOString(),
        views: input.status === "published" ? 120 : 0,
      });
      setState((prev) => ({
        ...prev,
        articles: [created, ...prev.articles],
        activities: prependActivity(prev, {
          type:
            created.status === "published"
              ? "article_published"
              : created.status === "scheduled"
                ? "article_scheduled"
                : "draft_updated",
          title:
            created.status === "published"
              ? "Published new article"
              : created.status === "scheduled"
                ? "Scheduled new article"
                : "Created article draft",
          description: `'${created.title}' added in ${created.categorySlug}.`,
          href: `/admin/articles/${created.id}/edit`,
        }),
      }));
      return created;
    },
    [prependActivity]
  );

  const updateArticle = useCallback(
    (id: string, patch: Partial<AdminArticle>, activityNote?: string) => {
      setState((prev) => {
        const target = prev.articles.find((a) => a.id === id);
        if (!target) return prev;
        const nextStatus = patch.status ?? target.status;
        const nextTitle = patch.title ?? target.title;
        const nextArticles = prev.articles.map((a) =>
          a.id === id
            ? normalizeArticleRecord({
                ...a,
                ...patch,
                updatedAt: new Date().toISOString(),
              })
            : a
        );
        return {
          ...prev,
          articles: nextArticles,
          activities: prependActivity(prev, {
            type:
              nextStatus === "published"
                ? "article_published"
                : nextStatus === "scheduled"
                  ? "article_scheduled"
                  : "draft_updated",
            title: activityNote ?? "Updated article",
            description: `Saved changes to '${nextTitle}'.`,
            href: `/admin/articles/${id}/edit`,
          }),
        };
      });
    },
    [prependActivity]
  );

  const updateArticleStatus = useCallback(
    (id: string, status: ArticleStatus) => {
      setState((prev) => {
        const target = prev.articles.find((a) => a.id === id);
        if (!target) return prev;
        const nextArticles = prev.articles.map((a) =>
          a.id === id
            ? { ...a, status, updatedAt: new Date().toISOString() }
            : a
        );
        return {
          ...prev,
          articles: nextArticles,
          activities: prependActivity(prev, {
            type:
              status === "published"
                ? "article_published"
                : status === "scheduled"
                  ? "article_scheduled"
                  : "draft_updated",
            title: `Article marked ${status.replace("_", " ")}`,
            description: `'${target.title}' status changed to ${status.replace("_", " ")}.`,
            href: `/admin/articles/${id}/edit`,
          }),
        };
      });
    },
    [prependActivity]
  );

  const duplicateArticle = useCallback(
    (id: string) => {
      const source = state.articles.find((a) => a.id === id);
      if (!source) return null;
      const copyId = `art-${Date.now().toString(36)}`;
      const copy: AdminArticle = {
        ...source,
        id: copyId,
        title: `${source.title} (Copy)`,
        slug: `${source.slug}-copy-${Math.random().toString(36).slice(2, 5)}`,
        status: "draft",
        featured: false,
        views: 0,
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        articles: [copy, ...prev.articles],
        activities: prependActivity(prev, {
          type: "draft_updated",
          title: "Duplicated article as draft",
          description: `Created a draft copy of '${source.title}'.`,
          href: `/admin/articles/${copyId}/edit`,
        }),
      }));
      return copy;
    },
    [state.articles, prependActivity]
  );

  const deleteArticle = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.articles.find((a) => a.id === id);
        if (!target) return prev;
        return {
          ...prev,
          articles: prev.articles.filter((a) => a.id !== id),
          homepageConfig: {
            ...prev.homepageConfig,
            heroItems: prev.homepageConfig.heroItems.filter((h) => h.articleId !== id),
            trendingItems: prev.homepageConfig.trendingItems.filter((t) => t.articleId !== id),
          },
          activities: prependActivity(prev, {
            type: "draft_updated",
            title: "Removed article from CMS",
            description: `Deleted '${target.title}'.`,
          }),
        };
      });
    },
    [prependActivity]
  );

  const getAuthorById = useCallback(
    (id: string) => state.authors.find((a) => a.id === id),
    [state.authors]
  );

  const createAuthor = useCallback(
    (input: Omit<AdminAuthor, "id" | "joinedAt">) => {
      const id = slugify(input.slug || input.name) || `author-${Date.now().toString(36)}`;
      const created: AdminAuthor = {
        ...input,
        id,
        joinedAt: new Date().toISOString().slice(0, 10),
      };
      setState((prev) => ({
        ...prev,
        authors: [...prev.authors, created],
        activities: prependActivity(prev, {
          type: "author_added",
          title: "Added author profile",
          description: `${created.name} joined as ${created.role}.`,
          href: `/admin/authors/${created.id}/edit`,
        }),
      }));
      return created;
    },
    [prependActivity]
  );

  const updateAuthor = useCallback(
    (id: string, patch: Partial<AdminAuthor>) => {
      setState((prev) => {
        const target = prev.authors.find((a) => a.id === id);
        if (!target) return prev;
        return {
          ...prev,
          authors: prev.authors.map((a) => (a.id === id ? { ...a, ...patch } : a)),
          activities: prependActivity(prev, {
            type: "author_added",
            title: "Updated author profile",
            description: `Saved profile details for ${patch.name ?? target.name}.`,
            href: `/admin/authors/${id}/edit`,
          }),
        };
      });
    },
    [prependActivity]
  );

  const deleteAuthor = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.authors.find((a) => a.id === id);
        if (!target) return prev;
        return {
          ...prev,
          authors: prev.authors.filter((a) => a.id !== id),
          activities: prependActivity(prev, {
            type: "author_added",
            title: "Removed author profile",
            description: `Removed ${target.name} from active author directory.`,
          }),
        };
      });
    },
    [prependActivity]
  );

  const getCategoryBySlug = useCallback(
    (slug: CategorySlug) => state.categories.find((c) => c.slug === slug),
    [state.categories]
  );

  const updateCategory = useCallback(
    (slug: CategorySlug, patch: Partial<AdminCategory>) => {
      setState((prev) => {
        const target = prev.categories.find((c) => c.slug === slug);
        if (!target) return prev;
        return {
          ...prev,
          categories: prev.categories.map((c) =>
            c.slug === slug ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c
          ),
          activities: prependActivity(prev, {
            type: "category_updated",
            title: `Updated ${patch.name ?? target.name} category`,
            description: `Category presentation and metadata updated.`,
            href: "/admin/categories",
          }),
        };
      });
    },
    [prependActivity]
  );

  const createTag = useCallback(
    (input: { name: string; slug?: string; description: string }) => {
      const slug = slugify(input.slug || input.name);
      const created: AdminTag = {
        id: `tag-${Date.now().toString(36)}`,
        name: input.name.trim(),
        slug,
        description: input.description.trim(),
      };
      setState((prev) => ({
        ...prev,
        tags: [created, ...prev.tags],
      }));
      return created;
    },
    []
  );

  const updateTag = useCallback((id: string, patch: Partial<AdminTag>) => {
    setState((prev) => {
      const oldTag = prev.tags.find((t) => t.id === id);
      if (!oldTag) return prev;
      const nextSlug = patch.slug ? slugify(patch.slug) : oldTag.slug;
      return {
        ...prev,
        tags: prev.tags.map((t) =>
          t.id === id ? { ...t, ...patch, slug: nextSlug } : t
        ),
        articles:
          nextSlug !== oldTag.slug
            ? prev.articles.map((a) => ({
                ...a,
                tags: a.tags.map((tg) => (tg === oldTag.slug ? nextSlug : tg)),
              }))
            : prev.articles,
      };
    });
  }, []);

  const deleteTag = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.tags.find((t) => t.id === id);
      if (!target) return prev;
      return {
        ...prev,
        tags: prev.tags.filter((t) => t.id !== id),
        articles: prev.articles.map((a) => ({
          ...a,
          tags: a.tags.filter((tg) => tg !== target.slug),
        })),
      };
    });
  }, []);

  const addMediaItem = useCallback(
    (item: Omit<AdminMediaItem, "id" | "uploadedAt">) => {
      const created: AdminMediaItem = {
        ...item,
        id: `med-${Date.now().toString(36)}`,
        uploadedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        media: [created, ...prev.media],
        activities: prependActivity(prev, {
          type: "media_uploaded",
          title: "Added media asset (demo)",
          description: `Added '${created.filename}' (${created.sizeLabel}) to Media Library.`,
          href: "/admin/media",
        }),
      }));
      return created;
    },
    [prependActivity]
  );

  const updateMediaItem = useCallback(
    (id: string, patch: Partial<AdminMediaItem>) => {
      setState((prev) => ({
        ...prev,
        media: prev.media.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      }));
    },
    []
  );

  const deleteMediaItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      media: prev.media.filter((m) => m.id !== id),
    }));
  }, []);

  const updateHomepageConfig = useCallback(
    (next: HomepageConfig) => {
      setState((prev) => ({
        ...prev,
        homepageConfig: next,
        activities: prependActivity(prev, {
          type: "homepage_updated",
          title: "Updated homepage curation",
          description: "Saved hero sequence, trending items, and section layout order.",
          href: "/admin/homepage",
        }),
      }));
    },
    [prependActivity]
  );

  const createLiveBlog = useCallback(
    (input: Omit<AdminLiveBlog, "id" | "updates">) => {
      const created: AdminLiveBlog = {
        ...input,
        id: `lb-${Date.now().toString(36)}`,
        updates: [
          {
            id: `lbu-${Date.now().toString(36)}`,
            title: "Coverage desk opened",
            body: input.summary,
            timestamp: new Date().toISOString(),
          },
        ],
      };
      setState((prev) => ({
        ...prev,
        liveBlogs: [created, ...prev.liveBlogs],
        activities: prependActivity(prev, {
          type: "live_blog_updated",
          title: "Created live blog stream",
          description: `Started '${created.title}'.`,
          href: "/admin/live-blogs",
        }),
      }));
      return created;
    },
    [prependActivity]
  );

  const updateLiveBlog = useCallback(
    (id: string, patch: Partial<AdminLiveBlog>) => {
      setState((prev) => {
        const target = prev.liveBlogs.find((b) => b.id === id);
        if (!target) return prev;
        return {
          ...prev,
          liveBlogs: prev.liveBlogs.map((b) => (b.id === id ? { ...b, ...patch } : b)),
          activities: prependActivity(prev, {
            type: "live_blog_updated",
            title:
              patch.status === "ended"
                ? "Marked live blog as ended"
                : patch.status === "live"
                  ? "Reopened live blog stream"
                  : "Updated live blog settings",
            description: `'${patch.title ?? target.title}' updated.`,
            href: "/admin/live-blogs",
          }),
        };
      });
    },
    [prependActivity]
  );

  const addLiveUpdate = useCallback(
    (blogId: string, update: Omit<AdminLiveUpdate, "id">) => {
      setState((prev) => {
        const target = prev.liveBlogs.find((b) => b.id === blogId);
        if (!target) return prev;
        const entry: AdminLiveUpdate = {
          ...update,
          id: `lbu-${Date.now().toString(36)}`,
        };
        return {
          ...prev,
          liveBlogs: prev.liveBlogs.map((b) =>
            b.id === blogId ? { ...b, updates: [entry, ...b.updates] } : b
          ),
          activities: prependActivity(prev, {
            type: "live_blog_updated",
            title: "Posted live blog update",
            description: `'${entry.title}' added to ${target.title}.`,
            href: "/admin/live-blogs",
          }),
        };
      });
    },
    [prependActivity]
  );

  const editLiveUpdate = useCallback(
    (blogId: string, updateId: string, patch: Partial<AdminLiveUpdate>) => {
      setState((prev) => ({
        ...prev,
        liveBlogs: prev.liveBlogs.map((b) =>
          b.id === blogId
            ? {
                ...b,
                updates: b.updates.map((u) => (u.id === updateId ? { ...u, ...patch } : u)),
              }
            : b
        ),
      }));
    },
    []
  );

  const deleteLiveUpdate = useCallback((blogId: string, updateId: string) => {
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
    (blogId: string, updateId: string, direction: "up" | "down") => {
      setState((prev) => ({
        ...prev,
        liveBlogs: prev.liveBlogs.map((b) => {
          if (b.id !== blogId) return b;
          const idx = b.updates.findIndex((u) => u.id === updateId);
          if (idx === -1) return b;
          const nextIdx = direction === "up" ? idx - 1 : idx + 1;
          if (nextIdx < 0 || nextIdx >= b.updates.length) return b;
          const copy = [...b.updates];
          const [moved] = copy.splice(idx, 1);
          copy.splice(nextIdx, 0, moved);
          return { ...b, updates: copy };
        }),
      }));
    },
    []
  );

  const addSubscriber = useCallback(
    (input: { email: string; name: string; source: NewsletterSubscriber["source"] }) => {
      const created: NewsletterSubscriber = {
        id: `sub-${Date.now().toString(36)}`,
        email: input.email.trim().toLowerCase(),
        name: input.name.trim() || "Reader",
        source: input.source,
        subscribedAt: new Date().toISOString(),
        status: "active",
      };
      setState((prev) => ({
        ...prev,
        subscribers: [created, ...prev.subscribers],
      }));
    },
    []
  );

  const toggleSubscriberStatus = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      subscribers: prev.subscribers.map((s) =>
        s.id === id
          ? { ...s, status: s.status === "active" ? "unsubscribed" : "active" }
          : s
      ),
    }));
  }, []);

  const updateSeoConfig = useCallback(
    (next: SeoConfig) => {
      setState((prev) => ({
        ...prev,
        seoConfig: next,
        activities: prependActivity(prev, {
          type: "settings_updated",
          title: "Updated SEO configuration",
          description: "Saved global metadata, canonical defaults, and Open Graph settings.",
          href: "/admin/seo",
        }),
      }));
    },
    [prependActivity]
  );

  const updateSiteSettings = useCallback(
    (next: SiteSettings) => {
      setState((prev) => ({
        ...prev,
        siteSettings: next,
        activities: prependActivity(prev, {
          type: "settings_updated",
          title: "Updated publication settings",
          description: "Saved workspace general, branding, or security configuration.",
          href: "/admin/settings",
        }),
      }));
    },
    [prependActivity]
  );

  const inviteTeamMember = useCallback(
    (input: { name: string; email: string; role: TeamRole; department: string }) => {
      const invited: TeamMember = {
        id: `tm-${Date.now().toString(36)}`,
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        role: input.role,
        avatar: "",
        department: input.department.trim() || "Editorial",
        status: "invited",
        lastActive: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        teamMembers: [...prev.teamMembers, invited],
        activities: prependActivity(prev, {
          type: "settings_updated",
          title: "Invited editorial team member",
          description: `Sent demo invitation to ${invited.name} (${invited.role}).`,
          href: "/admin/team",
        }),
      }));
    },
    [prependActivity]
  );

  const updateTeamMemberRole = useCallback((id: string, role: TeamRole) => {
    setState((prev) => ({
      ...prev,
      teamMembers: prev.teamMembers.map((m) => (m.id === id ? { ...m, role } : m)),
    }));
  }, []);

  const removeTeamMember = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      teamMembers: prev.teamMembers.filter((m) => m.id !== id),
    }));
  }, []);

  const resetDemoState = useCallback(() => {
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setState(getDefaultState());
  }, []);

  return (
    <AdminStoreContext.Provider
      value={{
        ...state,
        hydrated,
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
        addMediaItem,
        updateMediaItem,
        deleteMediaItem,
        updateHomepageConfig,
        createLiveBlog,
        updateLiveBlog,
        addLiveUpdate,
        editLiveUpdate,
        deleteLiveUpdate,
        reorderLiveUpdate,
        addSubscriber,
        toggleSubscriberStatus,
        updateSeoConfig,
        updateSiteSettings,
        inviteTeamMember,
        updateTeamMemberRole,
        removeTeamMember,
        resetDemoState,
      }}
    >
      {children}
    </AdminStoreContext.Provider>
  );
}

export function useAdminStore() {
  const ctx = useContext(AdminStoreContext);
  if (!ctx) {
    throw new Error("useAdminStore must be used within AdminStoreProvider");
  }
  return ctx;
}
