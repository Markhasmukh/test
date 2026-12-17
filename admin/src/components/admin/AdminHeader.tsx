"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  ExternalLink,
  FileText,
  HelpCircle,
  Menu,
  PenSquare,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/admin/Breadcrumbs";
import { AuthorAvatar } from "@/components/admin/AuthorAvatar";
import { formatRelativeTime, PUBLIC_SITE_URL } from "@/lib/utils";

function buildRouteMeta(pathname: string): {
  title: string;
  breadcrumbs: BreadcrumbItem[];
} {
  if (pathname === "/admin") {
    return {
      title: "Newsroom Overview",
      breadcrumbs: [{ label: "Studio", href: "/admin" }, { label: "Dashboard" }],
    };
  }
  if (pathname === "/admin/articles/new") {
    return {
      title: "New Article",
      breadcrumbs: [
        { label: "Studio", href: "/admin" },
        { label: "Articles", href: "/admin/articles" },
        { label: "Create Article" },
      ],
    };
  }
  if (pathname.startsWith("/admin/articles/") && pathname.endsWith("/edit")) {
    return {
      title: "Article Editor",
      breadcrumbs: [
        { label: "Studio", href: "/admin" },
        { label: "Articles", href: "/admin/articles" },
        { label: "Edit Article" },
      ],
    };
  }
  if (pathname === "/admin/authors/new") {
    return {
      title: "New Author",
      breadcrumbs: [
        { label: "Studio", href: "/admin" },
        { label: "Authors", href: "/admin/authors" },
        { label: "Add Author" },
      ],
    };
  }
  if (pathname.startsWith("/admin/authors/") && pathname.endsWith("/edit")) {
    return {
      title: "Author Profile",
      breadcrumbs: [
        { label: "Studio", href: "/admin" },
        { label: "Authors", href: "/admin/authors" },
        { label: "Edit Author" },
      ],
    };
  }

  const labelMap: Record<string, string> = {
    "/admin/articles": "Articles",
    "/admin/authors": "Authors",
    "/admin/categories": "Categories",
    "/admin/tags": "Tags",
    "/admin/media": "Media Library",
    "/admin/homepage": "Homepage Curation",
    "/admin/live-blogs": "Live Blogs",
    "/admin/newsletter": "Newsletter",
    "/admin/analytics": "Analytics",
    "/admin/seo": "SEO Management",
    "/admin/settings": "Settings",
    "/admin/team": "Team & Permissions",
  };
  const label = labelMap[pathname] ?? "Workspace";
  return {
    title: label,
    breadcrumbs: [{ label: "Studio", href: "/admin" }, { label }],
  };
}

export function AdminHeader({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { articles, authors, categories, activities, siteSettings } = useAdminStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const routeMeta = buildRouteMeta(pathname);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { articles: [], authors: [], categories: [] };
    return {
      articles: articles
        .filter(
          (a) =>
            a.title.toLowerCase().includes(q) ||
            a.slug.toLowerCase().includes(q)
        )
        .slice(0, 4),
      authors: authors
        .filter(
          (au) =>
            au.name.toLowerCase().includes(q) || au.role.toLowerCase().includes(q)
        )
        .slice(0, 3),
      categories: categories
        .filter((c) => c.name.toLowerCase().includes(q))
        .slice(0, 2),
    };
  }, [searchQuery, articles, authors, categories]);

  const hasSearchHits =
    searchResults.articles.length > 0 ||
    searchResults.authors.length > 0 ||
    searchResults.categories.length > 0;

  return (
    <>
      <header className="sticky top-0 z-20 flex h-[60px] shrink-0 items-center justify-between gap-3 border-b border-border bg-white/95 px-4 sm:px-6 backdrop-blur-sm">
        {/* Left: Mobile toggle + Breadcrumbs */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="flex lg:hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-white text-ink hover:bg-slate-50 cursor-pointer"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="min-w-0">
            <Breadcrumbs items={routeMeta.breadcrumbs} />
            <p className="hidden sm:block text-[11px] font-medium text-muted truncate">
              {routeMeta.title} · Demo CMS Workspace
            </p>
          </div>
        </div>

        {/* Center/Right: Global Search + Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Global Search */}
          <div ref={searchRef} className="relative hidden md:block w-64 lg:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search articles, authors, sections..."
              aria-label="Global CMS search"
              className="h-9 w-full rounded-lg border border-border bg-canvas/80 pl-8 pr-8 text-[12.5px] text-ink placeholder:text-muted focus:border-cobalt focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear global search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted hover:text-ink cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {searchFocused && searchQuery.trim() && (
              <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 rounded-xl border border-border bg-white p-2 shadow-xl">
                {!hasSearchHits ? (
                  <p className="px-3 py-4 text-center text-[12px] text-muted">
                    No matching articles, authors, or categories.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-80 overflow-y-auto admin-scrollbar">
                    {searchResults.articles.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                          Articles
                        </p>
                        {searchResults.articles.map((art) => (
                          <button
                            key={art.id}
                            type="button"
                            onClick={() => {
                              setSearchFocused(false);
                              setSearchQuery("");
                              router.push(`/admin/articles/${art.id}/edit`);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] hover:bg-cobalt-soft/50 cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5 shrink-0 text-cobalt" aria-hidden="true" />
                            <span className="truncate font-medium text-ink">{art.title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {searchResults.authors.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                          Authors
                        </p>
                        {searchResults.authors.map((au) => (
                          <button
                            key={au.id}
                            type="button"
                            onClick={() => {
                              setSearchFocused(false);
                              setSearchQuery("");
                              router.push(`/admin/authors/${au.id}/edit`);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] hover:bg-cobalt-soft/50 cursor-pointer"
                          >
                            <Users className="h-3.5 w-3.5 shrink-0 text-violet" aria-hidden="true" />
                            <span className="truncate font-medium text-ink">{au.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {searchResults.categories.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                          Categories
                        </p>
                        {searchResults.categories.map((cat) => (
                          <button
                            key={cat.slug}
                            type="button"
                            onClick={() => {
                              setSearchFocused(false);
                              setSearchQuery("");
                              router.push("/admin/categories");
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] hover:bg-cobalt-soft/50 cursor-pointer"
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: cat.accentHex }}
                            />
                            <span className="truncate font-medium text-ink">{cat.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Notifications */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setNotificationsOpen((v) => !v)}
              aria-label="Notifications"
              aria-expanded={notificationsOpen}
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-white text-slate-700 hover:bg-slate-50 hover:text-ink cursor-pointer"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-cobalt ring-2 ring-white" />
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-80 rounded-2xl border border-border bg-white p-3 shadow-xl">
                <div className="flex items-center justify-between pb-2 border-b border-border">
                  <span className="text-[13px] font-bold text-ink">
                    Editorial Activity
                  </span>
                  <span className="rounded-full bg-cobalt-soft px-2 py-0.5 text-[10px] font-bold text-cobalt">
                    Demo Feed
                  </span>
                </div>
                <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto admin-scrollbar">
                  {activities.slice(0, 6).map((act) => (
                    <li key={act.id}>
                      <Link
                        href={act.href ?? "/admin"}
                        onClick={() => setNotificationsOpen(false)}
                        className="flex items-start gap-2.5 rounded-xl p-2 hover:bg-canvas transition-colors"
                      >
                        <AuthorAvatar
                          name={act.actorName}
                          avatar={act.actorAvatar}
                          size="xs"
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[12px] font-semibold text-ink truncate">
                            {act.title}
                          </p>
                          <p className="text-[11px] text-muted line-clamp-2">
                            {act.description}
                          </p>
                          <p className="mt-0.5 text-[10px] text-muted/80">
                            {formatRelativeTime(act.timestamp)}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Help */}
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            aria-label="Editorial CMS guide"
            title="Editorial CMS guide"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-white text-slate-700 hover:bg-slate-50 hover:text-ink cursor-pointer"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* View Public Website */}
          <a
            href={PUBLIC_SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-[12.5px] font-semibold text-ink hover:border-cobalt/40 hover:bg-cobalt-soft/40 hover:text-cobalt transition-colors"
          >
            <span>View Website</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          {/* Profile Dropdown */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              aria-expanded={profileOpen}
              aria-label="Admin profile menu"
              className="flex h-9 items-center gap-2 rounded-lg border border-border bg-white pl-1.5 pr-2.5 hover:bg-slate-50 cursor-pointer"
            >
              <AuthorAvatar
                name={siteSettings.account.name}
                avatar={siteSettings.account.avatar}
                size="xs"
              />
              <span className="hidden xl:inline text-[12.5px] font-semibold text-ink">
                {siteSettings.account.name}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-52 rounded-xl border border-border bg-white p-1.5 shadow-xl">
                <div className="px-2.5 py-2 border-b border-border">
                  <p className="text-[12.5px] font-bold text-ink">
                    {siteSettings.account.name}
                  </p>
                  <p className="text-[11px] text-muted truncate">
                    {siteSettings.account.email}
                  </p>
                </div>
                <Link
                  href="/admin/articles/new"
                  onClick={() => setProfileOpen(false)}
                  className="mt-1 flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-medium text-ink hover:bg-slate-100"
                >
                  <PenSquare className="h-3.5 w-3.5 text-cobalt" aria-hidden="true" />
                  Write New Article
                </Link>
                <Link
                  href="/admin/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-medium text-ink hover:bg-slate-100"
                >
                  <Settings className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                  Workspace Settings
                </Link>
                <a
                  href={PUBLIC_SITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex sm:hidden items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-medium text-ink hover:bg-slate-100"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                  View Website
                </a>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Help Guide Modal */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[2px]"
          onClick={() => setHelpOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Klientyora Editorial CMS Guide"
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-border bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cobalt-soft text-cobalt">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-[16px] font-bold text-ink">
                    Klientyora Studio Guide
                  </h2>
                  <p className="text-[12px] text-muted">
                    Frontend Demonstration CMS · Local State
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Close guide"
                className="rounded-lg p-1 text-muted hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-[13px] leading-relaxed text-slate-700">
              <p>
                <strong>Interactive Demo Persistence:</strong> Changes to articles,
                authors, categories, tags, homepage curation, live blogs, and
                settings stay active as you navigate across pages in this browser
                session.
              </p>
              <p>
                <strong>Structured Article Schema:</strong> The rich article
                editor emits structured JSON blocks aligned with Klientyora&apos;s
                public article renderer (Key Takeaways, Sections, Code Blocks,
                Tables, Callouts, FAQs, and Sources).
              </p>
              <p>
                <strong>Public Site & Database Isolation:</strong> Neither
                Klientyora&apos;s public website nor PostgreSQL is modified by
                actions inside this admin frontend demonstration.
              </p>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="h-9 rounded-lg bg-cobalt px-4 text-[13px] font-semibold text-white hover:bg-cobalt-dark cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
