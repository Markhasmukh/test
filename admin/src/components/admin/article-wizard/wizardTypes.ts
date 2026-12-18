import type {
  AdminArticle,
  ArticleBlock,
  ArticleEditorialBrief,
  ArticleFaq,
  ArticleOptimizationMeta,
  ArticleSchemaType,
  ArticleSeo,
  ArticleSource,
  ArticleStatus,
  CategorySlug,
} from "@/types/admin";
import {
  createDefaultEditorialBrief,
  createDefaultOptimizationMeta,
} from "@/schemas/articleOptimization";
import { estimateReadingMinutes, slugify } from "@/lib/utils";

export type WizardStepNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type StepVisualState = "completed" | "current" | "pending";

export interface WizardStepDefinition {
  number: WizardStepNumber;
  code: string;
  id: string;
  shortTitle: string;
  title: string;
  description: string;
}

export const WIZARD_STEPS: WizardStepDefinition[] = [
  {
    number: 1,
    code: "01",
    id: "select-category",
    shortTitle: "Select Category",
    title: "Select Category, Topic & Author",
    description:
      "Choose the publication category, dependent subtopic, and assigned Klientyora author before drafting.",
  },
  {
    number: 2,
    code: "02",
    id: "heading",
    shortTitle: "Heading",
    title: "Article Heading & URL Slug",
    description:
      "Define the primary H1 headline, editable URL slug, article standfirst description, and alternate heading.",
  },
  {
    number: 3,
    code: "03",
    id: "content",
    shortTitle: "Content",
    title: "Article Content Workspace",
    description:
      "Compose the complete long-form story using structured headings, paragraphs, lists, quotes, images, code, tables, and callouts.",
  },
  {
    number: 4,
    code: "04",
    id: "images",
    shortTitle: "Images",
    title: "Featured & Inline Images",
    description:
      "Upload or select the featured image, manage article inline images, and complete accessibility and image SEO metadata.",
  },
  {
    number: 5,
    code: "05",
    id: "summary-references",
    shortTitle: "Summary & References",
    title: "Executive Reader Summary & References",
    description:
      "Write the executive reader summary, direct answer summary, and cite authoritative primary sources.",
  },
  {
    number: 6,
    code: "06",
    id: "google-snippet",
    shortTitle: "Google Search Snippet",
    title: "Google Search Snippet & Canonical URL",
    description:
      "Configure the search title, meta description, linked URL slug, and canonical URL with a live Google SERP preview.",
  },
  {
    number: 7,
    code: "07",
    id: "tags-info",
    shortTitle: "Tags & Article Info",
    title: "Tags, Keywords, Takeaways & FAQs",
    description:
      "Assign article tags, target keywords, key takeaways for readers, and structured FAQ entries.",
  },
  {
    number: 8,
    code: "08",
    id: "technical-seo",
    shortTitle: "Technical SEO",
    title: "Technical SEO, Indexing & Social Metadata",
    description:
      "Configure sitemap inclusion, robots directives, Schema.org JSON-LD, Open Graph cards, canonical validation, and internal links.",
  },
  {
    number: 9,
    code: "09",
    id: "preview-publish",
    shortTitle: "Preview & Publish",
    title: "Preview & Publish Article",
    description:
      "Inspect the complete article in Desktop and Mobile public Klientyora layouts, then save as draft, schedule, or publish.",
  },
];

export interface ArticleDraftState {
  id?: string;
  categorySlug: CategorySlug | "";
  subtopic: string;
  authorId: string;
  title: string;
  slug: string;
  subtitle: string;
  excerpt: string;
  directAnswerSummary: string;
  tags: string[];
  status: ArticleStatus;
  publishedAt: string;
  publishTime: string;
  timezone: string;
  lastUpdatedAt: string;
  readingMinutes: number;
  featured: boolean;
  featuredImage: string;
  featuredImageAlt: string;
  featuredImageCaption: string;
  featuredImageFilename: string;
  featuredImageTitle: string;
  featuredImageDescription: string;
  featuredImageCredit: string;
  keyTakeaways: string[];
  blocks: ArticleBlock[];
  faqs: ArticleFaq[];
  sources: ArticleSource[];
  seo: Required<ArticleSeo>;
  editorialBrief: ArticleEditorialBrief;
  optimization: ArticleOptimizationMeta;
  reviewAcknowledgements: string[];
}

export function extractFilenameFromPath(src: string): string {
  if (!src || src.startsWith("data:")) return "";
  const clean = src.split("?")[0]?.split("#")[0] ?? "";
  return clean.split("/").pop() ?? "";
}

export function isValidHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function createBlankArticleDraft(): ArticleDraftState {
  const today = new Date().toISOString().slice(0, 10);
  const briefDefaults = createDefaultEditorialBrief({});
  const optDefaults = createDefaultOptimizationMeta({});

  return {
    categorySlug: "",
    subtopic: "",
    authorId: "",
    title: "",
    slug: "",
    subtitle: "",
    excerpt: "",
    directAnswerSummary: "",
    tags: [],
    status: "draft",
    publishedAt: today,
    publishTime: "09:00",
    timezone: "UTC",
    lastUpdatedAt: today,
    readingMinutes: 1,
    featured: false,
    featuredImage: "",
    featuredImageAlt: "",
    featuredImageCaption: "",
    featuredImageFilename: "",
    featuredImageTitle: "",
    featuredImageDescription: "",
    featuredImageCredit: "",
    keyTakeaways: [""],
    blocks: [
      {
        id: `blk-${Date.now().toString(36)}-1`,
        type: "h2",
        text: "",
      },
      {
        id: `blk-${Date.now().toString(36)}-2`,
        type: "paragraph",
        text: "",
      },
    ],
    faqs: [],
    sources: [],
    seo: {
      seoTitle: "",
      metaDescription: "",
      canonicalUrl: "",
      ogTitle: "",
      ogDescription: "",
      ogImage: "",
      noIndex: false,
      noFollow: false,
      schemaType: "TechArticle",
      sitemapEligible: true,
      internalLinks: [],
      externalLinks: [],
    },
    editorialBrief: {
      ...briefDefaults,
      primaryTopic: "",
      primaryKeyword: "",
      workingHeadline: "",
    },
    optimization: optDefaults,
    reviewAcknowledgements: [],
  };
}

export function articleToDraftState(article: AdminArticle): ArticleDraftState {
  const briefDefaults = createDefaultEditorialBrief(article);
  const optDefaults = createDefaultOptimizationMeta(article);
  const schemaType: ArticleSchemaType =
    article.seo.schemaType ??
    (article.editorialBrief?.articleType === "news" ? "NewsArticle" : "TechArticle");

  return {
    id: article.id,
    categorySlug: article.categorySlug,
    subtopic: article.subtopic,
    authorId: article.authorId,
    title: article.title,
    slug: article.slug,
    subtitle: article.subtitle,
    excerpt: article.excerpt,
    directAnswerSummary: article.directAnswerSummary ?? "",
    tags: [...article.tags],
    status: article.status,
    publishedAt: article.publishedAt,
    publishTime: article.publishTime || "09:00",
    timezone: article.timezone || "UTC",
    lastUpdatedAt: article.lastUpdatedAt ?? article.publishedAt,
    readingMinutes: article.readingMinutes || 1,
    featured: Boolean(article.featured),
    featuredImage: article.featuredImage,
    featuredImageAlt: article.featuredImageAlt,
    featuredImageCaption: article.featuredImageCaption,
    featuredImageFilename:
      article.featuredImageFilename ?? extractFilenameFromPath(article.featuredImage),
    featuredImageTitle: article.featuredImageTitle ?? "",
    featuredImageDescription: article.featuredImageDescription ?? "",
    featuredImageCredit: article.featuredImageCredit ?? "",
    keyTakeaways: article.keyTakeaways.length > 0 ? [...article.keyTakeaways] : [""],
    blocks: article.blocks.length > 0 ? structuredClone(article.blocks) : createBlankArticleDraft().blocks,
    faqs: structuredClone(article.faqs),
    sources: structuredClone(article.sources),
    seo: {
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
      schemaType,
      sitemapEligible:
        article.seo.sitemapEligible !== undefined
          ? article.seo.sitemapEligible
          : !article.seo.noIndex,
      internalLinks: structuredClone(article.seo.internalLinks ?? []),
      externalLinks: structuredClone(article.seo.externalLinks ?? []),
    },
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
    reviewAcknowledgements: [...(article.reviewAcknowledgements ?? [])],
  };
}

export function computeWordCountAndMinutes(blocks: ArticleBlock[]): {
  wordCount: number;
  readingMinutes: number;
} {
  let words = 0;
  for (const b of blocks) {
    let chunk = "";
    switch (b.type) {
      case "h2":
      case "h3":
      case "paragraph":
        chunk = b.text;
        break;
      case "blockquote":
        chunk = `${b.quote} ${b.attribution ?? ""}`;
        break;
      case "unorderedList":
      case "orderedList":
        chunk = b.items.join(" ");
        break;
      case "callout":
        chunk = `${b.title} ${b.body}`;
        break;
      case "table":
        chunk = `${b.headers.join(" ")} ${b.rows.flat().join(" ")}`;
        break;
      case "codeBlock":
        chunk = b.code;
        break;
      case "image":
        chunk = b.caption ?? "";
        break;
      case "expertCommentary":
        chunk = `${b.quote} ${b.expertName}`;
        break;
      case "caseStudy":
        chunk = `${b.title} ${b.context} ${b.outcome}`;
        break;
    }
    const tokens = chunk.trim().split(/\s+/).filter(Boolean);
    words += tokens.length;
  }
  return {
    wordCount: words,
    readingMinutes: estimateReadingMinutes(words),
  };
}

export function hasMeaningfulBodyContent(blocks: ArticleBlock[]): boolean {
  return blocks.some((b) => {
    switch (b.type) {
      case "h2":
      case "h3":
      case "paragraph":
        return b.text.trim().length > 0;
      case "blockquote":
        return b.quote.trim().length > 0;
      case "unorderedList":
      case "orderedList":
        return b.items.some((i) => i.trim().length > 0);
      case "image":
        return b.src.trim().length > 0;
      case "codeBlock":
        return b.code.trim().length > 0;
      case "table":
        return b.headers.some((h) => h.trim().length > 0);
      case "callout":
        return b.title.trim().length > 0 || b.body.trim().length > 0;
      case "expertCommentary":
        return b.quote.trim().length > 0;
      case "caseStudy":
        return b.context.trim().length > 0;
    }
  });
}

export function draftToPreviewArticle(
  draft: ArticleDraftState,
  fallbackCategory: CategorySlug = "artificial-intelligence"
): AdminArticle {
  const safeSlug = slugify(draft.slug || draft.title || "untitled-article");
  return {
    id: draft.id ?? "draft-preview",
    slug: safeSlug,
    title: draft.title || "Untitled Article",
    subtitle: draft.subtitle,
    excerpt: draft.excerpt,
    directAnswerSummary: draft.directAnswerSummary,
    categorySlug: (draft.categorySlug || fallbackCategory) as CategorySlug,
    subtopic: draft.subtopic,
    authorId: draft.authorId,
    tags: draft.tags,
    status: draft.status,
    publishedAt: draft.publishedAt,
    publishTime: draft.publishTime,
    timezone: draft.timezone,
    updatedAt: new Date().toISOString(),
    lastUpdatedAt: draft.lastUpdatedAt,
    readingMinutes: draft.readingMinutes,
    featured: draft.featured,
    featuredImage: draft.featuredImage,
    featuredImageAlt: draft.featuredImageAlt,
    featuredImageCaption: draft.featuredImageCaption,
    featuredImageFilename: draft.featuredImageFilename,
    featuredImageTitle: draft.featuredImageTitle,
    featuredImageDescription: draft.featuredImageDescription,
    featuredImageCredit: draft.featuredImageCredit,
    views: 0,
    keyTakeaways: draft.keyTakeaways.filter((k) => k.trim().length > 0),
    blocks: draft.blocks,
    faqs: draft.faqs.filter((f) => f.question.trim() || f.answer.trim()),
    sources: draft.sources.filter((s) => s.title.trim() || s.url.trim()),
    seo: {
      ...draft.seo,
      seoTitle: draft.seo.seoTitle || draft.title,
      metaDescription: draft.seo.metaDescription || draft.excerpt || draft.subtitle,
      canonicalUrl:
        draft.seo.canonicalUrl || `https://klientyora.com/articles/${safeSlug}`,
      ogTitle: draft.seo.ogTitle || draft.seo.seoTitle || draft.title,
      ogDescription:
        draft.seo.ogDescription ||
        draft.seo.metaDescription ||
        draft.excerpt ||
        draft.subtitle,
      ogImage: draft.seo.ogImage || draft.featuredImage,
    },
    editorialBrief: draft.editorialBrief,
    optimization: draft.optimization,
    reviewAcknowledgements: draft.reviewAcknowledgements,
  };
}

export function draftToSavePayload(
  draft: ArticleDraftState,
  targetStatus: ArticleStatus
): Omit<AdminArticle, "id" | "updatedAt" | "views"> {
  const safeTitle = draft.title.trim() || "Untitled Draft Article";
  const safeSlug = slugify(draft.slug || safeTitle) || `article-${Date.now().toString(36)}`;
  const { readingMinutes } = computeWordCountAndMinutes(draft.blocks);
  const canonicalUrl =
    draft.seo.canonicalUrl.trim() || `https://klientyora.com/articles/${safeSlug}`;

  return {
    slug: safeSlug,
    title: safeTitle,
    subtitle: draft.subtitle.trim(),
    excerpt: draft.excerpt.trim() || draft.subtitle.trim(),
    directAnswerSummary: draft.directAnswerSummary.trim(),
    categorySlug: (draft.categorySlug || "artificial-intelligence") as CategorySlug,
    subtopic: draft.subtopic.trim() || "General",
    authorId: draft.authorId || "mark",
    tags: draft.tags,
    status: targetStatus,
    publishedAt: draft.publishedAt,
    publishTime: draft.publishTime,
    timezone: draft.timezone,
    lastUpdatedAt: draft.lastUpdatedAt || draft.publishedAt,
    readingMinutes: Math.max(1, draft.readingMinutes || readingMinutes),
    featured: draft.featured,
    featuredImage: draft.featuredImage.trim(),
    featuredImageAlt: draft.featuredImageAlt.trim(),
    featuredImageCaption: draft.featuredImageCaption.trim(),
    featuredImageFilename: draft.featuredImageFilename.trim(),
    featuredImageTitle: draft.featuredImageTitle.trim(),
    featuredImageDescription: draft.featuredImageDescription.trim(),
    featuredImageCredit: draft.featuredImageCredit.trim(),
    keyTakeaways: draft.keyTakeaways.map((k) => k.trim()).filter(Boolean),
    blocks: draft.blocks,
    faqs: draft.faqs
      .filter((f) => f.question.trim() && f.answer.trim())
      .map((f) => ({
        id: f.id,
        question: f.question.trim(),
        answer: f.answer.trim(),
      })),
    sources: draft.sources
      .filter((s) => s.title.trim() && s.url.trim())
      .map((s) => ({
        id: s.id,
        title: s.title.trim(),
        publisher: s.publisher.trim() || "Reference",
        url: s.url.trim(),
      })),
    seo: {
      ...draft.seo,
      seoTitle: draft.seo.seoTitle.trim() || safeTitle,
      metaDescription:
        draft.seo.metaDescription.trim() ||
        draft.excerpt.trim() ||
        draft.subtitle.trim(),
      canonicalUrl,
      ogTitle: draft.seo.ogTitle.trim() || draft.seo.seoTitle.trim() || safeTitle,
      ogDescription:
        draft.seo.ogDescription.trim() ||
        draft.seo.metaDescription.trim() ||
        draft.excerpt.trim() ||
        draft.subtitle.trim(),
      ogImage: draft.seo.ogImage.trim() || draft.featuredImage.trim(),
    },
    editorialBrief: {
      ...draft.editorialBrief,
      primaryTopic: draft.subtopic || draft.editorialBrief.primaryTopic,
    },
    optimization: draft.optimization,
    reviewAcknowledgements: draft.reviewAcknowledgements,
  };
}

export function isStepDataComplete(
  step: WizardStepNumber,
  draft: ArticleDraftState,
  visitedSteps: Set<WizardStepNumber>,
  isEditMode: boolean
): boolean {
  switch (step) {
    case 1:
      return Boolean(draft.categorySlug && draft.subtopic && draft.authorId);
    case 2:
      return Boolean(
        draft.title.trim() && draft.slug.trim() && draft.subtitle.trim()
      );
    case 3:
      return hasMeaningfulBodyContent(draft.blocks);
    case 4:
      return Boolean(draft.featuredImage.trim() && draft.featuredImageAlt.trim());
    case 5:
      return Boolean(
        draft.excerpt.trim() && draft.directAnswerSummary.trim()
      );
    case 6:
      return Boolean(
        draft.seo.seoTitle.trim() &&
          draft.seo.metaDescription.trim() &&
          draft.slug.trim() &&
          isValidHttpUrl(draft.seo.canonicalUrl)
      );
    case 7:
      return Boolean(
        draft.tags.length > 0 &&
          draft.editorialBrief.primaryKeyword.trim() &&
          draft.keyTakeaways.some((k) => k.trim().length > 0)
      );
    case 8:
      return (
        (visitedSteps.has(8) || isEditMode) &&
        Boolean(draft.seo.schemaType) &&
        isValidHttpUrl(draft.seo.canonicalUrl)
      );
    case 9:
      return (
        isEditMode &&
        (draft.status === "published" || draft.status === "scheduled")
      );
  }
}

export function computeStepVisualState(
  step: WizardStepNumber,
  currentStep: WizardStepNumber,
  draft: ArticleDraftState,
  visitedSteps: Set<WizardStepNumber>,
  isEditMode: boolean
): StepVisualState {
  if (step === currentStep) return "current";
  if (isStepDataComplete(step, draft, visitedSteps, isEditMode)) {
    return "completed";
  }
  return "pending";
}

export function validateStepBeforeContinue(
  step: WizardStepNumber,
  draft: ArticleDraftState
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (step === 1) {
    if (!draft.categorySlug) errors.categorySlug = "Please select a category.";
    if (!draft.subtopic) errors.subtopic = "Please select a topic / subtopic.";
    if (!draft.authorId) errors.authorId = "Please select an author / writer.";
  } else if (step === 2) {
    if (!draft.title.trim()) errors.title = "Article Title (H1) is required.";
    if (!draft.slug.trim()) errors.slug = "URL Slug is required.";
    if (!draft.subtitle.trim()) {
      errors.subtitle = "Article Description is required.";
    }
  }
  return errors;
}

export interface PublishValidationIssue {
  step: WizardStepNumber;
  stepTitle: string;
  message: string;
}

export function validateArticleForPublish(
  draft: ArticleDraftState
): PublishValidationIssue[] {
  const issues: PublishValidationIssue[] = [];
  if (!draft.categorySlug || !draft.subtopic || !draft.authorId) {
    issues.push({
      step: 1,
      stepTitle: "01. Select Category",
      message: "Category, Topic / Subtopic, and Author / Writer are all required.",
    });
  }
  if (!draft.title.trim() || !draft.slug.trim() || !draft.subtitle.trim()) {
    issues.push({
      step: 2,
      stepTitle: "02. Heading",
      message: "Article Title (H1), URL Slug, and Article Description are required.",
    });
  }
  if (!hasMeaningfulBodyContent(draft.blocks)) {
    issues.push({
      step: 3,
      stepTitle: "03. Content",
      message: "Write article body content before publishing.",
    });
  }
  if (!draft.featuredImage.trim() || !draft.featuredImageAlt.trim()) {
    issues.push({
      step: 4,
      stepTitle: "04. Images",
      message: "Featured image and alt text are required.",
    });
  }
  if (!draft.excerpt.trim()) {
    issues.push({
      step: 5,
      stepTitle: "05. Summary & References",
      message: "Executive Reader Summary is required.",
    });
  }
  if (
    draft.seo.canonicalUrl.trim() &&
    !isValidHttpUrl(draft.seo.canonicalUrl)
  ) {
    issues.push({
      step: 6,
      stepTitle: "06. Google Search Snippet",
      message: "Canonical URL must be a valid https:// or http:// URL.",
    });
  }
  return issues;
}
