import type { ArticleContent } from "./schemas/content";

export interface AuthorProfile {
  id: string;
  slug: string;
  name: string;
  role: string;
  biography: string;
  avatar: string | null;
  expertise: string[];
  location: string | null;
  socialLinks: Record<string, string>;
  seoTitle: string | null;
  seoDescription: string | null;
}

export interface ArticleSummary {
  slug: string;
  title: string;
  subtitle: string;
  excerpt: string;
  categorySlug: string;
  categoryName: string;
  subtopic: string;
  authorSlug: string;
  authorName: string;
  authorAvatar: string | null;
  publishedAt: string;
  image: string | null;
  imageAlt: string | null;
  readingMinutes: number | null;
  isFeaturedHero: boolean;
  trendingRank: number | null;
}

export interface ArticleDetail extends ArticleSummary {
  id: string;
  heroTitlePrefix: string | null;
  heroTitleHighlight: string | null;
  status: "draft" | "scheduled" | "published";
  updatedAt: string;
  seoTitle: string | null;
  seoDescription: string | null;
  canonicalUrl: string | null;
  ogImage: string | null;
  content: ArticleContent;
}

export interface CategoryRecord {
  id: string;
  slug: string;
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
  secondaryHex: string;
  badgeBgClass: string;
  badgeTextClass: string;
  softCardBgClass: string;
  softCardBorderClass: string;
  iconColorClass: string;
  textAccentClass: string;
  numberBadgeClass: string;
  heroGradientClass: string;
  exploreBorderGradient: string;
  metaTitle: string;
  metaDescription: string;
}

export interface Page<T> {
  items: T[];
  limit: number;
  offset: number;
  hasMore: boolean;
}
