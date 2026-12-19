export const ANALYTICS_EVENTS = {
  articleView: "article_view",
  articleEngagement: "article_engagement",
  scrollDepth: "scroll_depth",
  readingComplete: "reading_complete",
  categoryClick: "category_click",
  authorClick: "author_click",
  relatedArticleClick: "related_article_click",
  search: "search",
  searchResultClick: "search_result_click",
  shareClick: "share_click",
  newsletterSignup: "newsletter_signup",
  contactClick: "contact_click",
  socialClick: "social_click",
} as const;

export type AnalyticsEventName =
  (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

export type NewsletterLocation =
  | "home_banner"
  | "article_banner"
  | "category_banner"
  | "newsletter_page"
  | "about_page"
  | "categories_page"
  | "other_banner";

export type ArticleEngagementType =
  | "narration_play"
  | "narration_complete"
  | "bookmark_add"
  | "bookmark_remove"
  | "print"
  | "code_copy"
  | "active_time_30s"
  | "active_time_60s";

export type ScrollDepthThreshold = 25 | 50 | 75 | 90;

export type RelatedLinkLocation =
  | "also_read"
  | "editors_pick"
  | "you_may_like"
  | "more_to_read"
  | "sidebar_latest"
  | "sidebar_live_blog"
  | "related_reading"
  | "live_blog_linked_article";

export type ShareMethod = "native" | "x" | "linkedin" | "copy_link";

export type ContactDesk = "editorial" | "partners" | "security";

export interface AnalyticsEventMap {
  article_view: {
    article_id: string;
    article_slug: string;
    article_title: string;
    category_slug: string;
    category_id?: string;
    subtopic?: string;
    author_id?: string;
    author_slug: string;
    tags?: string;
    reading_minutes?: number;
    published_date?: string;
  };
  article_engagement: {
    article_id?: string;
    article_slug: string;
    category_slug?: string;
    engagement_type: ArticleEngagementType;
    code_language?: string;
    active_read_seconds?: number;
  };
  scroll_depth: {
    article_id: string;
    article_slug: string;
    category_slug?: string;
    percent_scrolled: ScrollDepthThreshold;
    reading_minutes?: number;
  };
  reading_complete: {
    article_id: string;
    article_slug: string;
    category_slug?: string;
    author_id?: string;
    author_slug?: string;
    reading_minutes?: number;
    active_read_seconds: number;
    completion_method: "scroll_and_time" | "narration_complete";
  };
  category_click: {
    category_slug: string;
    category_name?: string;
    link_location: string;
    click_action?: "navigate" | "filter_tab";
  };
  author_click: {
    author_id?: string;
    author_slug: string;
    author_name?: string;
    article_id?: string;
    article_slug?: string;
    link_location: "article_byline" | "article_bio";
  };
  related_article_click: {
    source_article_id?: string;
    source_article_slug?: string;
    target_slug: string;
    target_category_slug?: string;
    target_type: "article" | "live_blog";
    link_location: RelatedLinkLocation;
    position?: number;
  };
  search: {
    search_term: string;
    result_count: number;
    search_surface: "search_page" | "header_dropdown";
  };
  search_result_click: {
    search_term: string;
    target_slug: string;
    target_category_slug?: string;
    search_surface: "search_page" | "header_dropdown";
    result_position: number;
  };
  share_click: {
    article_id?: string;
    article_slug: string;
    category_slug?: string;
    share_method: ShareMethod;
    link_location: "article_byline_bar" | "reading_tools";
  };
  newsletter_signup: {
    form_location: NewsletterLocation;
    signup_status: "subscribed";
  };
  contact_click: {
    contact_desk: ContactDesk;
    contact_method: "mailto";
  };
  social_click: {
    social_network: string;
    link_location: "footer" | "author_profile";
    author_id?: string;
    author_slug?: string;
    link_url: string;
  };
}

/**
 * Every parameter key emitted by custom events. Reset to `undefined` on each
 * push so GTM's Data Layer v2 model never carries stale values from a previous
 * page or interaction across Next.js App Router client-side navigations.
 */
export const DATA_LAYER_PARAM_KEYS = [
  "article_id",
  "article_slug",
  "article_title",
  "category_slug",
  "category_id",
  "category_name",
  "subtopic",
  "author_id",
  "author_slug",
  "author_name",
  "tags",
  "reading_minutes",
  "published_date",
  "percent_scrolled",
  "engagement_type",
  "code_language",
  "active_read_seconds",
  "completion_method",
  "link_location",
  "click_action",
  "source_article_id",
  "source_article_slug",
  "target_slug",
  "target_category_slug",
  "target_type",
  "position",
  "search_term",
  "result_count",
  "search_surface",
  "result_position",
  "share_method",
  "form_location",
  "signup_status",
  "contact_desk",
  "contact_method",
  "social_network",
  "link_url",
] as const;

const BLOCKED_PII_KEYS = new Set([
  "email",
  "user_email",
  "subscriber_email",
  "phone",
  "phone_number",
  "first_name",
  "last_name",
  "full_name",
  "message",
  "message_body",
  "body",
  "password",
  "token",
  "address",
  "ip",
  "ip_address",
]);

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const MAX_STRING_PARAM_LENGTH = 100;

export const NARRATION_COMPLETE_EVENT = "klientyora:narration-complete";

export type DataLayerPayload = Record<string, unknown>;

declare global {
  interface Window {
    dataLayer?: DataLayerPayload[];
  }
}

export function sanitizeSearchTerm(raw: string): string {
  return raw
    .replace(EMAIL_PATTERN, "[redacted_email]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_STRING_PARAM_LENGTH);
}

export function formatTagsParam(tags: string[]): string | undefined {
  const cleaned = tags
    .map((tag) => tag.trim())
    .filter(Boolean);
  if (cleaned.length === 0) return undefined;

  let result = "";
  for (const tag of cleaned) {
    const candidate = result ? `${result},${tag}` : tag;
    if (candidate.length > MAX_STRING_PARAM_LENGTH) break;
    result = candidate;
  }
  return result || cleaned[0].slice(0, MAX_STRING_PARAM_LENGTH);
}

export function normalizeNewsletterLocation(id: string): NewsletterLocation {
  if (id === "newsletter") return "home_banner";
  if (id === "newsletter-dedicated") return "newsletter_page";
  if (id === "newsletter-about") return "about_page";
  if (id === "newsletter-categories") return "categories_page";
  if (id.startsWith("newsletter-article-")) return "article_banner";
  if (id.startsWith("newsletter-")) return "category_banner";
  return "other_banner";
}

function sanitizeValue(key: string, value: unknown): unknown {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "string") {
    if (key === "search_term") return sanitizeSearchTerm(value);
    return value.replace(EMAIL_PATTERN, "[redacted_email]").trim();
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === "boolean") {
    return value;
  }
  return undefined;
}

export function buildDataLayerPayload<K extends AnalyticsEventName>(
  event: K,
  params: AnalyticsEventMap[K]
): DataLayerPayload {
  const payload: DataLayerPayload = {};

  for (const key of DATA_LAYER_PARAM_KEYS) {
    payload[key] = undefined;
  }

  payload.event = event;

  for (const [key, rawValue] of Object.entries(params as Record<string, unknown>)) {
    if (BLOCKED_PII_KEYS.has(key.toLowerCase())) continue;
    if (!(DATA_LAYER_PARAM_KEYS as readonly string[]).includes(key)) continue;
    const sanitized = sanitizeValue(key, rawValue);
    if (sanitized !== undefined) {
      payload[key] = sanitized;
    }
  }

  return payload;
}

export function trackEvent<K extends AnalyticsEventName>(
  event: K,
  params: AnalyticsEventMap[K]
): boolean {
  if (typeof window === "undefined") return false;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(buildDataLayerPayload(event, params));
  return true;
}

function parsePositiveInt(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export type ParsedAnalyticsEvent = {
  [K in AnalyticsEventName]: { event: K; params: AnalyticsEventMap[K] };
}[AnalyticsEventName];

const RELATED_LOCATIONS = new Set<RelatedLinkLocation>([
  "also_read",
  "editors_pick",
  "you_may_like",
  "more_to_read",
  "sidebar_latest",
  "sidebar_live_blog",
  "related_reading",
  "live_blog_linked_article",
]);

const SHARE_METHODS = new Set<ShareMethod>(["native", "x", "linkedin", "copy_link"]);
const CONTACT_DESKS = new Set<ContactDesk>(["editorial", "partners", "security"]);

/**
 * Parses validated `data-analytics-*` attributes from a clicked DOM element
 * into a typed GA4 dataLayer event, keeping Server Components free of client JS.
 */
export function parseAnalyticsDataset(
  dataset: Record<string, string | undefined>
): ParsedAnalyticsEvent | null {
  const event = dataset.analyticsEvent;
  if (!event) return null;

  switch (event) {
    case ANALYTICS_EVENTS.categoryClick: {
      const categorySlug = dataset.analyticsCategorySlug;
      const linkLocation = dataset.analyticsLinkLocation;
      if (!categorySlug || !linkLocation) return null;
      return {
        event: ANALYTICS_EVENTS.categoryClick,
        params: {
          category_slug: categorySlug,
          category_name: dataset.analyticsCategoryName,
          link_location: linkLocation,
          click_action: dataset.analyticsClickAction === "filter_tab" ? "filter_tab" : "navigate",
        },
      };
    }

    case ANALYTICS_EVENTS.authorClick: {
      const authorSlug = dataset.analyticsAuthorSlug;
      const linkLocation = dataset.analyticsLinkLocation;
      if (
        !authorSlug ||
        (linkLocation !== "article_byline" && linkLocation !== "article_bio")
      ) {
        return null;
      }
      return {
        event: ANALYTICS_EVENTS.authorClick,
        params: {
          author_id: dataset.analyticsAuthorId,
          author_slug: authorSlug,
          author_name: dataset.analyticsAuthorName,
          article_id: dataset.analyticsArticleId,
          article_slug: dataset.analyticsArticleSlug,
          link_location: linkLocation,
        },
      };
    }

    case ANALYTICS_EVENTS.relatedArticleClick: {
      const targetSlug = dataset.analyticsTargetSlug;
      const linkLocation = dataset.analyticsLinkLocation as RelatedLinkLocation | undefined;
      if (!targetSlug || !linkLocation || !RELATED_LOCATIONS.has(linkLocation)) {
        return null;
      }
      return {
        event: ANALYTICS_EVENTS.relatedArticleClick,
        params: {
          source_article_id: dataset.analyticsSourceArticleId,
          source_article_slug: dataset.analyticsSourceArticleSlug,
          target_slug: targetSlug,
          target_category_slug: dataset.analyticsTargetCategorySlug,
          target_type: dataset.analyticsTargetType === "live_blog" ? "live_blog" : "article",
          link_location: linkLocation,
          position: parsePositiveInt(dataset.analyticsPosition),
        },
      };
    }

    case ANALYTICS_EVENTS.searchResultClick: {
      const searchTerm = dataset.analyticsSearchTerm;
      const targetSlug = dataset.analyticsTargetSlug;
      const resultPosition = parsePositiveInt(dataset.analyticsResultPosition);
      const searchSurface = dataset.analyticsSearchSurface;
      if (
        !searchTerm ||
        !targetSlug ||
        !resultPosition ||
        (searchSurface !== "search_page" && searchSurface !== "header_dropdown")
      ) {
        return null;
      }
      return {
        event: ANALYTICS_EVENTS.searchResultClick,
        params: {
          search_term: sanitizeSearchTerm(searchTerm),
          target_slug: targetSlug,
          target_category_slug: dataset.analyticsTargetCategorySlug,
          search_surface: searchSurface,
          result_position: resultPosition,
        },
      };
    }

    case ANALYTICS_EVENTS.shareClick: {
      const articleSlug = dataset.analyticsArticleSlug;
      const shareMethod = dataset.analyticsShareMethod as ShareMethod | undefined;
      const linkLocation = dataset.analyticsLinkLocation;
      if (
        !articleSlug ||
        !shareMethod ||
        !SHARE_METHODS.has(shareMethod) ||
        (linkLocation !== "article_byline_bar" && linkLocation !== "reading_tools")
      ) {
        return null;
      }
      return {
        event: ANALYTICS_EVENTS.shareClick,
        params: {
          article_id: dataset.analyticsArticleId,
          article_slug: articleSlug,
          category_slug: dataset.analyticsCategorySlug,
          share_method: shareMethod,
          link_location: linkLocation,
        },
      };
    }

    case ANALYTICS_EVENTS.contactClick: {
      const desk = dataset.analyticsContactDesk as ContactDesk | undefined;
      if (!desk || !CONTACT_DESKS.has(desk)) return null;
      return {
        event: ANALYTICS_EVENTS.contactClick,
        params: {
          contact_desk: desk,
          contact_method: "mailto",
        },
      };
    }

    case ANALYTICS_EVENTS.socialClick: {
      const socialNetwork = dataset.analyticsSocialNetwork;
      const linkLocation = dataset.analyticsLinkLocation;
      const linkUrl = dataset.analyticsLinkUrl;
      if (
        !socialNetwork ||
        !linkUrl ||
        (linkLocation !== "footer" && linkLocation !== "author_profile")
      ) {
        return null;
      }
      return {
        event: ANALYTICS_EVENTS.socialClick,
        params: {
          social_network: socialNetwork,
          link_location: linkLocation,
          author_id: dataset.analyticsAuthorId,
          author_slug: dataset.analyticsAuthorSlug,
          link_url: linkUrl,
        },
      };
    }

    default:
      return null;
  }
}
