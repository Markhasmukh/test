"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  FileText,
  FolderKanban,
  Globe2,
  Home,
  Images,
  LayoutDashboard,
  LogOut,
  Mail,
  MoreHorizontal,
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
import { WorldReachMap } from "@/components/admin/WorldReachMap";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string | number;
  isLive?: boolean;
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
        { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
        {
          label: "Articles",
          href: "/admin/articles",
          icon: FileText,
          badge: draftAndReviewCount > 0 ? draftAndReviewCount : articles.length,
          matchPrefix: true,
        },
        {
          label: "Authors",
          href: "/admin/authors",
          icon: Users,
          badge: authors.length,
          matchPrefix: true,
        },
        { label: "Categories", href: "/admin/categories", icon: FolderKanban },
        { label: "Tags", href: "/admin/tags", icon: Tags },
        { label: "Media", href: "/admin/media", icon: Images },
      ],
    },
    {
      title: "PUBLICATION",
      items: [
        { label: "Homepage", href: "/admin/homepage", icon: Home },
        {
          label: "Live Blogs",
          href: "/admin/live-blogs",
          icon: Radio,
          badge: liveCount > 0 ? `${liveCount} LIVE` : undefined,
          isLive: liveCount > 0,
        },
        { label: "Newsletter", href: "/admin/newsletter", icon: Mail },
        { label: "Statistics", href: "/admin/analytics", icon: BarChart3 },
        { label: "SEO", href: "/admin/seo", icon: Globe2 },
      ],
    },
    {
      title: "SYSTEM",
      items: [
        { label: "Settings", href: "/admin/settings", icon: Settings },
        { label: "Team", href: "/admin/team", icon: ShieldCheck },
      ],
    },
  ];

  function isItemActive(item: NavItem): boolean {
    if (item.href === "/admin") return pathname === "/admin";
    if (item.matchPrefix) {
      return pathname === item.href || pathname.startsWith(`${item.href}/`);
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  const extraAuthorsCount = Math.max(0, authors.length - 4);

  const sidebarContent = (isMobileDrawer: boolean) => {
    const isRail = !isMobileDrawer && collapsed;
    return (
      <div className="flex h-full flex-col bg-[#3D5251] text-white select-none">
        {/* Top Bar: Klientyora Brand + Collapse */}
        <div
          className={cn(
            "flex h-[56px] shrink-0 items-center px-4",
            isRail ? "justify-center" : "justify-between"
          )}
        >
          <Link
            href="/admin"
            onClick={isMobileDrawer ? onCloseMobile : undefined}
            className="flex items-center gap-2 min-w-0"
            title="Klientyora Publication CMS"
          >
            {isRail ? (
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D49E35] bg-[#314342] text-sm font-black text-white">
                K<span className="text-[#D49E35]">.</span>
              </span>
            ) : (
              <Image
                src="/images/klientyora-logo-white.png"
                alt="Klientyora"
                width={116}
                height={25}
                priority
                className="h-[19px] w-auto object-contain opacity-95"
              />
            )}
          </Link>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-full p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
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
                className="rounded-full p-1.5 text-white/65 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              </button>
            )
          )}
        </div>

        {isRail && (
          <div className="flex justify-center pb-2">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="rounded-full p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Centered Profile Block with Gold Arc Ring (matches reference top-left) */}
        {!isRail && (
          <div className="relative px-4 pt-2 pb-5 text-center border-b border-white/10">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((v) => !v)}
              aria-label="Profile options"
              aria-expanded={profileMenuOpen}
              className="absolute right-3 top-1 rounded-full p-1.5 text-white/60 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            <div className="relative mx-auto h-[68px] w-[68px]">
              {/* Gold partial progress arc ring */}
              <svg
                viewBox="0 0 76 76"
                className="absolute inset-0 h-full w-full -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="38"
                  cy="38"
                  r="35"
                  fill="none"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="2.5"
                />
                <circle
                  cx="38"
                  cy="38"
                  r="35"
                  fill="none"
                  stroke="#D49E35"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeDasharray="155 220"
                />
              </svg>
              <div className="absolute inset-[6px] overflow-hidden rounded-full bg-[#314342]">
                <AuthorAvatar
                  name={siteSettings.account.name}
                  avatar={siteSettings.account.avatar}
                  size="lg"
                  className="h-full w-full border-0"
                />
              </div>
            </div>

            <p className="mt-2.5 text-[14px] font-bold uppercase tracking-[0.08em] text-white">
              {siteSettings.account.name}
            </p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-[#B8C9C7]">
              {siteSettings.account.email}
            </p>

            {profileMenuOpen && (
              <div className="absolute left-4 right-4 top-[calc(100%-6px)] z-40 rounded-lg border border-white/15 bg-[#2B3D3C] p-1.5 text-left text-white shadow-2xl">
                <Link
                  href="/admin/settings"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    if (isMobileDrawer) onCloseMobile();
                  }}
                  className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] font-medium text-white/90 hover:bg-white/10"
                >
                  <Settings className="h-3.5 w-3.5 text-[#D49E35]" />
                  Account &amp; Security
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
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] font-medium text-white/90 hover:bg-white/10 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#D49E35]" />
                  Reset Demo Data
                </button>
                <div className="my-1 h-px bg-white/10" />
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setSignOutConfirmOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] font-semibold text-[#F4A194] hover:bg-white/10 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out (Demo)
                </button>
              </div>
            )}
          </div>
        )}

        {/* Navigation Links with Signature Inverted #E4ECEB Cutout Active Tab */}
        <nav
          aria-label="Admin navigation"
          className={cn(
            "flex-1 overflow-y-auto py-4 space-y-4 sidebar-scrollbar",
            isRail ? "px-2" : "pl-3.5 pr-0"
          )}
        >
          {navGroups.map((group, groupIdx) => (
            <div key={group.title} className={cn(groupIdx > 0 && "pt-2")}>
              {!isRail && (
                <p className="mb-1.5 px-3 text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#9BB0AE]">
                  {group.title}
                </p>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isItemActive(item);
                  const Icon = item.icon;
                  return (
                    <li key={item.href} className="relative">
                      <Link
                        href={item.href}
                        onClick={isMobileDrawer ? onCloseMobile : undefined}
                        title={isRail ? item.label : undefined}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex items-center text-[12px] font-bold uppercase tracking-[0.07em] transition-colors",
                          isRail
                            ? "justify-center h-10 w-10 mx-auto rounded-full"
                            : "justify-between gap-2 pl-3.5 pr-4 py-2.5 rounded-l-full",
                          active
                            ? "bg-[#E4ECEB] text-[#243332]"
                            : "text-white/90 hover:bg-white/8 hover:text-white"
                        )}
                      >
                        {/* Top & bottom concave corner fillets matching #E4ECEB cutout */}
                        {active && !isRail && (
                          <>
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute -top-3 right-0 h-3 w-3 bg-[#E4ECEB]"
                            >
                              <span className="block h-full w-full rounded-br-[12px] bg-[#3D5251]" />
                            </span>
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute -bottom-3 right-0 h-3 w-3 bg-[#E4ECEB]"
                            >
                              <span className="block h-full w-full rounded-tr-[12px] bg-[#3D5251]" />
                            </span>
                          </>
                        )}

                        <span className="flex items-center gap-3 min-w-0">
                          <Icon
                            className="h-[16px] w-[16px] shrink-0 text-[#D49E35]"
                            aria-hidden="true"
                          />
                          {!isRail && <span className="truncate">{item.label}</span>}
                        </span>

                        {!isRail && item.badge !== undefined && (
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold tabular-nums",
                              item.isLive
                                ? "bg-[#D49E35] text-white"
                                : active
                                  ? "bg-[#3D5251] text-white"
                                  : "bg-[#314342] text-[#D8E5E3]"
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

        {/* Bottom Active Users + Dotted World Map (Exact match to reference) */}
        {!isRail && (
          <div className="border-t border-white/10 px-4 pt-3.5 pb-3 space-y-3">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#D49E35]">
                Active Authors
              </p>
              <Link
                href="/admin/authors"
                onClick={isMobileDrawer ? onCloseMobile : undefined}
                className="mt-2 flex items-center"
                title="View all newsroom authors"
              >
                <div className="flex -space-x-2">
                  {authors.slice(0, 4).map((au) => (
                    <AuthorAvatar
                      key={au.id}
                      name={au.name}
                      avatar={au.avatar}
                      size="sm"
                      className="ring-2 ring-[#3D5251] border-0"
                    />
                  ))}
                  {extraAuthorsCount > 0 && (
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#D49E35] text-[10.5px] font-extrabold text-white ring-2 ring-[#3D5251]">
                      +{extraAuthorsCount}
                    </span>
                  )}
                </div>
              </Link>
            </div>
            <WorldReachMap compact className="opacity-95" />
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 transition-[width] duration-200",
          collapsed ? "w-[74px]" : "w-[238px]"
        )}
      >
        <div
          className={cn(
            "fixed inset-y-0 left-0 z-30 transition-[width] duration-200",
            collapsed ? "w-[74px]" : "w-[238px]"
          )}
        >
          {sidebarContent(false)}
        </div>
      </aside>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile admin navigation"
        >
          <div
            className="fixed inset-0 bg-[#243332]/55 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[256px] max-w-[85vw] h-full shadow-2xl">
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
