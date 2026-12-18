import { z } from "zod";
import type {
  AdminArticle,
  ArticleEditorialBrief,
  ArticleOptimizationMeta,
  ArticleSeo,
  ArticleType,
  SearchIntent,
} from "@/types/admin";

export const ARTICLE_TYPE_OPTIONS: Array<{
  value: ArticleType;
  label: string;
  hint: string;
}> = [
  { value: "news", label: "News", hint: "Timely announcement or release coverage" },
  { value: "analysis", label: "Analysis", hint: "Deep architectural or market interpretation" },
  { value: "tutorial", label: "Tutorial", hint: "Hands-on engineering walkthrough" },
  { value: "how_to", label: "How-to Guide", hint: "Step-by-step operational workflow" },
  { value: "comparison", label: "Comparison", hint: "Side-by-side trade-off evaluation" },
  { value: "product_review", label: "Product Review", hint: "Independent benchmarked review" },
  { value: "research_report", label: "Research Report", hint: "Data study or primary investigation" },
  { value: "opinion", label: "Opinion", hint: "Informed perspective or essay" },
  { value: "explainer", label: "Explainer", hint: "Clear foundational concept guide" },
  { value: "case_study", label: "Case Study", hint: "Real implementation outcomes & lessons" },
];

export const SEARCH_INTENT_OPTIONS: Array<{
  value: SearchIntent;
  label: string;
  description: string;
}> = [
  {
    value: "informational",
    label: "Informational",
    description: "Reader wants clear explanations, architecture, or verified facts",
  },
  {
    value: "commercial",
    label: "Commercial Investigation",
    description: "Reader compares vendors, frameworks, pricing, or trade-offs",
  },
  {
    value: "navigational",
    label: "Navigational",
    description: "Reader seeks specific tooling docs, releases, or Klientyora coverage",
  },
  {
    value: "transactional",
    label: "Transactional / Action",
    description: "Reader wants immediate setup, templates, or newsletter/toolkit adoption",
  },
];

const flexibleUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(
    (val) =>
      val === "" ||
      val.startsWith("/") ||
      /^https?:\/\/[^\s]+$/i.test(val),
    "Enter a valid https:// URL or relative site path"
  );

export const editorialBriefSchema = z.object({
  workingHeadline: z.string().max(300),
  articleType: z.enum([
    "news",
    "analysis",
    "tutorial",
    "how_to",
    "comparison",
    "product_review",
    "research_report",
    "opinion",
    "explainer",
    "case_study",
  ]),
  primaryTopic: z.string().max(180),
  primaryKeyword: z.string().max(160),
  secondaryKeywords: z.array(z.string().max(100)).max(20),
  searchIntent: z.enum([
    "informational",
    "commercial",
    "navigational",
    "transactional",
  ]),
  targetAudience: z.string().max(300),
  targetGeography: z.string().max(160),
  readerProblem: z.string().max(1000),
  searchDemandNotes: z.string().max(1500),
  uniqueAngle: z.string().max(1000),
  uniqueValueProposition: z.string().max(1200),
  contentObjective: z.string().max(600),
  expectedReaderAction: z.string().max(400),
  competitorUrls: z.array(flexibleUrlSchema).max(12),
  supportingResearch: z.string().max(2500),
});

export const articleSeoExtendedSchema = z.object({
  seoTitle: z.string().max(200),
  metaDescription: z.string().max(500),
  canonicalUrl: flexibleUrlSchema,
  ogTitle: z.string().max(200).optional(),
  ogDescription: z.string().max(500).optional(),
  ogImage: flexibleUrlSchema,
  noIndex: z.boolean(),
  noFollow: z.boolean().optional(),
  schemaType: z
    .enum(["Article", "TechArticle", "NewsArticle", "AnalysisNewsArticle"])
    .optional(),
  sitemapEligible: z.boolean().optional(),
  internalLinks: z
    .array(
      z.object({
        id: z.string(),
        title: z.string().max(300),
        targetSlug: z.string().max(240),
        anchorText: z.string().max(200),
      })
    )
    .optional(),
  externalLinks: z
    .array(
      z.object({
        id: z.string(),
        title: z.string().max(300),
        publisher: z.string().max(200),
        url: flexibleUrlSchema,
        authorityNote: z.string().max(400),
      })
    )
    .optional(),
});

export const articleOptimizationSchema = z.object({
  aeo: z.object({
    primaryQuestion: z.string().max(350),
    featuredSnippetFormat: z.enum(["paragraph", "list", "table", "steps", "none"]),
    entityDefinitions: z
      .array(
        z.object({
          id: z.string(),
          term: z.string().max(140),
          definition: z.string().max(800),
        })
      )
      .max(25),
    stepByStepNotes: z.string().max(1200),
  }),
  geo: z.object({
    originalInsight: z.string().max(2000),
    verifiableClaims: z
      .array(
        z.object({
          id: z.string(),
          claim: z.string().max(600),
          evidenceSource: z.string().max(500),
          provenanceType: z.enum([
            "original_reporting",
            "primary_source",
            "secondary_commentary",
          ]),
          verificationStatus: z.enum(["verified", "needs_review", "unverified"]),
        })
      )
      .max(30),
    attributionNotes: z.string().max(1000),
    sourceReviewConfirmed: z.boolean(),
  }),
  aio: z.object({
    mainTopic: z.string().max(180),
    supportingTopics: z.array(z.string().max(120)).max(20),
    terminologyNotes: z.string().max(1000),
    machineReadableValidated: z.boolean(),
    duplicateCheckReviewed: z.boolean(),
  }),
  llmo: z.object({
    entityRelationships: z.string().max(1200),
    independenceNotes: z.string().max(1000),
    conciseSummary: z.string().max(1200),
    versionContext: z.string().max(400),
  }),
  sxo: z.object({
    mobileChecked: z.boolean(),
    performanceReviewed: z.boolean(),
    intentAlignmentReviewed: z.boolean(),
    hierarchyNotes: z.string().max(1000),
  }),
  cro: z.object({
    mode: z.enum(["none", "newsletter", "related_reading", "product_service", "custom"]),
    conversionObjective: z.string().max(400),
    primaryCtaLabel: z.string().max(120),
    primaryCtaUrl: flexibleUrlSchema,
    secondaryCtaLabel: z.string().max(120),
    secondaryCtaUrl: flexibleUrlSchema,
    ctaPlacement: z.enum(["inline_mid", "end_of_article", "sidebar", "none"]),
    includeNewsletterCta: z.boolean(),
    includeRelatedContentCta: z.boolean(),
    relatedArticleSlugs: z.array(z.string().max(240)).max(12),
    productServiceLinks: z
      .array(
        z.object({
          id: z.string(),
          label: z.string().max(160),
          url: flexibleUrlSchema,
        })
      )
      .max(8),
    measurementEventName: z.string().max(120),
  }),
  sem: z.object({
    planned: z.boolean(),
    campaignObjective: z.string().max(400),
    targetKeywordGroups: z.array(z.string().max(160)).max(15),
    adHeadlines: z.array(z.string().max(60)).max(8),
    adDescriptions: z.array(z.string().max(140)).max(6),
    landingPageAlignmentNotes: z.string().max(1000),
    conversionAction: z.string().max(200),
    utmCampaign: z.string().max(120),
    utmSource: z.string().max(80),
    utmMedium: z.string().max(80),
    geoTargeting: z.string().max(200),
  }),
});

export interface NormalizedAdminArticle extends AdminArticle {
  directAnswerSummary: string;
  lastUpdatedAt: string;
  seo: Required<ArticleSeo>;
  editorialBrief: ArticleEditorialBrief;
  optimization: ArticleOptimizationMeta;
  reviewAcknowledgements: string[];
}

export function createDefaultEditorialBrief(
  article: Partial<AdminArticle> = {}
): ArticleEditorialBrief {
  const title = article.title ?? "";
  const subtopic = article.subtopic ?? "";
  const excerpt = article.excerpt ?? "";
  return {
    workingHeadline: title,
    articleType: subtopic.toLowerCase().includes("report")
      ? "research_report"
      : "analysis",
    primaryTopic: subtopic || "Enterprise Technology",
    primaryKeyword: subtopic ? subtopic.toLowerCase() : "",
    secondaryKeywords: article.tags?.slice(0, 4) ?? [],
    searchIntent: "informational",
    targetAudience: "Staff software engineers, technical founders, and technology leaders",
    targetGeography: "Global (US, Europe, APAC)",
    readerProblem: excerpt || "",
    searchDemandNotes: "",
    uniqueAngle: "",
    uniqueValueProposition: "",
    contentObjective: "Educate practitioners with verifiable implementation evidence.",
    expectedReaderAction: "Apply technical patterns or follow related deep-dives.",
    competitorUrls: [],
    supportingResearch: "",
  };
}

export function createDefaultOptimizationMeta(
  article: Partial<AdminArticle> = {}
): ArticleOptimizationMeta {
  const title = article.title ?? "";
  const hasSources = (article.sources?.length ?? 0) > 0;
  const hasListsOrTables = (article.blocks ?? []).some(
    (b) => b.type === "table" || b.type === "unorderedList" || b.type === "orderedList"
  );
  return {
    aeo: {
      primaryQuestion: title ? `What should teams understand about ${article.subtopic || title}?` : "",
      featuredSnippetFormat: hasListsOrTables ? "list" : "paragraph",
      entityDefinitions: [],
      stepByStepNotes: "",
    },
    geo: {
      originalInsight: "",
      verifiableClaims: (article.sources ?? []).slice(0, 2).map((src, idx) => ({
        id: `clm-${src.id}-${idx}`,
        claim: src.title,
        evidenceSource: `${src.publisher || "Source"} (${src.url})`,
        provenanceType: "primary_source",
        verificationStatus: hasSources ? "verified" : "needs_review",
      })),
      attributionNotes: "Primary engineering documentation and cited industry research attributed inline.",
      sourceReviewConfirmed: hasSources,
    },
    aio: {
      mainTopic: article.subtopic || "Technology",
      supportingTopics: article.tags?.slice(0, 4) ?? [],
      terminologyNotes: "",
      machineReadableValidated: true,
      duplicateCheckReviewed: true,
    },
    llmo: {
      entityRelationships: "",
      independenceNotes: "Written to stand alone with explicit context, definitions, and citations.",
      conciseSummary: article.excerpt ?? "",
      versionContext: `Reviewed as of ${article.publishedAt || "2026-12-18"} editorial edition`,
    },
    sxo: {
      mobileChecked: false,
      performanceReviewed: false,
      intentAlignmentReviewed: Boolean(article.title && article.subtitle),
      hierarchyNotes: "",
    },
    cro: {
      mode: "newsletter",
      conversionObjective: "Grow weekly engineering briefing subscriptions without interrupting flow.",
      primaryCtaLabel: "Subscribe to Klientyora Weekly",
      primaryCtaUrl: "/newsletter",
      secondaryCtaLabel: "",
      secondaryCtaUrl: "",
      ctaPlacement: "end_of_article",
      includeNewsletterCta: true,
      includeRelatedContentCta: true,
      relatedArticleSlugs: [],
      productServiceLinks: [],
      measurementEventName: "article_newsletter_cta_click",
    },
    sem: {
      planned: false,
      campaignObjective: "",
      targetKeywordGroups: [],
      adHeadlines: [],
      adDescriptions: [],
      landingPageAlignmentNotes: "",
      conversionAction: "",
      utmCampaign: "",
      utmSource: "google",
      utmMedium: "cpc",
      geoTargeting: "United States, United Kingdom, Canada, Germany, India",
    },
  };
}

/** Ensures every stored or demo article hydrates cleanly with zero missing nested keys. */
export function normalizeArticleRecord(article: AdminArticle): NormalizedAdminArticle {
  const briefDefaults = createDefaultEditorialBrief(article);
  const optDefaults = createDefaultOptimizationMeta(article);

  const seo: Required<ArticleSeo> = {
    seoTitle: article.seo.seoTitle || article.title,
    metaDescription: article.seo.metaDescription || article.excerpt || article.subtitle,
    canonicalUrl:
      article.seo.canonicalUrl ||
      (article.slug ? `https://klientyora.com/articles/${article.slug}` : ""),
    ogTitle: article.seo.ogTitle ?? (article.seo.seoTitle || article.title),
    ogDescription:
      article.seo.ogDescription ?? (article.seo.metaDescription || article.excerpt),
    ogImage: article.seo.ogImage || article.featuredImage,
    noIndex: Boolean(article.seo.noIndex),
    noFollow: Boolean(article.seo.noFollow),
    schemaType:
      article.seo.schemaType ??
      (article.editorialBrief?.articleType === "news" ? "NewsArticle" : "TechArticle"),
    sitemapEligible:
      article.seo.sitemapEligible !== undefined
        ? article.seo.sitemapEligible
        : !article.seo.noIndex,
    internalLinks: article.seo.internalLinks ?? [],
    externalLinks: article.seo.externalLinks ?? [],
  };

  return {
    ...article,
    directAnswerSummary: article.directAnswerSummary ?? article.excerpt ?? "",
    lastUpdatedAt: article.lastUpdatedAt ?? article.publishedAt ?? "2026-12-18",
    seo,
    editorialBrief: {
      ...briefDefaults,
      ...article.editorialBrief,
    },
    optimization: {
      aeo: { ...optDefaults.aeo, ...article.optimization?.aeo },
      geo: { ...optDefaults.geo, ...article.optimization?.geo },
      aio: { ...optDefaults.aio, ...article.optimization?.aio },
      llmo: { ...optDefaults.llmo, ...article.optimization?.llmo },
      sxo: { ...optDefaults.sxo, ...article.optimization?.sxo },
      cro: { ...optDefaults.cro, ...article.optimization?.cro },
      sem: { ...optDefaults.sem, ...article.optimization?.sem },
    },
    reviewAcknowledgements: article.reviewAcknowledgements ?? [],
  };
}

/**
 * Serializes editor blocks into the exact backend `content` JSONB Schema v1
 * (`backend/src/schemas/content.ts`) without any JSX or React component identifiers.
 */
export function buildPublicContentJsonb(article: NormalizedAdminArticle) {
  const sections: Array<{
    id: string;
    heading: string;
    paragraphs: string[];
    bullets?: string[];
    codeBlock?: { language: string; filename?: string; code: string };
    table?: { headers: string[]; rows: string[][] };
    callout?: { title: string; body: string };
    alsoRead?: { mode: "manual" | "auto"; slug?: string; title?: string };
  }> = [];

  let current: (typeof sections)[number] | null = null;
  let hasCutAfterSection = false;

  const ensureSection = (fallbackHeading: string) => {
    if (!current) {
      current = {
        id: `sec-intro-${sections.length + 1}`,
        heading: fallbackHeading,
        paragraphs: [],
      };
      sections.push(current);
    }
    return current;
  };

  if (article.directAnswerSummary.trim()) {
    const intro = ensureSection("Direct Answer Summary");
    intro.paragraphs.push(article.directAnswerSummary.trim());
  }

  for (const blk of article.blocks) {
    if (blk.type === "h2" || blk.type === "h3") {
      hasCutAfterSection = false;
      current = {
        id: blk.id,
        heading: blk.text.trim() || "Untitled Section",
        paragraphs: [],
      };
      sections.push(current);
      continue;
    }

    if (blk.type === "alsoRead") {
      if (
        blk.mode === "manual" &&
        (!blk.articleTitle?.trim() || !blk.articleSlug?.trim())
      ) {
        continue;
      }
      const targetSec = ensureSection(
        hasCutAfterSection ? "" : article.title || "Overview"
      );
      targetSec.alsoRead =
        blk.mode === "auto"
          ? { mode: "auto" }
          : {
              mode: "manual",
              slug: blk.articleSlug!.trim(),
              title: blk.articleTitle!.trim(),
            };
      current = null;
      hasCutAfterSection = true;
      continue;
    }

    const sec = ensureSection(
      hasCutAfterSection ? "" : article.title || "Overview"
    );
    if (blk.type === "paragraph" && blk.text.trim()) {
      sec.paragraphs.push(blk.text.trim());
    } else if (blk.type === "blockquote" && blk.quote.trim()) {
      const attr = blk.attribution ? ` — ${blk.attribution}` : "";
      sec.paragraphs.push(`"${blk.quote.trim()}"${attr}`);
    } else if (blk.type === "unorderedList" || blk.type === "orderedList") {
      sec.bullets = [...(sec.bullets ?? []), ...blk.items.filter((i) => i.trim())];
    } else if (blk.type === "codeBlock") {
      sec.codeBlock = {
        language: blk.language,
        ...(blk.filename ? { filename: blk.filename } : {}),
        code: blk.code,
      };
    } else if (blk.type === "table") {
      sec.table = { headers: blk.headers, rows: blk.rows };
    } else if (blk.type === "callout") {
      sec.callout = { title: blk.title, body: blk.body };
    } else if (blk.type === "expertCommentary" && blk.quote.trim()) {
      sec.callout = {
        title: `Expert Commentary · ${blk.expertName}${blk.affiliation ? ` (${blk.affiliation})` : ""}`,
        body: `"${blk.quote.trim()}" — ${blk.expertRole}${blk.verificationNote ? ` [Source: ${blk.verificationNote}]` : ""}`,
      };
    } else if (blk.type === "caseStudy" && blk.context.trim()) {
      sec.callout = {
        title: `Case Study: ${blk.title || "Implementation"}`,
        body: `${blk.context.trim()} Outcome: ${blk.outcome.trim()}${blk.metrics ? ` (${blk.metrics})` : ""}`,
      };
    } else if (blk.type === "image" && blk.caption) {
      sec.paragraphs.push(`[Figure: ${blk.caption}]`);
    }
  }

  return {
    schemaVersion: 1 as const,
    keyTakeaways: article.keyTakeaways.filter((k) => k.trim()),
    sections,
    faqs: article.faqs
      .filter((f) => f.question.trim() && f.answer.trim())
      .map(({ question, answer }) => ({ question, answer })),
    sources: article.sources
      .filter((s) => s.title.trim() && s.url.trim())
      .map(({ title, publisher, url }) => ({ title, publisher, url })),
    tags: article.tags,
  };
}
