"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ExternalLink,
  FileText,
  HelpCircle,
  LogOut,
  Menu,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/admin/Breadcrumbs";
import { AuthorAvatar } from "@/components/admin/AuthorAvatar";
import { formatRelativeTime, PUBLIC_SITE_URL, cn } from "@/lib/utils";

function buildRouteMeta(pathname: string): {
  title: string;
  breadcrumbs: BreadcrumbItem[];
} {
  if (pathname === "/admin") {
    return {
      title: "Editorial Overview",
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
    "/admin/analytics": "Statistics",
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
  const { articles, authors, categories, activities } = useAdminStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST", cache: "no-store" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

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

  const isArticleWorkspace =
    pathname === "/admin/articles/new" ||
    /^\/admin\/articles\/[^/]+\/edit$/.test(pathname);

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-20 flex h-[60px] shrink-0 items-center justify-between gap-3 bg-[#E4ECEB]/95 backdrop-blur-sm",
          isArticleWorkspace ? "px-3 sm:px-4 lg:px-4" : "px-4 sm:px-6 lg:px-8"
        )}
      >
        {/* Left: Mobile toggle + Breadcrumbs */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="flex lg:hidden h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-ink shadow-xs hover:bg-slate-50 cursor-pointer"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="min-w-0">
            <Breadcrumbs items={routeMeta.breadcrumbs} />
          </div>
        </div>

        {/* Right: Pill Search + Pill Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Global Search Pill */}
          <div ref={searchRef} className="relative hidden md:block w-64 lg:w-72">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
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
              placeholder="Search articles, authors..."
              aria-label="Global CMS search"
              className="h-9 w-full rounded-full bg-white pl-9 pr-8 text-[12.5px] font-medium text-ink shadow-[0_2px_8px_-4px_rgba(36,51,50,0.18)] placeholder:text-muted focus:ring-2 focus:ring-[#D49E35]/50 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear global search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-muted hover:text-ink cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {searchFocused && searchQuery.trim() && (
              <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 rounded-lg border border-border bg-white p-2 shadow-xl">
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
                            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] hover:bg-[#E4ECEB] cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5 shrink-0 text-[#D49E35]" aria-hidden="true" />
                            <span className="truncate font-semibold text-ink">{art.title}</span>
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
                            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] hover:bg-[#E4ECEB] cursor-pointer"
                          >
                            <Users className="h-3.5 w-3.5 shrink-0 text-[#3D5251]" aria-hidden="true" />
                            <span className="truncate font-semibold text-ink">{au.name}</span>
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
                            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] hover:bg-[#E4ECEB] cursor-pointer"
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: cat.accentHex }}
                            />
                            <span className="truncate font-semibold text-ink">{cat.name}</span>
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
              className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white text-ink shadow-[0_2px_8px_-4px_rgba(36,51,50,0.18)] hover:bg-slate-50 cursor-pointer"
            >
              <Bell className="h-4 w-4 text-[#3D5251]" aria-hidden="true" />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#D49E35] ring-2 ring-white" />
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-80 rounded-lg border border-border bg-white p-3 shadow-xl">
                <div className="flex items-center justify-between pb-2 border-b border-border">
                  <span className="text-[12.5px] font-bold uppercase tracking-wider text-ink">
                    Editorial Activity
                  </span>
                  <span className="rounded-full bg-[#E8F1EE] px-2 py-0.5 text-[10px] font-bold text-[#2D6A4F]">
                    Live Feed
                  </span>
                </div>
                <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto admin-scrollbar">
                  {activities.slice(0, 6).map((act) => (
                    <li key={act.id}>
                      <Link
                        href={act.href ?? "/admin"}
                        onClick={() => setNotificationsOpen(false)}
                        className="flex items-start gap-2.5 rounded-lg p-2 hover:bg-[#E4ECEB]/65 transition-colors"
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
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#3D5251] shadow-[0_2px_8px_-4px_rgba(36,51,50,0.18)] hover:bg-slate-50 cursor-pointer"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Sign Out */}
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            aria-label="Sign out"
            title="Sign out"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#3D5251] shadow-[0_2px_8px_-4px_rgba(36,51,50,0.18)] hover:bg-[#FBECE9] hover:text-[#C95D4E] cursor-pointer disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* View Website Pill */}
          <a
            href={PUBLIC_SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-full bg-[#3D5251] px-4 text-[11.5px] font-bold uppercase tracking-wider text-white shadow-[0_4px_12px_-4px_rgba(36,51,50,0.45)] hover:bg-[#314342] transition-colors"
          >
            <span>View Website</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#D49E35]" aria-hidden="true" />
          </a>
        </div>
      </header>

      {/* Help Guide Modal */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-[#243332]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setHelpOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Klientyora Editorial CMS Guide"
        >
          <div
            className="w-full max-w-lg rounded-lg border border-border bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FBF4E4] text-[#D49E35]">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-[16px] font-bold text-ink">
                    Klientyora Studio Guide
                  </h2>
                  <p className="text-[12px] text-muted">
                    Editorial CMS · Connected to Backend API &amp; PostgreSQL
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
            <div className="mt-4 space-y-3 text-[13px] leading-relaxed text-ink/85">
              <p>
                <strong>Database Persistence:</strong> Changes to articles,
                authors, categories, tags, homepage curation, live blogs,
                subscribers, team members, SEO, and settings are saved to
                PostgreSQL through the backend admin API.
              </p>
              <p>
                <strong>Structured Article Schema:</strong> The rich article
                editor emits structured JSON blocks matching Klientyora&apos;s
                public article renderer.
              </p>
              <p>
                <strong>Media Pipeline:</strong> Uploaded images are validated,
                converted to AVIF with thumbnails, stored in private S3, and
                tracked in PostgreSQL.
              </p>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="h-9 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white hover:bg-[#BA8726] cursor-pointer"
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
