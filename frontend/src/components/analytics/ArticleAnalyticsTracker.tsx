"use client";

import { useEffect, useRef } from "react";
import {
  ANALYTICS_EVENTS,
  NARRATION_COMPLETE_EVENT,
  formatTagsParam,
  trackEvent,
  type ScrollDepthThreshold,
} from "@/lib/analytics";

const SCROLL_THRESHOLDS: readonly ScrollDepthThreshold[] = [25, 50, 75, 90];

interface ArticleAnalyticsTrackerProps {
  articleId: string;
  articleSlug: string;
  articleTitle: string;
  categorySlug: string;
  categoryId?: string;
  subtopic?: string;
  authorId?: string;
  authorSlug: string;
  tags: string[];
  readingMinutes: number;
  publishedDate?: string;
  contentElementId: string;
  endSentinelId: string;
}

export function ArticleAnalyticsTracker({
  articleId,
  articleSlug,
  articleTitle,
  categorySlug,
  categoryId,
  subtopic,
  authorId,
  authorSlug,
  tags,
  readingMinutes,
  publishedDate,
  contentElementId,
  endSentinelId,
}: ArticleAnalyticsTrackerProps) {
  const viewedSlugRef = useRef<string | null>(null);
  const scrollFiredRef = useRef<Set<ScrollDepthThreshold>>(new Set());
  const engagementsFiredRef = useRef<Set<string>>(new Set());
  const activeSecondsRef = useRef(0);
  const sentinelSeenRef = useRef(false);
  const completedRef = useRef(false);

  const normalizedReadingMinutes = readingMinutes > 0 ? readingMinutes : undefined;
  const minReadSeconds = Math.max(
    15,
    Math.min(180, Math.round((readingMinutes > 0 ? readingMinutes : 2) * 15))
  );

  useEffect(() => {
    if (viewedSlugRef.current === articleSlug) return;
    viewedSlugRef.current = articleSlug;
    scrollFiredRef.current = new Set();
    engagementsFiredRef.current = new Set();
    activeSecondsRef.current = 0;
    sentinelSeenRef.current = false;
    completedRef.current = false;

    trackEvent(ANALYTICS_EVENTS.articleView, {
      article_id: articleId,
      article_slug: articleSlug,
      article_title: articleTitle,
      category_slug: categorySlug,
      category_id: categoryId,
      subtopic,
      author_id: authorId,
      author_slug: authorSlug,
      tags: formatTagsParam(tags),
      reading_minutes: normalizedReadingMinutes,
      published_date: publishedDate,
    });
  }, [
    articleId,
    articleSlug,
    articleTitle,
    authorId,
    authorSlug,
    categoryId,
    categorySlug,
    normalizedReadingMinutes,
    publishedDate,
    subtopic,
    tags,
  ]);

  useEffect(() => {
    function maybeComplete(method: "scroll_and_time" | "narration_complete") {
      if (completedRef.current) return;
      if (method === "scroll_and_time") {
        if (!sentinelSeenRef.current || activeSecondsRef.current < minReadSeconds) {
          return;
        }
      }
      completedRef.current = true;
      trackEvent(ANALYTICS_EVENTS.readingComplete, {
        article_id: articleId,
        article_slug: articleSlug,
        category_slug: categorySlug,
        author_id: authorId,
        author_slug: authorSlug,
        reading_minutes: normalizedReadingMinutes,
        active_read_seconds: activeSecondsRef.current,
        completion_method: method,
      });
    }

    // Track visible-tab reading seconds for engagement milestones and reading_complete.
    const timerId = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      activeSecondsRef.current += 1;
      const elapsed = activeSecondsRef.current;

      if (elapsed >= 30 && !engagementsFiredRef.current.has("active_time_30s")) {
        engagementsFiredRef.current.add("active_time_30s");
        trackEvent(ANALYTICS_EVENTS.articleEngagement, {
          article_id: articleId,
          article_slug: articleSlug,
          category_slug: categorySlug,
          engagement_type: "active_time_30s",
          active_read_seconds: elapsed,
        });
      }

      if (elapsed >= 60 && !engagementsFiredRef.current.has("active_time_60s")) {
        engagementsFiredRef.current.add("active_time_60s");
        trackEvent(ANALYTICS_EVENTS.articleEngagement, {
          article_id: articleId,
          article_slug: articleSlug,
          category_slug: categorySlug,
          engagement_type: "active_time_60s",
          active_read_seconds: elapsed,
        });
      }

      if (sentinelSeenRef.current && elapsed >= minReadSeconds) {
        maybeComplete("scroll_and_time");
      }
    }, 1000);

    // Article-body scroll depth (25%, 50%, 75%, 90%) excluding sidebar, related grid & footer.
    let rafId: number | null = null;

    function measureScrollDepth() {
      rafId = null;
      const contentEl = document.getElementById(contentElementId);
      if (!contentEl) return;

      const rect = contentEl.getBoundingClientRect();
      const articleHeight = contentEl.offsetHeight;
      if (articleHeight <= 0) return;

      const articleTop = rect.top + window.scrollY;
      const viewportBottom = window.scrollY + window.innerHeight;
      const percent = ((viewportBottom - articleTop) / articleHeight) * 100;

      for (const threshold of SCROLL_THRESHOLDS) {
        if (percent >= threshold && !scrollFiredRef.current.has(threshold)) {
          scrollFiredRef.current.add(threshold);
          trackEvent(ANALYTICS_EVENTS.scrollDepth, {
            article_id: articleId,
            article_slug: articleSlug,
            category_slug: categorySlug,
            percent_scrolled: threshold,
            reading_minutes: normalizedReadingMinutes,
          });
        }
      }
    }

    function onScroll() {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(measureScrollDepth);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    // End-of-article sentinel observer for reading_complete.
    const sentinel = document.getElementById(endSentinelId);
    const observer =
      sentinel && "IntersectionObserver" in window
        ? new IntersectionObserver(
            (entries) => {
              if (entries.some((entry) => entry.isIntersecting)) {
                sentinelSeenRef.current = true;
                maybeComplete("scroll_and_time");
              }
            },
            { threshold: 0 }
          )
        : null;
    if (sentinel && observer) {
      observer.observe(sentinel);
    }

    // Narration completion also counts as finishing the article.
    function onNarrationComplete(event: Event) {
      const detail = (event as CustomEvent<{ slug?: string }>).detail;
      if (detail?.slug === articleSlug) {
        maybeComplete("narration_complete");
      }
    }
    window.addEventListener(NARRATION_COMPLETE_EVENT, onNarrationComplete);

    return () => {
      window.clearInterval(timerId);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      observer?.disconnect();
      window.removeEventListener(NARRATION_COMPLETE_EVENT, onNarrationComplete);
    };
  }, [
    articleId,
    articleSlug,
    authorId,
    authorSlug,
    categorySlug,
    contentElementId,
    endSentinelId,
    minReadSeconds,
    normalizedReadingMinutes,
  ]);

  return null;
}
