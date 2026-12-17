import "server-only";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import {
  getArticleBySlug, getFeaturedArticles, getHomeCategoryArticles, getHomeContent,
  getRelatedArticles, getSitemapArticles, listArticles,
} from "./queries/articles.ts";
import {
  getCategoryBySlug, listCategories, listCategoriesWithCounts, listCategoryArticles,
} from "./queries/categories.ts";
import { getAuthorBySlug, listAuthorArticles } from "./queries/authors.ts";
import { getLiveBlogBySlug, listRecentLiveBlogs } from "./queries/live-blogs.ts";

const MINUTE = 60;

export const getCachedHomeContent = unstable_cache(getHomeContent, ["home-content"], {
  revalidate: MINUTE, tags: ["homepage", "public-articles"],
});
export const getCachedHomeCategoryArticles = unstable_cache(getHomeCategoryArticles, ["home-category-articles"], {
  revalidate: MINUTE, tags: ["homepage", "public-articles"],
});
export const getCachedFeaturedArticles = unstable_cache(getFeaturedArticles, ["featured-articles"], {
  revalidate: MINUTE, tags: ["public-articles"],
});
export const getCachedArticleBySlug = unstable_cache(getArticleBySlug, ["article-by-slug"], {
  revalidate: MINUTE, tags: ["public-articles"],
});
export const getCachedRelatedArticles = unstable_cache(getRelatedArticles, ["related-articles"], {
  revalidate: MINUTE, tags: ["public-articles"],
});
export const getCachedArticles = unstable_cache(listArticles, ["article-list"], {
  revalidate: MINUTE, tags: ["public-articles"],
});
export const getCachedCategories = unstable_cache(listCategories, ["categories"], {
  revalidate: 3600, tags: ["categories"],
});
export const getCachedCategoriesWithCounts = unstable_cache(listCategoriesWithCounts, ["categories-with-counts"], {
  revalidate: MINUTE, tags: ["categories", "public-articles"],
});
export const getCachedCategoryBySlug = unstable_cache(getCategoryBySlug, ["category-by-slug"], {
  revalidate: 3600, tags: ["categories"],
});
export const getCachedCategoryArticles = unstable_cache(listCategoryArticles, ["category-articles"], {
  revalidate: MINUTE, tags: ["categories", "public-articles"],
});
export const getCachedAuthorBySlug = unstable_cache(getAuthorBySlug, ["author-by-slug"], {
  revalidate: 300, tags: ["authors"],
});
export const getCachedAuthorArticles = unstable_cache(listAuthorArticles, ["author-articles"], {
  revalidate: MINUTE, tags: ["authors", "public-articles"],
});
export const getCachedLiveBlogBySlug = unstable_cache(getLiveBlogBySlug, ["live-blog-by-slug"], {
  revalidate: 30, tags: ["live-blogs", "public-articles"],
});
export const getCachedRecentLiveBlogs = unstable_cache(listRecentLiveBlogs, ["recent-live-blogs"], {
  revalidate: 30, tags: ["live-blogs"],
});
export const getCachedSitemapArticles = unstable_cache(getSitemapArticles, ["sitemap-articles"], {
  revalidate: MINUTE, tags: ["public-articles"],
});

/** Call from an authorized future content write after its transaction commits. */
export function revalidatePublishedContent(input: {
  articleSlug?: string;
  categorySlug?: string;
  authorSlug?: string;
  liveBlogSlug?: string;
}) {
  revalidateTag("public-articles");
  revalidateTag("homepage");
  revalidateTag("categories");
  if (input.authorSlug) revalidateTag("authors");
  if (input.liveBlogSlug) revalidateTag("live-blogs");
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
  revalidatePath("/rss.xml");
  revalidatePath("/search");
  if (input.articleSlug) revalidatePath(`/articles/${input.articleSlug}`);
  if (input.categorySlug) revalidatePath(`/category/${input.categorySlug}`);
  if (input.authorSlug) revalidatePath(`/authors/${input.authorSlug}`);
  if (input.liveBlogSlug) revalidatePath(`/live/${input.liveBlogSlug}`);
}
