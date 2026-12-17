import type { Article } from "@/data/articles";

export type ArticleCardPreview = Pick<
  Article,
  | "slug"
  | "title"
  | "excerpt"
  | "categorySlug"
  | "subtopic"
  | "publishedAt"
  | "displayDate"
  | "readingTime"
  | "image"
  | "imageAlt"
>;

export function toArticleCardPreview(article: Article): ArticleCardPreview {
  return {
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    categorySlug: article.categorySlug,
    subtopic: article.subtopic,
    publishedAt: article.publishedAt,
    displayDate: article.displayDate,
    readingTime: article.readingTime,
    image: article.image,
    imageAlt: article.imageAlt,
  };
}
