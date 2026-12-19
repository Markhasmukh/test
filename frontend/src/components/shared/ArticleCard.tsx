import Image from "next/image";
import Link from "next/link";
import type { Article } from "@/data/articles";
import { getAuthorById } from "@/data/authors";
import { CategoryBadge } from "./CategoryBadge";

export interface ArticleCardTracking {
  event: "related_article_click" | "search_result_click";
  linkLocation?: "related_reading";
  sourceArticleId?: string;
  sourceArticleSlug?: string;
  searchTerm?: string;
  searchSurface?: "search_page";
  resultPosition?: number;
}

interface ArticleCardProps {
  article: Article;
  showExcerpt?: boolean;
  showAuthor?: boolean;
  tracking?: ArticleCardTracking;
}

export function ArticleCard({
  article,
  showExcerpt = true,
  showAuthor = true,
  tracking,
}: ArticleCardProps) {
  const fallbackAuthor = getAuthorById(article.authorId);
  const authorName = article.authorName ?? fallbackAuthor.name;
  const authorAvatar = article.authorAvatar ?? fallbackAuthor.avatar;
  const linkAnalytics = tracking
    ? tracking.event === "related_article_click"
      ? {
          "data-analytics-event": "related_article_click",
          "data-analytics-source-article-id": tracking.sourceArticleId,
          "data-analytics-source-article-slug": tracking.sourceArticleSlug,
          "data-analytics-target-slug": article.slug,
          "data-analytics-target-category-slug": article.categorySlug,
          "data-analytics-target-type": "article",
          "data-analytics-link-location": tracking.linkLocation ?? "related_reading",
          "data-analytics-position":
            tracking.resultPosition !== undefined
              ? String(tracking.resultPosition)
              : undefined,
        }
      : {
          "data-analytics-event": "search_result_click",
          "data-analytics-search-term": tracking.searchTerm,
          "data-analytics-target-slug": article.slug,
          "data-analytics-target-category-slug": article.categorySlug,
          "data-analytics-search-surface": tracking.searchSurface ?? "search_page",
          "data-analytics-result-position":
            tracking.resultPosition !== undefined
              ? String(tracking.resultPosition)
              : undefined,
        }
    : undefined;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border-2 border-ink bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover">
      <Link
        href={`/articles/${article.slug}`}
        className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900 block"
        {...linkAnalytics}
      >
        <Image
          src={article.image}
          alt={article.imageAlt}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 390px"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute bottom-3 left-3 z-10">
          <CategoryBadge categorySlug={article.categorySlug} useShortLabel />
        </div>
      </Link>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {article.subtopic}
          </p>
          <h3 className="mt-1.5 text-lg font-bold leading-snug text-slate-900 group-hover:text-crimson transition-colors">
            <Link href={`/articles/${article.slug}`} {...linkAnalytics}>
              {article.title}
            </Link>
          </h3>
          {showExcerpt && (
            <p className="mt-2 text-sm leading-relaxed text-slate-600 line-clamp-2">
              {article.excerpt}
            </p>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-ink/40 flex items-center justify-between text-xs text-slate-500">
          {showAuthor ? (
            <div className="flex items-center gap-2">
              <div className="relative flex h-6 w-6 items-center justify-center overflow-hidden rounded-full shrink-0 bg-slate-200 text-[9px] font-bold text-slate-600">
                {authorAvatar ? <Image src={authorAvatar} alt={authorName} fill sizes="24px" className="object-cover" /> : authorName.slice(0, 1).toUpperCase()}
              </div>
              <span className="font-semibold text-slate-800">{authorName}</span>
            </div>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <time dateTime={article.publishedAt}>{article.displayDate}</time>
            <span aria-hidden="true" className="text-slate-300">
              •
            </span>
            <span>{article.readingTime}</span>
          </div>
        </div>
      </div>
    </article>
  );
}
