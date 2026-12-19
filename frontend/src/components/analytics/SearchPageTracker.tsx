"use client";

import { useEffect, useRef } from "react";
import { ANALYTICS_EVENTS, sanitizeSearchTerm, trackEvent } from "@/lib/analytics";

interface SearchPageTrackerProps {
  query: string;
  resultCount: number;
}

export function SearchPageTracker({ query, resultCount }: SearchPageTrackerProps) {
  const lastTrackedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const sanitized = sanitizeSearchTerm(query);
    if (!sanitized) return;

    const trackingKey = `${sanitized.toLowerCase()}::${resultCount}`;
    if (lastTrackedKeyRef.current === trackingKey) return;
    lastTrackedKeyRef.current = trackingKey;

    trackEvent(ANALYTICS_EVENTS.search, {
      search_term: sanitized,
      result_count: resultCount,
      search_surface: "search_page",
    });
  }, [query, resultCount]);

  return null;
}
