import { getPool } from "../db.ts";
import { resolveDbImageUrl } from "./media-url.ts";
type LiveBlog = {
  slug: string;
  title: string;
  summary: string;
  status: "live" | "ended";
  startedAt: string;
  image: string;
  imageAlt: string;
  categorySlug: string;
};

type LiveUpdate = {
  id: string;
  time: string;
  title?: string;
  body: string[];
  articleSlug?: string;
};

export interface LiveBlogSummary {
  slug: string;
  title: string;
  summary: string;
  categorySlug: string;
  status: "live" | "ended";
  startedAt: string;
  image: string | null;
  imageAlt: string | null;
  lastUpdatedAt: string | null;
}

export async function listRecentLiveBlogs(limit = 5): Promise<LiveBlogSummary[]> {
  const { rows } = await getPool().query(
    `SELECT b.slug, b.title, b.summary, c.slug AS category_slug, b.status,
            b.started_at, b.image, b.image_alt, MAX(u.happened_at) AS last_updated_at
       FROM live_blogs b
       JOIN categories c ON c.id = b.category_id
       LEFT JOIN live_blog_updates u ON u.live_blog_id = b.id
      GROUP BY b.id, c.slug
      ORDER BY MAX(u.happened_at) DESC NULLS LAST, b.started_at DESC
      LIMIT $1`,
    [Math.min(Math.max(Math.trunc(limit), 1), 10)]
  );
  return rows.map((row) => ({
    slug: row.slug as string,
    title: row.title as string,
    summary: row.summary as string,
    categorySlug: row.category_slug as string,
    status: row.status as "live" | "ended",
    startedAt: new Date(row.started_at as Date).toISOString(),
    image: resolveDbImageUrl(row.image as string | null),
    imageAlt: row.image_alt as string | null,
    lastUpdatedAt: row.last_updated_at ? new Date(row.last_updated_at as Date).toISOString() : null,
  }));
}

/** Most updates one live blog response returns (newest first). */
const MAX_LIVE_UPDATES = 200;

export async function getLiveBlogBySlug(slug: string): Promise<(LiveBlog & { categorySlug: string; updates: Array<LiveUpdate & { articleTitle?: string }> }) | null> {
  const { rows } = await getPool().query(
    `SELECT b.slug, b.title, b.summary, b.status, b.started_at AS started_at, b.image,
            b.image_alt, c.slug AS category_slug,
            COALESCE(latest.updates, '[]'::jsonb) AS updates
       FROM live_blogs b
       JOIN categories c ON c.id = b.category_id
       -- Only the newest updates, so a long-running feed can't produce a
       -- huge response. Uses live_blog_updates_recent_idx.
       LEFT JOIN LATERAL (
         SELECT jsonb_agg(jsonb_build_object(
                  'time', u.happened_at, 'title', u.title, 'body', u.body,
                  'articleSlug', a.slug, 'articleTitle', a.title, 'id', u.id
                ) ORDER BY u.happened_at DESC) AS updates
           FROM (
             SELECT * FROM live_blog_updates
              WHERE live_blog_id = b.id
              ORDER BY happened_at DESC, id DESC
              LIMIT $2
           ) u
           LEFT JOIN articles a ON a.id = u.article_id
             AND a.status = 'published' AND a.published_at <= now()
       ) latest ON true
      WHERE b.slug = $1
      LIMIT 1`, [slug, MAX_LIVE_UPDATES]
  );
  const row = rows[0];
  if (!row) return null;
  const updates = (row.updates as Array<LiveUpdate & { articleTitle?: string }>).map((update) => ({
    ...update,
    time: new Date(update.time).toISOString(),
  }));
  return {
    slug: row.slug as string, title: row.title as string, summary: row.summary as string,
    status: row.status as "live" | "ended",
    startedAt: new Date(row.started_at as Date).toISOString(),
    image: resolveDbImageUrl(row.image as string) ?? "", imageAlt: row.image_alt as string,
    categorySlug: row.category_slug as LiveBlog["categorySlug"], updates,
  };
}
