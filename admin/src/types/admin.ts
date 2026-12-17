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
  | { id: string; type: "image"; src: string; alt: string; caption?: string }
  | { id: string; type: "codeBlock"; language: string; filename?: string; code: string }
  | { id: string; type: "table"; headers: string[]; rows: string[][] }
  | { id: string; type: "callout"; title: string; body: string };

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

export interface ArticleSeo {
  seoTitle: string;
  metaDescription: string;
  canonicalUrl: string;
  ogImage: string;
  noIndex: boolean;
}

export interface AdminArticle {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  excerpt: string;
  categorySlug: CategorySlug;
  subtopic: string;
  authorId: string;
  tags: string[];
  status: ArticleStatus;
  publishedAt: string; // YYYY-MM-DD
  publishTime: string; // HH:mm
  timezone: string;
  updatedAt: string; // ISO string
  readingMinutes: number;
  featured: boolean;
  featuredImage: string;
  featuredImageAlt: string;
  featuredImageCaption: string;
  views: number;
  keyTakeaways: string[];
  blocks: ArticleBlock[];
  faqs: ArticleFaq[];
  sources: ArticleSource[];
  seo: ArticleSeo;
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

export type MediaFormat = "PNG" | "JPG" | "WEBP" | "SVG";
export type MediaFolder = "articles" | "authors" | "categories" | "brand" | "uploads";

export interface AdminMediaItem {
  id: string;
  filename: string;
  url: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
  sizeBytes: number;
  sizeLabel: string;
  format: MediaFormat;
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

export interface TrafficPoint {
  label: string;
  pageViews: number;
  uniqueVisitors: number;
  sessions: number;
  publishedCount: number;
}
