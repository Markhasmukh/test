import { getPool } from "../db.ts";
import { parseArticleContent } from "../schemas/content.ts";
import type { ArticleDetail, ArticleSummary, Page } from "../types.ts";
import { resolveDbImageUrl } from "./media-url.ts";

type ArticleRow = {
  id: string;
  slug: string;
  title: string;
  hero_title_prefix: string | null;
  hero_title_highlight: string | null;
  subtitle: string;
  excerpt: string;
  category_slug: string;
  category_name: string;
  subtopic: string;
  author_slug: string;
  author_name: string;
  author_avatar: string | null;
  status: "draft" | "scheduled" | "published";
  published_at: Date | string;
  updated_at: Date | string;
  image: string | null;
  image_alt: string | null;
  reading_minutes: number | null;
  is_featured_hero: boolean;
  trending_rank: number | null;
  seo_title: string | null;
  seo_description: string | null;
  canonical_url: string | null;
  og_image: string | null;
  content?: unknown;
};

const SUMMARY_COLUMNS = `a.slug, a.title, a.subtitle, a.excerpt, c.slug AS category_slug,
 c.name AS category_name, a.subtopic, au.slug AS author_slug, au.name AS author_name,
 au.avatar AS author_avatar, a.published_at, a.image, a.image_alt, a.reading_minutes,
 a.is_featured_hero, a.trending_rank`;
const JOIN = `FROM articles a JOIN categories c ON c.id = a.category_id
               JOIN authors au ON au.id = a.author_id`;
const PUBLIC = `a.status = 'published' AND a.published_at <= now()`;

function mapSummary(row: ArticleRow): ArticleSummary {
  return {
    slug: row.slug, title: row.title, subtitle: row.subtitle, excerpt: row.excerpt,
    categorySlug: row.category_slug, categoryName: row.category_name, subtopic: row.subtopic,
    authorSlug: row.author_slug, authorName: row.author_name, authorAvatar: resolveDbImageUrl(row.author_avatar),
    publishedAt: new Date(row.published_at).toISOString(), image: resolveDbImageUrl(row.image), imageAlt: row.image_alt,
    readingMinutes: row.reading_minutes, isFeaturedHero: row.is_featured_hero,
    trendingRank: row.trending_rank,
  };
}

function mapDetail(row: ArticleRow): ArticleDetail {
  return {
    ...mapSummary(row), id: row.id, heroTitlePrefix: row.hero_title_prefix,
    heroTitleHighlight: row.hero_title_highlight, status: row.status,
    updatedAt: new Date(row.updated_at).toISOString(), seoTitle: row.seo_title,
    seoDescription: row.seo_description, canonicalUrl: row.canonical_url,
    ogImage: resolveDbImageUrl(row.og_image), content: parseArticleContent(row.content, row.slug),
  };
}

export async function listArticles(options: {
  limit?: number; offset?: number; category?: string; subtopic?: string; tag?: string;
  excludeFeatured?: boolean; excludeSlug?: string;
} = {}): Promise<Page<ArticleSummary>> {
  const limit = Math.min(Math.max(Math.trunc(options.limit ?? 20), 1), 50);
  const offset = Math.max(Math.trunc(options.offset ?? 0), 0);
  const values: unknown[] = [];
  const filters = [PUBLIC];
  if (options.category) {
    values.push(options.category);
    filters.push(`c.slug = $${values.length}`);
  }
  if (options.subtopic) {
    values.push(options.subtopic);
    filters.push(`a.subtopic = $${values.length}`);
  }
  if (options.excludeFeatured) filters.push("a.is_featured_hero = false");
  if (options.excludeSlug) {
    values.push(options.excludeSlug);
    filters.push(`a.slug <> $${values.length}`);
  }
  if (options.tag) {
    values.push(options.tag);
    filters.push(`EXISTS (SELECT 1 FROM article_tags at JOIN tags t ON t.id = at.tag_id WHERE at.article_id = a.id AND t.slug = $${values.length})`);
  }
  values.push(limit + 1, offset);
  const { rows } = await getPool().query<ArticleRow>(
    `SELECT ${SUMMARY_COLUMNS} ${JOIN} WHERE ${filters.join(" AND ")}
     ORDER BY a.published_at DESC, a.id DESC LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );
  const hasMore = rows.length > limit;
  return { items: rows.slice(0, limit).map(mapSummary), limit, offset, hasMore };
}

export async function getArticleBySlug(slug: string): Promise<ArticleDetail | null> {
  const { rows } = await getPool().query<ArticleRow>(
    `SELECT a.id, ${SUMMARY_COLUMNS}, a.hero_title_prefix, a.hero_title_highlight,
       a.status, a.updated_at, a.seo_title, a.seo_description, a.canonical_url,
       a.og_image, a.content ${JOIN}
     WHERE a.slug = $1 AND ${PUBLIC} LIMIT 1`, [slug]
  );
  return rows[0] ? mapDetail(rows[0]) : null;
}

export async function getFeaturedArticles(limit = 5): Promise<ArticleSummary[]> {
  const { rows } = await getPool().query<ArticleRow>(
    `SELECT ${SUMMARY_COLUMNS} ${JOIN}
      WHERE ${PUBLIC} AND a.is_featured_hero = true
      ORDER BY a.published_at DESC, a.id DESC LIMIT $1`,
    [Math.min(Math.max(Math.trunc(limit), 1), 10)]
  );
  return rows.map(mapSummary);
}

export async function getTrendingArticles(limit = 3): Promise<ArticleSummary[]> {
  const { rows } = await getPool().query<ArticleRow>(
    `SELECT ${SUMMARY_COLUMNS} ${JOIN}
      WHERE ${PUBLIC} AND a.trending_rank IS NOT NULL
      ORDER BY a.trending_rank ASC, a.published_at DESC LIMIT $1`,
    [Math.min(Math.max(Math.trunc(limit), 1), 10)]
  );
  return rows.map(mapSummary);
}

export async function getRelatedArticles(slug: string, limit = 3): Promise<ArticleSummary[]> {
  const { rows } = await getPool().query<ArticleRow>(
    `SELECT ${SUMMARY_COLUMNS}
       FROM articles current
       JOIN articles a ON a.id <> current.id
       JOIN categories c ON c.id = a.category_id
       JOIN authors au ON au.id = a.author_id
      WHERE current.slug = $1 AND ${PUBLIC}
      ORDER BY (a.category_id = current.category_id) DESC, a.published_at DESC, a.id DESC
      LIMIT $2`,
    [slug, Math.min(Math.max(Math.trunc(limit), 1), 40)]
  );
  return rows.map(mapSummary);
}

export async function searchArticles(options: {
  query: string; limit?: number; offset?: number; category?: string; tag?: string;
}): Promise<Page<ArticleSummary>> {
  const query = options.query.trim();
  if (!query) return listArticles(options);
  const limit = Math.min(Math.max(Math.trunc(options.limit ?? 20), 1), 50);
  const offset = Math.max(Math.trunc(options.offset ?? 0), 0);
  const values: unknown[] = [query];
  const filters = [PUBLIC, `a.search_document @@ websearch_to_tsquery('english', $1)`];
  if (options.category) {
    values.push(options.category);
    filters.push(`c.slug = $${values.length}`);
  }
  if (options.tag) {
    values.push(options.tag);
    filters.push(`EXISTS (SELECT 1 FROM article_tags at JOIN tags t ON t.id = at.tag_id WHERE at.article_id = a.id AND t.slug = $${values.length})`);
  }
  values.push(limit + 1, offset);
  const { rows } = await getPool().query<ArticleRow>(
    `SELECT ${SUMMARY_COLUMNS} ${JOIN} WHERE ${filters.join(" AND ")}
     ORDER BY ts_rank(a.search_document, websearch_to_tsquery('english', $1)) DESC,
              a.published_at DESC, a.id DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );
  const hasMore = rows.length > limit;
  return { items: rows.slice(0, limit).map(mapSummary), limit, offset, hasMore };
}

export async function getHomeContent() {
  const [featured, trending, latest] = await Promise.all([
    getFeaturedArticles(5), getTrendingArticles(3), listArticles({ limit: 50, excludeFeatured: true }),
  ]);
  return { featured, trending, latest: latest.items };
}

export async function getHomeCategoryArticles(perCategory = 5): Promise<Record<string, ArticleSummary[]>> {
  const limit = Math.min(Math.max(Math.trunc(perCategory), 1), 8);
  const { rows } = await getPool().query<ArticleRow>(
    `SELECT slug, title, subtitle, excerpt, category_slug, category_name, subtopic,
            author_slug, author_name, author_avatar, published_at, image, image_alt,
            reading_minutes, is_featured_hero, trending_rank
       FROM (
         SELECT ${SUMMARY_COLUMNS},
                row_number() OVER (PARTITION BY a.category_id ORDER BY a.published_at DESC, a.id DESC) AS position
           ${JOIN}
          WHERE ${PUBLIC}
       ) ranked
      WHERE position <= $1
      ORDER BY published_at DESC, slug ASC`,
    [limit]
  );
  return rows.reduce<Record<string, ArticleSummary[]>>((groups, row) => {
    const article = mapSummary(row);
    (groups[article.categorySlug] ??= []).push(article);
    return groups;
  }, {});
}

export async function getSitemapArticles(): Promise<Array<{ slug: string; updatedAt: string }>> {
  const { rows } = await getPool().query<{ slug: string; updated_at: Date }>(
    `SELECT slug, coalesce(updated_at, published_at) AS updated_at
       FROM articles a WHERE ${PUBLIC} ORDER BY published_at DESC`
  );
  return rows.map((row) => ({ slug: row.slug, updatedAt: row.updated_at.toISOString() }));
}

