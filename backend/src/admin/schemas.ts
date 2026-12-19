import { z } from "zod";
import type { ArticleContent } from "../schemas/content.ts";

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugifyValue(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s_-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const articleStatusSchema = z.enum([
  "draft",
  "in_review",
  "scheduled",
  "published",
  "archived",
]);

export const authorStatusSchema = z.enum(["active", "guest", "inactive"]);
export const teamRoleSchema = z.enum([
  "Admin",
  "Managing Editor",
  "Senior Editor",
  "Author",
  "SEO Strategist",
]);

export const categorySlugSchema = z.string().regex(SLUG_REGEX).max(120);

const articleFieldsShape = {
  slug: z.string().trim().min(1).max(200),
  title: z.string().trim().min(1).max(500),
  subtitle: z.string().max(1000),
  excerpt: z.string().max(2000),
  directAnswerSummary: z.string().max(2000).optional(),
  categorySlug: categorySlugSchema,
  subtopic: z.string().trim().min(1).max(200),
  authorId: z.string().trim().min(1).max(200),
  tags: z.array(z.string().trim().min(1).max(100)).max(50),
  status: articleStatusSchema,
  publishedAt: z.string().trim().optional().nullable(),
  publishTime: z.string().trim().optional(),
  timezone: z.string().trim().max(64).optional(),
  lastUpdatedAt: z.string().trim().optional(),
  readingMinutes: z.coerce.number().int().min(1).max(240).optional().nullable(),
  featured: z.boolean(),
  trendingRank: z.coerce.number().int().min(1).max(3).optional().nullable(),
  featuredImage: z.string().trim().max(2048).optional().nullable(),
  featuredImageAlt: z.string().trim().max(500).optional().nullable(),
  featuredImageCaption: z.string().max(1000).optional(),
  featuredImageFilename: z.string().max(255).optional(),
  featuredImageTitle: z.string().max(500).optional(),
  featuredImageDescription: z.string().max(2000).optional(),
  featuredImageCredit: z.string().max(500).optional(),
  keyTakeaways: z.array(z.string()).max(30),
  blocks: z.array(z.record(z.string(), z.unknown())).max(500),
  faqs: z
    .array(
      z.object({
        id: z.string().optional(),
        question: z.string(),
        answer: z.string(),
      })
    )
    .max(50),
  sources: z
    .array(
      z.object({
        id: z.string().optional(),
        title: z.string(),
        publisher: z.string().default(""),
        url: z.string(),
      })
    )
    .max(100),
  seo: z.record(z.string(), z.unknown()),
  editorialBrief: z.record(z.string(), z.unknown()).optional(),
  optimization: z.record(z.string(), z.unknown()).optional(),
  reviewAcknowledgements: z.array(z.string()).optional(),
};

export const adminArticleInputSchema = z.object({
  ...articleFieldsShape,
  subtitle: articleFieldsShape.subtitle.default(""),
  excerpt: articleFieldsShape.excerpt.default(""),
  subtopic: articleFieldsShape.subtopic.default("General"),
  tags: articleFieldsShape.tags.default([]),
  status: articleFieldsShape.status.default("draft"),
  featured: articleFieldsShape.featured.default(false),
  keyTakeaways: articleFieldsShape.keyTakeaways.default([]),
  blocks: articleFieldsShape.blocks.default([]),
  faqs: articleFieldsShape.faqs.default([]),
  sources: articleFieldsShape.sources.default([]),
  seo: articleFieldsShape.seo.default({}),
});

export const adminArticlePatchSchema = z.object(articleFieldsShape).partial();

const authorFieldsShape = {
  slug: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(160),
  role: z.string().trim().min(1).max(200),
  avatar: z.string().trim().max(2048),
  bio: z.string().max(12000),
  expertise: z.array(z.string().trim().min(1).max(100)).max(40),
  topicsCovered: z.array(z.string().trim().min(1).max(100)).max(40),
  location: z.string().trim().max(160),
  status: authorStatusSchema,
  socialLinks: z.object({
    linkedin: z.string().optional(),
    twitter: z.string().optional(),
    github: z.string().optional(),
    website: z.string().optional(),
  }),
  seoTitle: z.string().trim().max(200),
  metaDescription: z.string().trim().max(500),
};

export const adminAuthorInputSchema = z.object({
  ...authorFieldsShape,
  avatar: authorFieldsShape.avatar.default(""),
  bio: authorFieldsShape.bio.default(""),
  expertise: authorFieldsShape.expertise.default([]),
  topicsCovered: authorFieldsShape.topicsCovered.default([]),
  location: authorFieldsShape.location.default(""),
  status: authorFieldsShape.status.default("active"),
  socialLinks: authorFieldsShape.socialLinks.default({}),
  seoTitle: authorFieldsShape.seoTitle.default(""),
  metaDescription: authorFieldsShape.metaDescription.default(""),
});

export const adminAuthorPatchSchema = z.object(authorFieldsShape).partial();

export const adminCategoryPatchSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  shortName: z.string().trim().min(1).max(100).optional(),
  navLabel: z.string().trim().min(1).max(100).optional(),
  exploreCardLabel: z.string().trim().min(1).max(120).optional(),
  tagline: z.string().trim().max(500).optional(),
  description: z.string().trim().max(4000).optional(),
  editorialFocus: z.string().trim().max(2000).optional(),
  subtopics: z.array(z.string().trim().min(1).max(100)).max(40).optional(),
  heroImage: z.string().trim().max(2048).optional(),
  exploreCardImage: z.string().trim().max(2048).optional(),
  accentHex: z.string().trim().regex(/^#[0-9a-fA-F]{3,8}$/).optional(),
  visible: z.boolean().optional(),
  seoTitle: z.string().trim().max(200).optional(),
  metaDescription: z.string().trim().max(500).optional(),
});

const tagFieldsShape = {
  name: z.string().trim().min(1).max(100),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(500),
};

export const adminTagInputSchema = z.object({
  ...tagFieldsShape,
  description: tagFieldsShape.description.default(""),
});

export const adminTagPatchSchema = z.object(tagFieldsShape).partial();

const liveBlogFieldsShape = {
  slug: z.string().trim().min(1).max(200),
  title: z.string().trim().min(1).max(500),
  summary: z.string().trim().max(2000),
  categorySlug: categorySlugSchema,
  coverImage: z.string().trim().min(1).max(2048),
  coverImageAlt: z.string().trim().min(1).max(500),
  status: z.enum(["live", "ended"]),
  startedAt: z.string().trim().optional(),
};

export const adminLiveBlogInputSchema = z.object({
  ...liveBlogFieldsShape,
  summary: liveBlogFieldsShape.summary.default(""),
  status: liveBlogFieldsShape.status.default("live"),
});

export const adminLiveBlogPatchSchema = z.object(liveBlogFieldsShape).partial();

export const adminLiveUpdateInputSchema = z.object({
  title: z.string().trim().min(1).max(500),
  body: z.string().trim().min(1).max(10000),
  timestamp: z.string().trim().optional(),
  relatedArticleId: z.string().trim().optional().nullable(),
});

export const adminLiveUpdatePatchSchema = adminLiveUpdateInputSchema.partial();

export const adminLiveReorderSchema = z.object({
  updateId: z.string().uuid(),
  direction: z.enum(["up", "down"]),
});

export const adminSubscriberInputSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  name: z.string().trim().max(160).default(""),
  source: z
    .enum(["newsletter_banner", "article_sidebar", "newsletter_page", "footer", "website"])
    .default("newsletter_page"),
  status: z.enum(["active", "unsubscribed"]).default("active"),
});

export const adminSubscriberPatchSchema = z.object({
  name: z.string().trim().max(160).optional(),
  source: z
    .enum(["newsletter_banner", "article_sidebar", "newsletter_page", "footer", "website"])
    .optional(),
  status: z.enum(["active", "unsubscribed"]).optional(),
});

export const adminTeamInputSchema = z.object({
  name: z.string().trim().min(1).max(160),
  email: z.string().trim().toLowerCase().email().max(254),
  role: teamRoleSchema.default("Author"),
  department: z.string().trim().max(120).default("Editorial"),
  avatar: z.string().trim().max(2048).default(""),
  status: z.enum(["active", "invited"]).default("invited"),
});

export const adminTeamPatchSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  role: teamRoleSchema.optional(),
  department: z.string().trim().max(120).optional(),
  status: z.enum(["active", "invited"]).optional(),
});

export const homepageConfigSchema = z.object({
  heroItems: z.array(z.object({ articleId: z.string().min(1), enabled: z.boolean() })),
  trendingItems: z.array(z.object({ articleId: z.string().min(1), visible: z.boolean() })),
  latestSection: z.object({
    title: z.string().trim().min(1).max(200),
    count: z.coerce.number().int().min(1).max(50),
    showCategoryTabs: z.boolean(),
  }),
  exploreInDepth: z.object({
    visible: z.boolean(),
    heading: z.string().trim().max(300),
    description: z.string().trim().max(1000),
    categoryOrder: z.array(categorySlugSchema),
  }),
  categorySections: z.array(
    z.object({
      slug: categorySlugSchema,
      title: z.string().trim().min(1).max(200),
      enabled: z.boolean(),
      count: z.coerce.number().int().min(1).max(12),
    })
  ),
  newsletterBanner: z.object({
    enabled: z.boolean(),
    headline: z.string().trim().max(300),
    description: z.string().trim().max(1000),
    ctaLabel: z.string().trim().max(80),
  }),
});

export const seoConfigSchema = z.record(z.string(), z.unknown());
export const siteSettingsSchema = z.record(z.string(), z.unknown());

/**
 * Converts rich admin ArticleBlock[] into the public schemaVersion: 1
 * ArticleContent shape consumed by frontend/.
 */
export function buildArticleContent(input: {
  blocks: Array<Record<string, unknown>>;
  keyTakeaways: string[];
  faqs: Array<{ question: string; answer: string }>;
  sources: Array<{ title: string; publisher?: string; url: string }>;
  tags: string[];
}): ArticleContent {
  type SectionDraft = {
    id: string;
    heading: string;
    paragraphs: string[];
    bullets?: string[];
    codeBlock?: { language: string; filename?: string; code: string };
    table?: { headers: string[]; rows: string[][] };
    callout?: { title: string; body: string };
    alsoRead?: { mode: "manual" | "auto"; slug?: string; title?: string };
  };

  const sections: SectionDraft[] = [];
  let current: SectionDraft | null = null;
  let seq = 0;

  const ensureSection = (): SectionDraft => {
    if (!current) {
      seq += 1;
      current = { id: `sec-${seq}`, heading: "", paragraphs: [] };
      sections.push(current);
    }
    return current;
  };

  for (const blk of input.blocks) {
    const type = String(blk.type ?? "");
    if (type === "h2" || type === "h3") {
      seq += 1;
      const heading = String(blk.text ?? "").trim();
      const id = slugifyValue(heading) || `sec-${seq}`;
      current = { id: `${id}-${seq}`, heading, paragraphs: [] };
      sections.push(current);
    } else if (type === "paragraph") {
      const text = String(blk.text ?? "").trim();
      if (text) ensureSection().paragraphs.push(text);
    } else if (type === "blockquote") {
      const quote = String(blk.quote ?? "").trim();
      const attr = String(blk.attribution ?? "").trim();
      if (quote) {
        ensureSection().paragraphs.push(attr ? `"${quote}" — ${attr}` : `"${quote}"`);
      }
    } else if (type === "unorderedList" || type === "orderedList") {
      const items = Array.isArray(blk.items)
        ? blk.items.map((x) => String(x).trim()).filter(Boolean)
        : [];
      if (items.length) {
        const sec = ensureSection();
        sec.bullets = [...(sec.bullets ?? []), ...items];
      }
    } else if (type === "codeBlock") {
      const code = String(blk.code ?? "");
      if (code) {
        ensureSection().codeBlock = {
          language: String(blk.language ?? "text").slice(0, 80),
          filename: typeof blk.filename === "string" && blk.filename ? blk.filename.slice(0, 255) : undefined,
          code,
        };
      }
    } else if (type === "table") {
      const headers = Array.isArray(blk.headers) ? blk.headers.map(String) : [];
      const rows = Array.isArray(blk.rows)
        ? blk.rows.map((r) => (Array.isArray(r) ? r.map(String) : []))
        : [];
      if (headers.length || rows.length) {
        ensureSection().table = { headers, rows };
      }
    } else if (type === "callout") {
      const title = String(blk.title ?? "").trim();
      const body = String(blk.body ?? "").trim();
      if (title || body) {
        ensureSection().callout = { title: title.slice(0, 500), body };
      }
    } else if (type === "caseStudy") {
      const title = String(blk.title ?? "").trim();
      const context = String(blk.context ?? "").trim();
      const outcome = String(blk.outcome ?? "").trim();
      const metrics = String(blk.metrics ?? "").trim();
      const body = [context, outcome, metrics].filter(Boolean).join(" ");
      if (title || body) {
        ensureSection().callout = { title: title.slice(0, 500) || "Case Study", body };
      }
    } else if (type === "expertCommentary") {
      const quote = String(blk.quote ?? "").trim();
      const expertName = String(blk.expertName ?? "").trim();
      const expertRole = String(blk.expertRole ?? "").trim();
      if (quote) {
        ensureSection().paragraphs.push(
          expertName ? `"${quote}" — ${expertName}${expertRole ? `, ${expertRole}` : ""}` : `"${quote}"`
        );
      }
    } else if (type === "alsoRead") {
      const mode = blk.mode === "manual" ? "manual" : "auto";
      ensureSection().alsoRead = {
        mode,
        slug: typeof blk.articleSlug === "string" && blk.articleSlug ? blk.articleSlug : undefined,
        title: typeof blk.articleTitle === "string" && blk.articleTitle ? blk.articleTitle : undefined,
      };
    }
  }

  const validSources = input.sources
    .map((s) => ({
      title: s.title.trim(),
      publisher: (s.publisher ?? "").trim(),
      url: s.url.trim(),
    }))
    .filter((s) => {
      if (!s.title || !s.url) return false;
      try {
        const u = new URL(s.url);
        return u.protocol === "https:" || u.protocol === "http:";
      } catch {
        return false;
      }
    });

  return {
    schemaVersion: 1,
    keyTakeaways: input.keyTakeaways.map((k) => k.trim()).filter(Boolean),
    sections,
    faqs: input.faqs.length
      ? input.faqs
          .map((f) => ({ question: f.question.trim(), answer: f.answer.trim() }))
          .filter((f) => f.question && f.answer)
      : undefined,
    sources: validSources,
    tags: input.tags.map((t) => slugifyValue(t)).filter(Boolean),
  };
}
