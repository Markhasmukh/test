"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface ScrollableTabsProps {
  /** The tab buttons. The one with aria-selected="true" is kept in view. */
  children: ReactNode;
  ariaLabel: string;
  /** Changes when the selected tab changes, so it can be scrolled into view. */
  activeKey?: string;
  className?: string;
}

/**
 * Pill-shaped tab bar that scrolls sideways when the tabs don't fit (phones).
 * Shows arrow buttons and a soft fade on whichever side has more tabs, so
 * readers can see there is more and reach the last one.
 */
export function ScrollableTabs({ children, ariaLabel, activeKey, className }: ScrollableTabsProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 2);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [update]);

  // Slide the selected tab into view (e.g. after tapping a half-hidden one).
  useEffect(() => {
    const el = listRef.current;
    const active = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el || !active) return;
    const target = active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2;
    el.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }, [activeKey]);

  function scrollByPage(dir: 1 | -1) {
    const el = listRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: "smooth" });
  }

  const arrow =
    "absolute top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-ink/20 bg-white text-ink shadow-sm transition-opacity";

  return (
    <div
      className={cn(
        "relative max-w-full overflow-hidden rounded-full border-2 border-ink bg-white shadow-card",
        className
      )}
    >
      <div
        ref={listRef}
        role="tablist"
        aria-label={ariaLabel}
        className="no-scrollbar flex items-center gap-1 overflow-x-auto scroll-smooth p-1.5"
      >
        {children}
      </div>

      {/* Fades + arrows only on the side that has more tabs */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-white to-transparent transition-opacity",
          canLeft ? "opacity-100" : "opacity-0"
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-white to-transparent transition-opacity",
          canRight ? "opacity-100" : "opacity-0"
        )}
      />
      <button
        type="button"
        onClick={() => scrollByPage(-1)}
        aria-label="Show previous topics"
        tabIndex={-1}
        className={cn(arrow, "left-1.5", canLeft ? "opacity-100" : "pointer-events-none opacity-0")}
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => scrollByPage(1)}
        aria-label="Show more topics"
        tabIndex={-1}
        className={cn(arrow, "right-1.5", canRight ? "opacity-100" : "pointer-events-none opacity-0")}
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
