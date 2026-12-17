"use client";

import { useEffect, useRef } from "react";
import { ADSENSE_CLIENT } from "@/lib/ads";
import { cn } from "@/lib/utils";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

interface AdSlotProps {
  /** AdSense ad unit id for this position (from `AD_SLOTS`). */
  slot: string;
  /** Space reserved before the ad loads, so the page doesn't jump. */
  minHeight: number;
  className?: string;
  /** Shown instead of the ad until AdSense is set up (e.g. a story card). */
  fallback?: React.ReactNode;
}

/**
 * An advertising position.
 * - AdSense configured: renders a responsive AdSense unit.
 * - Not configured yet: renders `fallback` (your own content), or nothing.
 */
export function AdSlot({ slot, minHeight, className, fallback }: AdSlotProps) {
  const pushed = useRef(false);
  const live = Boolean(ADSENSE_CLIENT && slot);

  useEffect(() => {
    if (!live || pushed.current) return;
    pushed.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      /* ad blocked or script not loaded yet */
    }
  }, [live]);

  if (!live) {
    return fallback ? <div className={className}>{fallback}</div> : null;
  }

  return (
    <div className={cn("print:hidden", className)} aria-label="Advertisement">
      <p className="mb-1 text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
        Advertisement
      </p>
      <ins
        className="adsbygoogle block"
        style={{ display: "block", minHeight }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
