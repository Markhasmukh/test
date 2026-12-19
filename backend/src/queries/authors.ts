import { getPool } from "../db.ts";
import type { ArticleSummary, AuthorProfile, Page } from "../types.ts";
import { resolveDbImageUrl } from "./media-url.ts";

type AuthorRow = {
  id: string;
  slug: string;
  name: string;
  role: string;
  biography: string;
  avatar: string | null;
  expertise: string[];
  location: string | null;
  social_links: Record<string, string>;
  seo_title: string | null;
  seo_description: string | null;
};

function mapAuthor(row: AuthorRow): AuthorProfile {
  return {
    id: row.id, slug: row.slug, name: row.name, role: row.role,
    biography: row.biography, avatar: resolveDbImageUrl(row.avatar), expertise: row.expertise,
    location: row.location, socialLinks: row.social_links,
    seoTitle: row.seo_title, seoDescription: row.seo_description,
  };
}

const AUTHOR_COLUMNS = `id, slug, name, role, biography, avatar, expertise,
                        location, social_links, seo_title, seo_description`;

export async function getAuthorBySlug(slug: string): Promise<AuthorProfile | null> {
  const { rows } = await getPool().query<AuthorRow>(
    `SELECT ${AUTHOR_COLUMNS} FROM authors WHERE slug = $1 LIMIT 1`, [slug]
  );
  return rows[0] ? mapAuthor(rows[0]) : null;
}

export async function listAuthorArticles(slug: string, limit = 20, offset = 0): Promise<Page<ArticleSummary>> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 50);
  const safeOffset = Math.max(Math.trunc(offset), 0);
  const { rows } = await getPool().query(
    `SELECT a.slug, a.title, a.subtitle, a.excerpt, c.slug AS category_slug,
            c.name AS category_name, a.subtopic, au.slug AS author_slug,
            au.name AS author_name, au.avatar AS author_avatar, a.published_at,
            a.image, a.image_alt, a.reading_minutes, a.is_featured_hero, a.trending_rank
       FROM articles a JOIN authors au ON au.id = a.author_id
       JOIN categories c ON c.id = a.category_id
      WHERE au.slug = $1 AND a.status = 'published' AND a.published_at <= now()
      ORDER BY a.published_at DESC, a.id DESC LIMIT $2 OFFSET $3`,
    [slug, safeLimit + 1, safeOffset]
  );
  const hasMore = rows.length > safeLimit;
  const items = rows.slice(0, safeLimit).map((row) => ({
    slug: row.slug as string, title: row.title as string, subtitle: row.subtitle as string,
    excerpt: row.excerpt as string, categorySlug: row.category_slug as string,
    categoryName: row.category_name as string, subtopic: row.subtopic as string,
    authorSlug: row.author_slug as string, authorName: row.author_name as string,
    authorAvatar: resolveDbImageUrl(row.author_avatar as string | null),
    publishedAt: new Date(row.published_at as Date).toISOString(), image: resolveDbImageUrl(row.image as string | null),
    imageAlt: row.image_alt as string | null, readingMinutes: row.reading_minutes as number | null,
    isFeaturedHero: row.is_featured_hero as boolean, trendingRank: row.trending_rank as number | null,
  }));
  return { items, limit: safeLimit, offset: safeOffset, hasMore };
}

