"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  ChevronsUpDown,
  FileText,
  FolderKanban,
  Globe2,
  Home,
  Images,
  LayoutDashboard,
  LogOut,
  Mail,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  RotateCcw,
  Settings,
  ShieldCheck,
  Tags,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { AuthorAvatar } from "@/components/admin/AuthorAvatar";
import { ConfirmationDialog } from "@/components/admin/ConfirmationDialog";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string | number;
  badgeTone?: "cobalt" | "danger" | "neutral";
  matchPrefix?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

interface AdminSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AdminSidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const { articles, authors, liveBlogs, siteSettings, resetDemoState } =
    useAdminStore();
  const { showToast } = useToast();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);

  const liveCount = liveBlogs.filter((b) => b.status === "live").length;
  const draftAndReviewCount = articles.filter(
    (a) => a.status === "draft" || a.status === "in_review"
  ).length;

  const navGroups: NavGroup[] = [
    {
      title: "WORKSPACE",
      items: [
        {
          label: "Dashboard",
          href: "/admin",
          icon: LayoutDashboard,
        },
        {
          label: "Articles",
          href: "/admin/articles",
          icon: FileText,
          badge: draftAndReviewCount > 0 ? draftAndReviewCount : articles.length,
          badgeTone: "cobalt",
          matchPrefix: true,
        },
        {
          label: "Authors",
          href: "/admin/authors",
          icon: Users,
          badge: authors.length,
          badgeTone: "neutral",
          matchPrefix: true,
        },
        {
          label: "Categories",
          href: "/admin/categories",
          icon: FolderKanban,
        },
        {
          label: "Tags",
          href: "/admin/tags",
          icon: Tags,
        },
        {
          label: "Media Library",
          href: "/admin/media",
          icon: Images,
        },
      ],
    },
    {
      title: "PUBLICATION",
      items: [
        {
          label: "Homepage",
          href: "/admin/homepage",
          icon: Home,
        },
        {
          label: "Live Blogs",
          href: "/admin/live-blogs",
          icon: Radio,
          badge: liveCount > 0 ? `${liveCount} live` : undefined,
          badgeTone: "danger",
        },
        {
          label: "Newsletter",
          href: "/admin/newsletter",
          icon: Mail,
        },
        {
          label: "Analytics",
          href: "/admin/analytics",
          icon: BarChart3,
        },
        {
          label: "SEO Management",
          href: "/admin/seo",
          icon: Globe2,
        },
      ],
    },
    {
      title: "SYSTEM",
      items: [
        {
          label: "Settings",
          href: "/admin/settings",
          icon: Settings,
        },
        {
          label: "Team & Permissions",
          href: "/admin/team",
          icon: ShieldCheck,
        },
      ],
    },
  ];

  function isItemActive(item: NavItem): boolean {
    if (item.href === "/admin") return pathname === "/admin";
    if (item.matchPrefix) return pathname === item.href || pathname.startsWith(`${item.href}/`);
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  const sidebarContent = (isMobileDrawer: boolean) => {
    const isRail = !isMobileDrawer && collapsed;
    return (
      <div className="flex h-full flex-col bg-white border-r border-border">
        {/* Branding Header */}
        <div
          className={cn(
            "flex h-[60px] shrink-0 items-center border-b border-border px-3.5",
            isRail ? "justify-center" : "justify-between gap-2"
          )}
        >
          <Link
            href="/admin"
            onClick={isMobileDrawer ? onCloseMobile : undefined}
            className="flex items-center gap-2.5 min-w-0"
            title="Klientyora Publication CMS"
          >
            {isRail ? (
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy text-white font-black text-base tracking-tight">
                K<span className="text-cobalt">.</span>
              </span>
            ) : (
              <div className="min-w-0">
                <Image
                  src="/images/klientyora-logo.png"
                  alt="Klientyora"
                  width={132}
                  height={28}
                  priority
                  className="h-[22px] w-auto object-contain"
                />
                <span className="mt-1 inline-flex items-center gap-1 rounded bg-cobalt-soft px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.14em] text-cobalt">
                  <Activity className="h-2.5 w-2.5" aria-hidden="true" />
                  Publication CMS
                </span>
              </div>
            )}
          </Link>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-muted hover:bg-slate-100 hover:text-ink cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            !isRail && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="rounded-lg p-1.5 text-muted hover:bg-slate-100 hover:text-ink transition-colors cursor-pointer"
              >
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              </button>
            )
          )}
        </div>

        {isRail && (
          <div className="flex justify-center border-b border-border py-2">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="rounded-lg p-1.5 text-muted hover:bg-slate-100 hover:text-ink transition-colors cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Navigation Sections */}
        <nav
          aria-label="Admin navigation"
          className="flex-1 overflow-y-auto px-2.5 py-3.5 space-y-5 admin-scrollbar"
        >
          {navGroups.map((group) => (
            <div key={group.title}>
              {!isRail ? (
                <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted/85">
                  {group.title}
                </p>
              ) : (
                <div className="mx-auto mb-2 h-px w-6 bg-border" aria-hidden="true" />
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isItemActive(item);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={isMobileDrawer ? onCloseMobile : undefined}
                        title={isRail ? item.label : undefined}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex items-center rounded-xl text-[13px] font-medium transition-colors",
                          isRail
                            ? "justify-center h-10 w-10 mx-auto"
                            : "justify-between gap-2.5 px-2.5 py-2",
                          active
                            ? "bg-cobalt-soft text-cobalt font-semibold"
                            : "text-slate-700 hover:bg-slate-100/85 hover:text-ink"
                        )}
                      >
                        {active && !isRail && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-cobalt"
                          />
                        )}
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={cn(
                              "h-[17px] w-[17px] shrink-0 transition-colors",
                              active
                                ? "text-cobalt"
                                : "text-muted group-hover:text-ink"
                            )}
                            aria-hidden="true"
                          />
                          {!isRail && <span className="truncate">{item.label}</span>}
                        </span>
                        {!isRail && item.badge !== undefined && (
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums",
                              item.badgeTone === "danger"
                                ? "bg-rose-100 text-rose-700"
                                : item.badgeTone === "cobalt"
                                  ? active
                                    ? "bg-cobalt text-white"
                                    : "bg-cobalt-soft text-cobalt"
                                  : "bg-slate-100 text-slate-600"
                            )}
                          >
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Bottom Admin Profile */}
        <div className="relative border-t border-border p-2.5">
          {profileMenuOpen && (
            <div
              className={cn(
                "absolute bottom-[calc(100%+6px)] z-30 w-56 rounded-xl border border-border bg-white p-1.5 shadow-xl",
                isRail ? "left-2" : "left-2.5 right-2.5 w-auto"
              )}
            >
              <Link
                href="/admin/settings"
                onClick={() => {
                  setProfileMenuOpen(false);
                  if (isMobileDrawer) onCloseMobile();
                }}
                className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-medium text-ink hover:bg-slate-100"
              >
                <Settings className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                Account & Security
              </Link>
              <button
                type="button"
                onClick={() => {
                  resetDemoState();
                  setProfileMenuOpen(false);
                  showToast({
                    title: "Demo workspace reset",
                    description: "Restored all demo articles, authors, and settings.",
                    variant: "info",
                  });
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-medium text-ink hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                Reset Demo Fixtures
              </button>
              <div className="my-1 h-px bg-border" />
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setSignOutConfirmOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-semibold text-danger hover:bg-rose-50 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out (Demo)
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setProfileMenuOpen((v) => !v)}
            aria-expanded={profileMenuOpen}
            aria-label="Open profile menu"
            className={cn(
              "flex w-full items-center rounded-xl p-1.5 transition-colors hover:bg-slate-100 cursor-pointer",
              isRail ? "justify-center" : "justify-between gap-2.5"
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AuthorAvatar
                name={siteSettings.account.name}
                avatar={siteSettings.account.avatar}
                size="sm"
              />
              {!isRail && (
                <div className="min-w-0 text-left">
                  <p className="truncate text-[13px] font-semibold text-ink">
                    {siteSettings.account.name}
                  </p>
                  <p className="truncate text-[11px] text-muted">
                    {siteSettings.account.role}
                  </p>
                </div>
              )}
            </div>
            {!isRail && (
              <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop fixed rail */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 transition-[width] duration-200",
          collapsed ? "w-[74px]" : "w-[248px]"
        )}
      >
        <div
          className={cn(
            "fixed inset-y-0 left-0 z-30 transition-[width] duration-200",
            collapsed ? "w-[74px]" : "w-[248px]"
          )}
        >
          {sidebarContent(false)}
        </div>
      </aside>

      {/* Mobile & Tablet responsive drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile admin navigation"
        >
          <div
            className="fixed inset-0 bg-navy/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] h-full shadow-2xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      <ConfirmationDialog
        open={signOutConfirmOpen}
        onClose={() => setSignOutConfirmOpen(false)}
        onConfirm={() =>
          showToast({
            title: "Signed out (Demo Mode)",
            description:
              "Authentication is simulated in this frontend preview — keeping your studio session open.",
            variant: "info",
          })
        }
        title="Sign out of Klientyora Studio?"
        description="This is a frontend CMS demonstration. Signing out triggers a simulated confirmation without disconnecting your demo session."
        confirmLabel="Confirm Demo Sign Out"
        variant="primary"
      />
    </>
  );
}
