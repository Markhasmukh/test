import type { Article } from "@/data/articles";
import type { CategorySlug } from "@/data/categories";
import type { ArticleDetail, ArticleSummary } from "./backend-api-types";
import { resolveCdnImageUrl } from "./media-url";

function displayDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
}

function readingTime(minutes: number | null): string {
  return minutes ? `${minutes} min read` : "";
}

export function toArticlePreview(item: ArticleSummary): Article {
  return {
    slug: item.slug, title: item.title, subtitle: item.subtitle, excerpt: item.excerpt,
    categorySlug: item.categorySlug as CategorySlug, subtopic: item.subtopic,
    authorId: item.authorSlug, authorName: item.authorName,
    authorAvatar: resolveCdnImageUrl(item.authorAvatar) || undefined, publishedAt: item.publishedAt,
    displayDate: displayDate(item.publishedAt), readingTime: readingTime(item.readingMinutes),
    readingMinutes: item.readingMinutes ?? 0, image: resolveCdnImageUrl(item.image), imageAlt: item.imageAlt ?? "",
    featuredInHero: item.isFeaturedHero, trendingRank: item.trendingRank as 1 | 2 | 3 | undefined,
    featuredInLatest: false, keyTakeaways: [], sections: [], sources: [], tags: [],
  };
}

export function toArticleDetail(item: ArticleDetail): Article {
  return {
    ...toArticlePreview(item),
    heroTitlePrefix: item.heroTitlePrefix ?? undefined,
    heroTitleHighlight: item.heroTitleHighlight ?? undefined,
    updatedAt: item.updatedAt,
    keyTakeaways: item.content.keyTakeaways,
    sections: item.content.sections,
    faqs: item.content.faqs,
    sources: item.content.sources,
    tags: item.content.tags,
  };
}
