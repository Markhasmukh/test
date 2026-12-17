import type { CategoryDefinition } from "@/data/categories";
import type { Article } from "@/data/articles";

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
  updatedAt: string;
  seoTitle: string | null;
  seoDescription: string | null;
  canonicalUrl: string | null;
  ogImage: string | null;
  content: {
    keyTakeaways: string[];
    sections: Article["sections"];
    faqs?: Article["faqs"];
    sources: Article["sources"];
    tags: string[];
  };
}

export interface BackendCategory extends CategoryDefinition {
  id: string;
}

export interface BackendAuthor {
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
