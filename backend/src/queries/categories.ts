import { getPool } from "../db.ts";
import type { CategoryRecord, ArticleSummary, Page } from "../types.ts";
import { resolveDbImageUrl } from "./media-url.ts";

type CategoryRow = {
  id: string;
  slug: string;
  name: string;
  short_name: string;
  nav_label: string;
  explore_card_label: string;
  tagline: string;
  description: string;
  editorial_focus: string;
  subtopics: string[];
  hero_image: string;
  explore_card_image: string;
  meta_title: string;
  meta_description: string;
  presentation: Record<string, string>;
};

function mapCategory(row: CategoryRow): CategoryRecord {
  return {
    id: row.id,
    slug: row.slug as CategoryRecord["slug"],
    name: row.name,
    shortName: row.short_name,
    navLabel: row.nav_label,
    exploreCardLabel: row.explore_card_label,
    tagline: row.tagline,
    description: row.description,
    editorialFocus: row.editorial_focus,
    subtopics: row.subtopics,
    heroImage: resolveDbImageUrl(row.hero_image) ?? row.hero_image,
    exploreCardImage: resolveDbImageUrl(row.explore_card_image) ?? row.explore_card_image,
    metaTitle: row.meta_title,
    metaDescription: row.meta_description,
    ...row.presentation,
  } as CategoryRecord;
}

export async function listCategories(): Promise<CategoryRecord[]> {
  const { rows } = await getPool().query<CategoryRow>(
    `SELECT id, slug, name, short_name, nav_label, explore_card_label,
            tagline, description, editorial_focus, subtopics, hero_image,
            explore_card_image, meta_title, meta_description, presentation
       FROM categories ORDER BY name ASC`
  );
  return rows.map(mapCategory);
}

export async function listCategoriesWithCounts(): Promise<Array<CategoryRecord & { articleCount: number }>> {
  const { rows } = await getPool().query<CategoryRow & { article_count: number }>(
    `SELECT c.id, c.slug, c.name, c.short_name, c.nav_label, c.explore_card_label,
            c.tagline, c.description, c.editorial_focus, c.subtopics, c.hero_image,
            c.explore_card_image, c.meta_title, c.meta_description, c.presentation,
            count(a.id)::int AS article_count
       FROM categories c
       LEFT JOIN articles a ON a.category_id = c.id
         AND a.status = 'published' AND a.published_at <= now()
      GROUP BY c.id ORDER BY c.name ASC`
  );
  return rows.map((row) => ({ ...mapCategory(row), articleCount: row.article_count }));
}

export async function getCategoryBySlug(slug: string): Promise<CategoryRecord | null> {
  const { rows } = await getPool().query<CategoryRow>(
    `SELECT id, slug, name, short_name, nav_label, explore_card_label,
            tagline, description, editorial_focus, subtopics, hero_image,
            explore_card_image, meta_title, meta_description, presentation
       FROM categories WHERE slug = $1 LIMIT 1`,
    [slug]
  );
  return rows[0] ? mapCategory(rows[0]) : null;
}

export async function listCategoryArticles(slug: string, options: {
  limit?: number; offset?: number; subtopic?: string;
} = {}): Promise<Page<ArticleSummary>> {
  const limit = Math.min(Math.max(Math.trunc(options.limit ?? 20), 1), 50);
  const offset = Math.max(Math.trunc(options.offset ?? 0), 0);
  const values: unknown[] = [slug];
  const topicFilter = options.subtopic ? `AND a.subtopic = $${values.push(options.subtopic)}` : "";
  values.push(limit + 1, offset);
  const { rows } = await getPool().query(
    `SELECT a.slug, a.title, a.subtitle, a.excerpt, c.slug AS category_slug,
            c.name AS category_name, a.subtopic, au.slug AS author_slug,
            au.name AS author_name, au.avatar AS author_avatar, a.published_at,
            a.image, a.image_alt, a.reading_minutes, a.is_featured_hero, a.trending_rank
       FROM articles a
       JOIN categories c ON c.id = a.category_id
       JOIN authors au ON au.id = a.author_id
      WHERE c.slug = $1 AND a.status = 'published' AND a.published_at <= now()
        ${topicFilter}
      ORDER BY a.published_at DESC, a.id DESC
      LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit).map((row) => ({
    slug: row.slug as string, title: row.title as string, subtitle: row.subtitle as string,
    excerpt: row.excerpt as string, categorySlug: row.category_slug as string,
    categoryName: row.category_name as string, subtopic: row.subtopic as string,
    authorSlug: row.author_slug as string, authorName: row.author_name as string,
    authorAvatar: resolveDbImageUrl(row.author_avatar as string | null),
    publishedAt: new Date(row.published_at as Date).toISOString(), image: resolveDbImageUrl(row.image as string | null),
    imageAlt: row.image_alt as string | null, readingMinutes: row.reading_minutes as number | null,
    isFeaturedHero: row.is_featured_hero as boolean, trendingRank: row.trending_rank as number | null,
  }));
  return { items, limit, offset, hasMore };
}

