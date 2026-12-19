export type CategorySlug =
  | "artificial-intelligence"
  | "software-development"
  | "open-source"
  | "startups-saas"
  | "cybersecurity"
  | "digital-business";

export type ArticleStatus =
  | "published"
  | "draft"
  | "scheduled"
  | "in_review"
  | "archived";

export type AuthorStatus = "active" | "guest" | "inactive";

export type ArticleBlock =
  | { id: string; type: "paragraph"; text: string }
  | { id: string; type: "h2"; text: string }
  | { id: string; type: "h3"; text: string }
  | { id: string; type: "blockquote"; quote: string; attribution?: string }
  | { id: string; type: "orderedList"; items: string[] }
  | { id: string; type: "unorderedList"; items: string[] }
  | {
      id: string;
      type: "image";
      src: string;
      alt: string;
      caption?: string;
      filename?: string;
      title?: string;
      description?: string;
    }
  | { id: string; type: "codeBlock"; language: string; filename?: string; code: string }
  | { id: string; type: "table"; headers: string[]; rows: string[][] }
  | { id: string; type: "callout"; title: string; body: string }
  | {
      id: string;
      type: "expertCommentary";
      quote: string;
      expertName: string;
      expertRole: string;
      affiliation: string;
      verificationNote: string;
    }
  | {
      id: string;
      type: "caseStudy";
      title: string;
      context: string;
      outcome: string;
      metrics?: string;
    }
  | {
      id: string;
      type: "alsoRead";
      mode: "manual" | "auto";
      articleSlug?: string;
      articleTitle?: string;
    };

export type ArticleType =
  | "news"
  | "analysis"
  | "tutorial"
  | "how_to"
  | "comparison"
  | "product_review"
  | "research_report"
  | "opinion"
  | "explainer"
  | "case_study";

export type SearchIntent =
  | "informational"
  | "commercial"
  | "navigational"
  | "transactional";

export interface ArticleInternalLink {
  id: string;
  title: string;
  targetSlug: string;
  anchorText: string;
}

export interface ArticleExternalLink {
  id: string;
  title: string;
  publisher: string;
  url: string;
  authorityNote: string;
}

export type ArticleSchemaType =
  | "Article"
  | "TechArticle"
  | "NewsArticle"
  | "AnalysisNewsArticle";

export interface ArticleSeo {
  seoTitle: string;
  metaDescription: string;
  canonicalUrl: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage: string;
  noIndex: boolean;
  noFollow?: boolean;
  schemaType?: ArticleSchemaType;
  sitemapEligible?: boolean;
  internalLinks?: ArticleInternalLink[];
  externalLinks?: ArticleExternalLink[];
}

export interface ArticleEditorialBrief {
  workingHeadline: string;
  articleType: ArticleType;
  primaryTopic: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  searchIntent: SearchIntent;
  targetAudience: string;
  targetGeography: string;
  readerProblem: string;
  searchDemandNotes: string;
  uniqueAngle: string;
  uniqueValueProposition: string;
  contentObjective: string;
  expectedReaderAction: string;
  competitorUrls: string[];
  supportingResearch: string;
}

export interface EntityDefinition {
  id: string;
  term: string;
  definition: string;
}

export interface VerifiableClaimItem {
  id: string;
  claim: string;
  evidenceSource: string;
  provenanceType: "original_reporting" | "primary_source" | "secondary_commentary";
  verificationStatus: "verified" | "needs_review" | "unverified";
}

export interface ArticleAeoMeta {
  primaryQuestion: string;
  featuredSnippetFormat: "paragraph" | "list" | "table" | "steps" | "none";
  entityDefinitions: EntityDefinition[];
  stepByStepNotes: string;
}

export interface ArticleGeoMeta {
  originalInsight: string;
  verifiableClaims: VerifiableClaimItem[];
  attributionNotes: string;
  sourceReviewConfirmed: boolean;
}

export interface ArticleAioMeta {
  mainTopic: string;
  supportingTopics: string[];
  terminologyNotes: string;
  machineReadableValidated: boolean;
  duplicateCheckReviewed: boolean;
}

export interface ArticleLlmoMeta {
  entityRelationships: string;
  independenceNotes: string;
  conciseSummary: string;
  versionContext: string;
}

export interface ArticleSxoMeta {
  mobileChecked: boolean;
  performanceReviewed: boolean;
  intentAlignmentReviewed: boolean;
  hierarchyNotes: string;
}

export type CroMode =
  | "none"
  | "newsletter"
  | "related_reading"
  | "product_service"
  | "custom";

export interface ArticleCroMeta {
  mode: CroMode;
  conversionObjective: string;
  primaryCtaLabel: string;
  primaryCtaUrl: string;
  secondaryCtaLabel: string;
  secondaryCtaUrl: string;
  ctaPlacement: "inline_mid" | "end_of_article" | "sidebar" | "none";
  includeNewsletterCta: boolean;
  includeRelatedContentCta: boolean;
  relatedArticleSlugs: string[];
  productServiceLinks: Array<{ id: string; label: string; url: string }>;
  measurementEventName: string;
}

export interface ArticleSemMeta {
  planned: boolean;
  campaignObjective: string;
  targetKeywordGroups: string[];
  adHeadlines: string[];
  adDescriptions: string[];
  landingPageAlignmentNotes: string;
  conversionAction: string;
  utmCampaign: string;
  utmSource: string;
  utmMedium: string;
  geoTargeting: string;
}

export interface ArticleOptimizationMeta {
  aeo: ArticleAeoMeta;
  geo: ArticleGeoMeta;
  aio: ArticleAioMeta;
  llmo: ArticleLlmoMeta;
  sxo: ArticleSxoMeta;
  cro: ArticleCroMeta;
  sem: ArticleSemMeta;
}

export type EditorStageKey =
  | "strategy"
  | "content"
  | "search_ai"
  | "experience_conversion"
  | "distribution_sem"
  | "review_publish";

export type OptimizationDiscipline =
  | "SEO"
  | "AEO"
  | "GEO"
  | "AIO"
  | "LLMO"
  | "SXO"
  | "CRO"
  | "SEM";

export type CheckStatus =
  | "complete"
  | "needs_attention"
  | "recommended"
  | "not_applicable";

export type CheckCategory = "technical" | "editorial" | "optional";

export interface AuditCheckItem {
  id: string;
  discipline: OptimizationDiscipline;
  category: CheckCategory;
  status: CheckStatus;
  label: string;
  whyItMatters: string;
  evidence: string;
  actionLabel: string;
  targetStage: EditorStageKey;
  targetSubTab?: string;
  requiredForPublish: boolean;
}

export interface DisciplineScorecard {
  discipline: OptimizationDiscipline;
  fullName: string;
  applicable: boolean;
  completeCount: number;
  attentionCount: number;
  recommendedCount: number;
  notApplicableCount: number;
  requiredTotal: number;
  requiredComplete: number;
  readinessPct: number | null;
  status: CheckStatus;
  items: AuditCheckItem[];
}

export interface StageStatusSummary {
  stage: EditorStageKey;
  completeCount: number;
  totalCount: number;
  hasAttention: boolean;
}

export interface ArticleAuditReport {
  liveMetrics: {
    wordCount: number;
    readingMinutes: number;
    paragraphCount: number;
    avgParagraphWords: number;
    h2Count: number;
    h3Count: number;
    questionHeadingCount: number;
    hasLists: boolean;
    hasOrderedSteps: boolean;
    hasTable: boolean;
    imageCount: number;
    imagesWithAltCount: number;
    internalLinkCount: number;
    externalLinkCount: number;
    faqCount: number;
    sourceCount: number;
    verifiedClaimCount: number;
    totalClaimCount: number;
    contentCompletenessPct: number;
  };
  technicalChecks: AuditCheckItem[];
  editorialChecks: AuditCheckItem[];
  optionalChecks: AuditCheckItem[];
  allItems: AuditCheckItem[];
  disciplines: Record<OptimizationDiscipline, DisciplineScorecard>;
  stageSummaries: Record<EditorStageKey, StageStatusSummary>;
  requiredReadyPct: number;
  technicalReadyPct: number;
  editorialReviewedPct: number;
  blockingErrors: string[];
  publishWarnings: Array<{ id: string; label: string; targetStage: EditorStageKey; targetSubTab?: string }>;
}

export interface ArticleFaq {
  id: string;
  question: string;
  answer: string;
}

export interface ArticleSource {
  id: string;
  title: string;
  publisher: string;
  url: string;
}

export interface AdminArticle {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  excerpt: string;
  directAnswerSummary?: string;
  categorySlug: CategorySlug;
  subtopic: string;
  authorId: string;
  tags: string[];
  status: ArticleStatus;
  publishedAt: string; // YYYY-MM-DD
  publishTime: string; // HH:mm
  timezone: string;
  updatedAt: string; // ISO string
  lastUpdatedAt?: string; // YYYY-MM-DD explicit editorial update date
  readingMinutes: number;
  featured: boolean;
  featuredImage: string;
  featuredImageAlt: string;
  featuredImageCaption: string;
  featuredImageFilename?: string;
  featuredImageTitle?: string;
  featuredImageDescription?: string;
  featuredImageCredit?: string;
  views: number;
  keyTakeaways: string[];
  blocks: ArticleBlock[];
  faqs: ArticleFaq[];
  sources: ArticleSource[];
  seo: ArticleSeo;
  editorialBrief?: ArticleEditorialBrief;
  optimization?: ArticleOptimizationMeta;
  reviewAcknowledgements?: string[];
}

export interface AdminAuthor {
  id: string;
  slug: string;
  name: string;
  role: string;
  avatar: string;
  bio: string;
  expertise: string[];
  topicsCovered: string[];
  location: string;
  status: AuthorStatus;
  socialLinks: {
    linkedin?: string;
    twitter?: string;
    github?: string;
    website?: string;
  };
  seoTitle: string;
  metaDescription: string;
  joinedAt: string;
}

export interface AdminCategory {
  slug: CategorySlug;
  name: string;
  shortName: string;
  navLabel: string;
  exploreCardLabel: string;
  tagline: string;
  description: string;
  editorialFocus: string;
  subtopics: string[];
  heroImage: string;
  exploreCardImage: string;
  accentHex: string;
  visible: boolean;
  seoTitle: string;
  metaDescription: string;
  updatedAt: string;
}

export interface AdminTag {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export type MediaFormat = "AVIF" | "PNG" | "JPG" | "WEBP" | "GIF" | "SVG";
export type MediaFolder = "articles" | "authors" | "categories" | "brand" | "uploads";
export type MediaEncodingMode = "visually_lossless" | "lossless" | "passthrough";
export type MediaEncodingPreference = "auto" | "visually_lossless" | "lossless";

export interface AdminMediaItem {
  id: string;
  filename: string;
  url: string;
  thumbnailUrl?: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
  sizeBytes: number;
  sizeLabel: string;
  format: MediaFormat;
  originalFormat?: string;
  originalSizeBytes?: number;
  encodingMode?: MediaEncodingMode | null;
  cdnUrl?: string | null;
  cdnConfigured?: boolean;
  storageSource?: "s3" | "catalog";
  folder: MediaFolder;
  uploadedAt: string;
  uploadedBy: string;
}

export interface HomepageHeroSlot {
  articleId: string;
  enabled: boolean;
}

export interface HomepageTrendingSlot {
  articleId: string;
  visible: boolean;
}

export interface HomepageCategorySectionSlot {
  slug: CategorySlug;
  title: string;
  enabled: boolean;
  count: number;
}

export interface HomepageConfig {
  heroItems: HomepageHeroSlot[];
  trendingItems: HomepageTrendingSlot[];
  latestSection: {
    title: string;
    count: number;
    showCategoryTabs: boolean;
  };
  exploreInDepth: {
    visible: boolean;
    heading: string;
    description: string;
    categoryOrder: CategorySlug[];
  };
  categorySections: HomepageCategorySectionSlot[];
  newsletterBanner: {
    enabled: boolean;
    headline: string;
    description: string;
    ctaLabel: string;
  };
}

export interface AdminLiveUpdate {
  id: string;
  title: string;
  body: string;
  timestamp: string; // ISO
  relatedArticleId?: string;
}

export interface AdminLiveBlog {
  id: string;
  slug: string;
  title: string;
  summary: string;
  categorySlug: CategorySlug;
  coverImage: string;
  coverImageAlt: string;
  status: "live" | "ended";
  startedAt: string;
  updates: AdminLiveUpdate[];
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  name: string;
  source: "newsletter_banner" | "article_sidebar" | "newsletter_page" | "footer";
  subscribedAt: string;
  status: "active" | "unsubscribed";
}

export type ActivityType =
  | "article_published"
  | "article_scheduled"
  | "draft_updated"
  | "author_added"
  | "category_updated"
  | "live_blog_updated"
  | "media_uploaded"
  | "homepage_updated"
  | "settings_updated";

export interface EditorialActivity {
  id: string;
  type: ActivityType;
  title: string;
  description: string;
  actorName: string;
  actorAvatar: string;
  timestamp: string;
  href?: string;
}

export interface SeoConfig {
  siteTitle: string;
  titleTemplate: string;
  metaDescription: string;
  canonicalBaseUrl: string;
  trailingSlash: boolean;
  defaultOgImage: string;
  defaultOgTitle: string;
  defaultOgDescription: string;
  twitterHandle: string;
  robotsAllowIndex: boolean;
  robotsAllowFollow: boolean;
  sitemapUrl: string;
  rssUrl: string;
  robotsTxtPreview: string;
  articleSeoTemplate: string;
  categorySeoTemplate: string;
  authorSeoTemplate: string;
  enableArticleJsonLd: boolean;
  enableFaqJsonLd: boolean;
}

export interface NavLinkItem {
  id: string;
  label: string;
  href: string;
  visible: boolean;
}

export interface SiteSettings {
  general: {
    siteName: string;
    tagline: string;
    description: string;
    timezone: string;
    dateFormat: string;
    contactEmail: string;
  };
  branding: {
    primaryColor: string;
    logoLight: string;
    logoDark: string;
    favicon: string;
    socialX: string;
    socialLinkedIn: string;
    socialGitHub: string;
    socialYouTube: string;
  };
  navigation: {
    headerLinks: NavLinkItem[];
    footerLinks: NavLinkItem[];
  };
  account: {
    name: string;
    email: string;
    role: string;
    avatar: string;
    location: string;
  };
  security: {
    twoFactorEnabled: boolean;
    sessionTimeoutMinutes: number;
    sessions: Array<{
      id: string;
      device: string;
      location: string;
      lastActive: string;
      current: boolean;
    }>;
    loginActivity: Array<{
      id: string;
      event: string;
      ip: string;
      location: string;
      timestamp: string;
      status: "success" | "blocked";
    }>;
  };
}

export type TeamRole =
  | "Admin"
  | "Managing Editor"
  | "Senior Editor"
  | "Author"
  | "SEO Strategist";

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  avatar: string;
  department: string;
  status: "active" | "invited";
  lastActive: string;
}

export interface PermissionMatrixItem {
  capability: string;
  description: string;
  roles: Record<TeamRole, boolean>;
}

export type DateRangeOption = "7d" | "30d" | "90d";

export type DashboardDatePreset = "today" | "yesterday" | "custom";

export interface TrafficPoint {
  label: string;
  pageViews: number;
  uniqueVisitors: number;
  sessions: number;
  publishedCount: number;
}
