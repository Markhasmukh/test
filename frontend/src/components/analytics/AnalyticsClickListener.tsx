"use client";

import { useEffect } from "react";
import { parseAnalyticsDataset, trackEvent } from "@/lib/analytics";

/**
 * Single global delegated click listener for Server- and Client-rendered
 * elements annotated with `data-analytics-*` attributes. Keeps Server
 * Components untouched and avoids per-link client wrappers.
 */
export function AnalyticsClickListener() {
  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (event.button !== 0) return;
      if (!(event.target instanceof Element)) return;

      const element = event.target.closest<HTMLElement>("[data-analytics-event]");
      if (!element) return;

      const parsed = parseAnalyticsDataset(element.dataset);
      if (!parsed) return;

      // Narrow dispatch keeps event names and payloads strictly aligned.
      switch (parsed.event) {
        case "category_click":
          trackEvent("category_click", parsed.params);
          break;
        case "author_click":
          trackEvent("author_click", parsed.params);
          break;
        case "related_article_click":
          trackEvent("related_article_click", parsed.params);
          break;
        case "search_result_click":
          trackEvent("search_result_click", parsed.params);
          break;
        case "share_click":
          trackEvent("share_click", parsed.params);
          break;
        case "contact_click":
          trackEvent("contact_click", parsed.params);
          break;
        case "social_click":
          trackEvent("social_click", parsed.params);
          break;
      }
    }

    document.addEventListener("click", handleClick, { capture: true });
    return () => {
      document.removeEventListener("click", handleClick, { capture: true });
    };
  }, []);

  return null;
}
