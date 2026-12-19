"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { CATEGORIES } from "@/data/categories";
import { cn } from "@/lib/utils";
import { SearchBar, type SearchArticleSummary } from "./SearchBar";

interface HeaderProps {
  searchArticles: SearchArticleSummary[];
  remoteSearchEnabled?: boolean;
}

export function Header({ searchArticles, remoteSearchEnabled = false }: HeaderProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 w-full print:hidden bg-paper/95 backdrop-blur-md border-b-2 border-ink">
        <div className="mx-auto flex h-[58px] max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand Logo + Short Descriptor */}
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <Link
              href="/"
              className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson rounded-md"
              aria-label="Klientyora Home"
            >
              <Image
                src="/images/klientyora-logo.png"
                alt="Klientyora"
                width={154}
                height={33}
                priority
                className="h-[24px] sm:h-[26px] w-auto object-contain"
              />
            </Link>
          </div>

          {/* Center: Six Category Links */}
          <nav
            aria-label="Primary categories"
            className="hidden lg:flex items-center gap-1 xl:gap-1.5"
          >
            {CATEGORIES.map((category) => {
              const href = `/category/${category.slug}`;
              const isActive = pathname === href;
              return (
                <Link
                  key={category.slug}
                  href={href}
                  aria-label={category.name}
                  title={category.name}
                  data-analytics-event="category_click"
                  data-analytics-category-slug={category.slug}
                  data-analytics-category-name={category.name}
                  data-analytics-link-location="header_nav"
                  className={cn(
                    "rounded-full px-3 py-1.5 text-[14px] font-semibold whitespace-nowrap transition-all duration-150",
                    isActive
                      ? "bg-ink text-white font-semibold shadow-sm"
                      : "text-slate-700 hover:bg-slate-100 hover:text-crimson"
                  )}
                >
                  {category.navLabel}
                </Link>
              );
            })}
          </nav>

          {/* Right: Search Icon + Subscribe Button + Mobile Toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            <SearchBar articles={searchArticles} remoteSearchEnabled={remoteSearchEnabled} />

            <Link
              href="/#newsletter"
              className="hidden sm:inline-flex items-center justify-center rounded-full bg-vermilion hover:bg-vermilion-dark px-5 py-2 text-[13px] font-semibold text-white shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap"
            >
              Subscribe
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="flex lg:hidden h-9 w-9 items-center justify-center rounded-full border-2 border-ink bg-white text-slate-700 hover:bg-slate-50"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-ink/40 bg-white px-4 py-4 shadow-lg">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5 px-2">
              Categories
            </p>
            <nav aria-label="Mobile categories" className="grid grid-cols-1 gap-1">
              {CATEGORIES.map((category) => {
                const href = `/category/${category.slug}`;
                const isActive = pathname === href;
                return (
                  <Link
                    key={category.slug}
                    href={href}
                    data-analytics-event="category_click"
                    data-analytics-category-slug={category.slug}
                    data-analytics-category-name={category.name}
                    data-analytics-link-location="mobile_nav"
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-ink text-white font-semibold"
                        : "text-slate-800 hover:bg-slate-50"
                    )}
                  >
                    <span>{category.name}</span>
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        isActive ? "bg-white" : ""
                      )}
                      style={
                        !isActive ? { backgroundColor: category.accentHex } : undefined
                      }
                    />
                  </Link>
                );
              })}
            </nav>
            <div className="mt-4 pt-3 border-t border-ink/40 flex items-center justify-between gap-3">
              <Link
                href="/newsletter"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-center rounded-full bg-vermilion hover:bg-vermilion-dark px-5 py-2.5 text-sm font-semibold text-white shadow-sm"
              >
                Subscribe to Newsletter
              </Link>
            </div>
          </div>
        )}
      </header>

    </>
  );
}
