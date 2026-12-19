import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ANALYTICS_EVENTS,
  DATA_LAYER_PARAM_KEYS,
  buildDataLayerPayload,
  formatTagsParam,
  normalizeNewsletterLocation,
  parseAnalyticsDataset,
  sanitizeSearchTerm,
  trackEvent,
} from "../src/lib/analytics.ts";

test("buildDataLayerPayload resets unused keys to undefined for SPA safety", () => {
  const payload = buildDataLayerPayload(ANALYTICS_EVENTS.newsletterSignup, {
    form_location: "home_banner",
    signup_status: "subscribed",
  });

  assert.equal(payload.event, "newsletter_signup");
  assert.equal(payload.form_location, "home_banner");
  assert.equal(payload.signup_status, "subscribed");

  for (const key of DATA_LAYER_PARAM_KEYS) {
    assert.ok(Object.hasOwn(payload, key), `missing reset key: ${key}`);
    if (key !== "form_location" && key !== "signup_status") {
      assert.equal(payload[key], undefined, `expected ${key} to be reset to undefined`);
    }
  }
});

test("buildDataLayerPayload drops blocked PII and unknown keys defensively", () => {
  const payload = buildDataLayerPayload(ANALYTICS_EVENTS.contactClick, {
    contact_desk: "editorial",
    contact_method: "mailto",
    // Force runtime-only keys to verify defensive stripping.
    ...({
      email: "reader@example.com",
      message: "secret message",
      phone: "+1-555-123-4567",
      ip_address: "203.0.113.1",
      extra_untracked: "ignored",
    } as Record<string, unknown>),
  });

  assert.equal(payload.event, "contact_click");
  assert.equal(payload.contact_desk, "editorial");
  assert.equal(payload.contact_method, "mailto");
  assert.equal(Object.hasOwn(payload, "email"), false);
  assert.equal(Object.hasOwn(payload, "message"), false);
  assert.equal(Object.hasOwn(payload, "phone"), false);
  assert.equal(Object.hasOwn(payload, "ip_address"), false);
  assert.equal(Object.hasOwn(payload, "extra_untracked"), false);
});

test("sanitizeSearchTerm redacts emails, normalizes spaces, and caps length", () => {
  assert.equal(
    sanitizeSearchTerm("  contact   alice.smith@example.com   now  "),
    "contact [redacted_email] now"
  );
  const longQuery = "a".repeat(150);
  assert.equal(sanitizeSearchTerm(longQuery).length, 100);
});

test("buildDataLayerPayload redacts email addresses inside string values", () => {
  const payload = buildDataLayerPayload(ANALYTICS_EVENTS.search, {
    search_term: "lookup bob@domain.org",
    result_count: 0,
    search_surface: "search_page",
  });
  assert.equal(payload.search_term, "lookup [redacted_email]");
  assert.equal(payload.result_count, 0);
});

test("formatTagsParam trims, joins, and respects GA4 100-char limit", () => {
  assert.equal(formatTagsParam([]), undefined);
  assert.equal(formatTagsParam(["  ", ""]), undefined);
  assert.equal(formatTagsParam([" AI ", "Go", "Rust"]), "AI,Go,Rust");

  const manyTags = Array.from({ length: 20 }, (_, i) => `engineering-tag-${i}`);
  const formatted = formatTagsParam(manyTags);
  assert.ok(formatted !== undefined);
  assert.ok(formatted.length <= 100);
  assert.ok(!formatted.endsWith(","));
});

test("normalizeNewsletterLocation maps all known banner IDs", () => {
  assert.equal(normalizeNewsletterLocation("newsletter"), "home_banner");
  assert.equal(normalizeNewsletterLocation("newsletter-dedicated"), "newsletter_page");
  assert.equal(normalizeNewsletterLocation("newsletter-about"), "about_page");
  assert.equal(normalizeNewsletterLocation("newsletter-categories"), "categories_page");
  assert.equal(
    normalizeNewsletterLocation("newsletter-article-ai-agents"),
    "article_banner"
  );
  assert.equal(
    normalizeNewsletterLocation("newsletter-cybersecurity"),
    "category_banner"
  );
  assert.equal(normalizeNewsletterLocation("custom"), "other_banner");
});

test("parseAnalyticsDataset parses approved events and rejects invalid/deferred ones", () => {
  assert.deepEqual(
    parseAnalyticsDataset({
      analyticsEvent: "category_click",
      analyticsCategorySlug: "artificial-intelligence",
      analyticsCategoryName: "Artificial Intelligence",
      analyticsLinkLocation: "header_nav",
    }),
    {
      event: "category_click",
      params: {
        category_slug: "artificial-intelligence",
        category_name: "Artificial Intelligence",
        link_location: "header_nav",
        click_action: "navigate",
      },
    }
  );

  assert.deepEqual(
    parseAnalyticsDataset({
      analyticsEvent: "author_click",
      analyticsAuthorId: "uuid-1",
      analyticsAuthorSlug: "mark",
      analyticsAuthorName: "Mark",
      analyticsArticleId: "art-1",
      analyticsArticleSlug: "hello",
      analyticsLinkLocation: "article_byline",
    }),
    {
      event: "author_click",
      params: {
        author_id: "uuid-1",
        author_slug: "mark",
        author_name: "Mark",
        article_id: "art-1",
        article_slug: "hello",
        link_location: "article_byline",
      },
    }
  );

  assert.deepEqual(
    parseAnalyticsDataset({
      analyticsEvent: "related_article_click",
      analyticsSourceArticleId: "art-1",
      analyticsSourceArticleSlug: "source-slug",
      analyticsTargetSlug: "target-slug",
      analyticsTargetCategorySlug: "open-source",
      analyticsTargetType: "live_blog",
      analyticsLinkLocation: "sidebar_live_blog",
      analyticsPosition: "2",
    }),
    {
      event: "related_article_click",
      params: {
        source_article_id: "art-1",
        source_article_slug: "source-slug",
        target_slug: "target-slug",
        target_category_slug: "open-source",
        target_type: "live_blog",
        link_location: "sidebar_live_blog",
        position: 2,
      },
    }
  );

  assert.deepEqual(
    parseAnalyticsDataset({
      analyticsEvent: "search_result_click",
      analyticsSearchTerm: "user@example.com go",
      analyticsTargetSlug: "go-ai-agent",
      analyticsTargetCategorySlug: "software-development",
      analyticsSearchSurface: "search_page",
      analyticsResultPosition: "3",
    }),
    {
      event: "search_result_click",
      params: {
        search_term: "[redacted_email] go",
        target_slug: "go-ai-agent",
        target_category_slug: "software-development",
        search_surface: "search_page",
        result_position: 3,
      },
    }
  );

  assert.deepEqual(
    parseAnalyticsDataset({
      analyticsEvent: "share_click",
      analyticsArticleId: "art-1",
      analyticsArticleSlug: "go-ai-agent",
      analyticsCategorySlug: "software-development",
      analyticsShareMethod: "linkedin",
      analyticsLinkLocation: "article_byline_bar",
    }),
    {
      event: "share_click",
      params: {
        article_id: "art-1",
        article_slug: "go-ai-agent",
        category_slug: "software-development",
        share_method: "linkedin",
        link_location: "article_byline_bar",
      },
    }
  );

  assert.deepEqual(
    parseAnalyticsDataset({
      analyticsEvent: "contact_click",
      analyticsContactDesk: "security",
      analyticsContactMethod: "mailto",
    }),
    {
      event: "contact_click",
      params: {
        contact_desk: "security",
        contact_method: "mailto",
      },
    }
  );

  assert.deepEqual(
    parseAnalyticsDataset({
      analyticsEvent: "social_click",
      analyticsSocialNetwork: "youtube",
      analyticsLinkLocation: "footer",
      analyticsLinkUrl: "https://www.youtube.com/@klientyora",
    }),
    {
      event: "social_click",
      params: {
        social_network: "youtube",
        link_location: "footer",
        author_id: undefined,
        author_slug: undefined,
        link_url: "https://www.youtube.com/@klientyora",
      },
    }
  );

  // Deferred / unapproved events must be rejected.
  assert.equal(parseAnalyticsDataset({ analyticsEvent: "tag_click" }), null);
  assert.equal(parseAnalyticsDataset({ analyticsEvent: "contact_submit" }), null);
  assert.equal(parseAnalyticsDataset({ analyticsEvent: "outbound_click" }), null);
  assert.equal(parseAnalyticsDataset({ analyticsEvent: "file_download" }), null);
  assert.equal(parseAnalyticsDataset({ analyticsEvent: "page_view" }), null);
  // Missing or invalid required fields must be rejected.
  assert.equal(
    parseAnalyticsDataset({ analyticsEvent: "contact_click", analyticsContactDesk: "sales" }),
    null
  );
  assert.equal(
    parseAnalyticsDataset({
      analyticsEvent: "search_result_click",
      analyticsSearchTerm: "ai",
      analyticsTargetSlug: "x",
      analyticsSearchSurface: "search_page",
      analyticsResultPosition: "0",
    }),
    null
  );
});

test("trackEvent is SSR-safe and pushes sanitized payloads to window.dataLayer", () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  try {
    delete (globalThis as { window?: unknown }).window;
    assert.equal(
      trackEvent(ANALYTICS_EVENTS.contactClick, {
        contact_desk: "partners",
        contact_method: "mailto",
      }),
      false
    );

    const mockWindow = { dataLayer: undefined as unknown[] | undefined };
    (globalThis as { window?: unknown }).window = mockWindow;

    assert.equal(
      trackEvent(ANALYTICS_EVENTS.scrollDepth, {
        article_id: "art-1",
        article_slug: "test-slug",
        category_slug: "artificial-intelligence",
        percent_scrolled: 75,
        reading_minutes: 6,
      }),
      true
    );

    assert.equal(mockWindow.dataLayer?.length, 1);
    const first = mockWindow.dataLayer?.[0] as Record<string, unknown>;
    assert.equal(first.event, "scroll_depth");
    assert.equal(first.percent_scrolled, 75);
    assert.equal(first.article_slug, "test-slug");
    assert.equal(first.search_term, undefined);
  } finally {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  }
});
