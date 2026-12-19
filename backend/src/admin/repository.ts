import "server-only";
import type { Pool, PoolClient } from "pg";
import { getPool } from "../db.ts";
import { revalidatePublishedContent } from "../cache.ts";
import {
  DEFAULT_HOMEPAGE_CONFIG,
  DEFAULT_SEO_CONFIG,
  DEFAULT_SITE_SETTINGS,
} from "./defaults.ts";
import { AdminApiError } from "./http.ts";
import {
  buildArticleContent,
  slugifyValue,
  SLUG_REGEX,
  type adminArticleInputSchema,
  type adminArticlePatchSchema,
  type adminAuthorInputSchema,
  type adminAuthorPatchSchema,
  type adminCategoryPatchSchema,
  type adminLiveBlogInputSchema,
  type adminLiveBlogPatchSchema,
  type adminLiveUpdateInputSchema,
  type adminLiveUpdatePatchSchema,
  type adminSubscriberInputSchema,
  type adminSubscriberPatchSchema,
  type adminTagInputSchema,
  type adminTagPatchSchema,
  type adminTeamInputSchema,
  type adminTeamPatchSchema,
  type homepageConfigSchema,
} from "./schemas.ts";
import type { z } from "zod";

type DbClient = Pool | PoolClient;

type ArticleInput = z.infer<typeof adminArticleInputSchema>;
type ArticlePatch = z.infer<typeof adminArticlePatchSchema>;
type AuthorInput = z.infer<typeof adminAuthorInputSchema>;
type AuthorPatch = z.infer<typeof adminAuthorPatchSchema>;
type CategoryPatch = z.infer<typeof adminCategoryPatchSchema>;
type TagInput = z.infer<typeof adminTagInputSchema>;
type TagPatch = z.infer<typeof adminTagPatchSchema>;
type LiveBlogInput = z.infer<typeof adminLiveBlogInputSchema>;
type LiveBlogPatch = z.infer<typeof adminLiveBlogPatchSchema>;
type LiveUpdateInput = z.infer<typeof adminLiveUpdateInputSchema>;
type LiveUpdatePatch = z.infer<typeof adminLiveUpdatePatchSchema>;
type SubscriberInput = z.infer<typeof adminSubscriberInputSchema>;
type SubscriberPatch = z.infer<typeof adminSubscriberPatchSchema>;
type TeamInput = z.infer<typeof adminTeamInputSchema>;
type TeamPatch = z.infer<typeof adminTeamPatchSchema>;
type HomepageConfig = z.infer<typeof homepageConfigSchema>;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

function assertValidSlug(raw: string, fallbackSource?: string, label = "slug"): string {
  const normalized = slugifyValue(raw || fallbackSource || "");
  if (!normalized || !SLUG_REGEX.test(normalized)) {
    throw new AdminApiError(400, "INVALID_SLUG", `Provide a valid URL-safe ${label}.`);
  }
  return normalized;
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function safeRevalidate(input: {
  articleSlug?: string;
  categorySlug?: string;
  authorSlug?: string;
  liveBlogSlug?: string;
}): void {
  try {
    revalidatePublishedContent(input);
  } catch {
    // Revalidation only runs inside a Next.js server request context.
  }
}

async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

function combinePublishedAt(dateStr?: string | null, timeStr?: string | null): string | null {
  const trimmed = dateStr?.trim();
  if (!trimmed) return null;
  if (trimmed.includes("T")) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
    throw new AdminApiError(400, "INVALID_DATE", "Invalid publication date.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw new AdminApiError(400, "INVALID_DATE", "Publication date must use YYYY-MM-DD format.");
  }
  const safeTime = timeStr && /^\d{2}:\d{2}$/.test(timeStr.trim()) ? timeStr.trim() : "09:00";
  const parsed = new Date(`${trimmed}T${safeTime}:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new AdminApiError(400, "INVALID_DATE", "Invalid publication date or time.");
  }
  return parsed.toISOString();
}

function splitPublishedAt(value: Date | string | null | undefined, fallbackTime?: string): {
  publishedAt: string;
  publishTime: string;
} {
  if (!value) {
    return { publishedAt: "", publishTime: fallbackTime && /^\d{2}:\d{2}$/.test(fallbackTime) ? fallbackTime : "09:00" };
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    return { publishedAt: "", publishTime: "09:00" };
  }
  const iso = d.toISOString();
  return {
    publishedAt: iso.slice(0, 10),
    publishTime: fallbackTime && /^\d{2}:\d{2}$/.test(fallbackTime) ? fallbackTime : iso.slice(11, 16),
  };
}

function splitParagraphs(text: string): string[] {
  const parts = text
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length ? parts : [text.trim()].filter(Boolean);
}

function joinParagraphs(body: unknown): string {
  if (Array.isArray(body)) return body.map(String).join("\n\n");
  if (typeof body === "string") return body;
  return "";
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

function contentToBlocksFallback(content: Record<string, unknown>): Array<Record<string, unknown>> {
  const sections = Array.isArray(content.sections) ? content.sections : [];
  const blocks: Array<Record<string, unknown>> = [];
  let seq = 0;
  for (const raw of sections) {
    const sec = asRecord(raw);
    const heading = typeof sec.heading === "string" ? sec.heading.trim() : "";
    if (heading) {
      seq += 1;
      blocks.push({ id: `blk-h-${seq}`, type: "h2", text: heading });
    }
    if (Array.isArray(sec.paragraphs)) {
      for (const p of sec.paragraphs) {
        const text = String(p ?? "").trim();
        if (text) {
          seq += 1;
          blocks.push({ id: `blk-p-${seq}`, type: "paragraph", text });
        }
      }
    }
    if (Array.isArray(sec.bullets) && sec.bullets.length) {
      seq += 1;
      blocks.push({ id: `blk-ul-${seq}`, type: "unorderedList", items: sec.bullets.map(String) });
    }
    if (sec.codeBlock && typeof sec.codeBlock === "object") {
      const cb = asRecord(sec.codeBlock);
      seq += 1;
      blocks.push({
        id: `blk-code-${seq}`,
        type: "codeBlock",
        language: String(cb.language ?? "text"),
        filename: typeof cb.filename === "string" ? cb.filename : undefined,
        code: String(cb.code ?? ""),
      });
    }
    if (sec.table && typeof sec.table === "object") {
      const tbl = asRecord(sec.table);
      seq += 1;
      blocks.push({
        id: `blk-tbl-${seq}`,
        type: "table",
        headers: asStringArray(tbl.headers),
        rows: Array.isArray(tbl.rows)
          ? tbl.rows.map((r) => (Array.isArray(r) ? r.map(String) : []))
          : [],
      });
    }
    if (sec.callout && typeof sec.callout === "object") {
      const callout = asRecord(sec.callout);
      seq += 1;
      blocks.push({
        id: `blk-call-${seq}`,
        type: "callout",
        title: String(callout.title ?? ""),
        body: String(callout.body ?? ""),
      });
    }
    if (sec.alsoRead && typeof sec.alsoRead === "object") {
      const ar = asRecord(sec.alsoRead);
      seq += 1;
      blocks.push({
        id: `blk-ar-${seq}`,
        type: "alsoRead",
        mode: ar.mode === "manual" ? "manual" : "auto",
        articleSlug: typeof ar.slug === "string" ? ar.slug : undefined,
        articleTitle: typeof ar.title === "string" ? ar.title : undefined,
      });
    }
  }
  return blocks;
}

/* ---------------- Activities ---------------- */

export type AdminActivityType =
  | "article_published"
  | "article_scheduled"
  | "draft_updated"
  | "author_added"
  | "category_updated"
  | "live_blog_updated"
  | "media_uploaded"
  | "homepage_updated"
  | "settings_updated";

export interface AdminActivityRecord {
  id: string;
  type: AdminActivityType;
  title: string;
  description: string;
  actorName: string;
  actorAvatar: string;
  timestamp: string;
  href?: string;
}

export async function logActivity(
  db: DbClient,
  input: {
    type: AdminActivityType;
    title: string;
    description: string;
    actorName?: string;
    actorAvatar?: string;
    href?: string;
  }
): Promise<void> {
  await db.query(
    `INSERT INTO admin_activities (type, title, description, actor_name, actor_avatar, href)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      input.type,
      input.title.slice(0, 200),
      input.description.slice(0, 500),
      (input.actorName || "Editorial Studio").slice(0, 120),
      input.actorAvatar || "",
      input.href ?? null,
    ]
  );
}

export async function listActivities(limit = 30): Promise<AdminActivityRecord[]> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 100);
  const { rows } = await getPool().query(
    `SELECT id, type, title, description, actor_name, actor_avatar, href, created_at
       FROM admin_activities
      ORDER BY created_at DESC
      LIMIT $1`,
    [safeLimit]
  );
  return rows.map((r) => ({
    id: r.id as string,
    type: r.type as AdminActivityType,
    title: r.title as string,
    description: r.description as string,
    actorName: r.actor_name as string,
    actorAvatar: (r.actor_avatar as string) || "",
    timestamp: new Date(r.created_at as Date).toISOString(),
    href: (r.href as string | null) ?? undefined,
  }));
}

/* ---------------- Resolvers ---------------- */

async function resolveCategoryId(client: DbClient, slug: string): Promise<{ id: string; slug: string }> {
  const { rows } = await client.query<{ id: string; slug: string }>(
    `SELECT id, slug FROM categories WHERE slug = $1 LIMIT 1`,
    [slug]
  );
  if (!rows[0]) {
    throw new AdminApiError(400, "INVALID_CATEGORY", `Category "${slug}" does not exist.`);
  }
  return rows[0];
}

async function resolveAuthor(
  client: DbClient,
  idOrSlug: string
): Promise<{ id: string; slug: string; name: string; avatar: string }> {
  const { rows } = isUuid(idOrSlug)
    ? await client.query<{ id: string; slug: string; name: string; avatar: string | null }>(
        `SELECT id, slug, name, avatar FROM authors WHERE id = $1 LIMIT 1`,
        [idOrSlug]
      )
    : await client.query<{ id: string; slug: string; name: string; avatar: string | null }>(
        `SELECT id, slug, name, avatar FROM authors WHERE slug = $1 LIMIT 1`,
        [idOrSlug]
      );
  if (!rows[0]) {
    throw new AdminApiError(400, "INVALID_AUTHOR", `Author "${idOrSlug}" does not exist.`);
  }
  return { ...rows[0], avatar: rows[0].avatar ?? "" };
}

/* ---------------- Authors ---------------- */

interface AuthorRow {
  id: string;
  slug: string;
  name: string;
  role: string;
  biography: string;
  avatar: string | null;
  expertise: unknown;
  topics_covered: unknown;
  location: string | null;
  status: string;
  social_links: unknown;
  seo_title: string | null;
  seo_description: string | null;
  created_at: Date | string;
}

function mapAdminAuthor(row: AuthorRow) {
  const social = asRecord(row.social_links);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    role: row.role,
    avatar: row.avatar ?? "",
    bio: row.biography,
    expertise: asStringArray(row.expertise),
    topicsCovered: asStringArray(row.topics_covered),
    location: row.location ?? "",
    status: (row.status || "active") as "active" | "guest" | "inactive",
    socialLinks: {
      linkedin: typeof social.linkedin === "string" ? social.linkedin : undefined,
      twitter: typeof social.twitter === "string" ? social.twitter : undefined,
      github: typeof social.github === "string" ? social.github : undefined,
      website: typeof social.website === "string" ? social.website : undefined,
    },
    seoTitle: row.seo_title ?? "",
    metaDescription: row.seo_description ?? "",
    joinedAt: new Date(row.created_at).toISOString().slice(0, 10),
  };
}

function cleanSocialLinks(input: AuthorInput["socialLinks"] | undefined): Record<string, string> {
  if (!input) return {};
  const out: Record<string, string> = {};
  for (const key of ["linkedin", "twitter", "github", "website"] as const) {
    const val = input[key]?.trim();
    if (val) out[key] = val;
  }
  return out;
}

const AUTHOR_SELECT = `id, slug, name, role, biography, avatar, expertise, topics_covered,
  location, status, social_links, seo_title, seo_description, created_at`;

export async function listAdminAuthors() {
  const { rows } = await getPool().query<AuthorRow>(
    `SELECT ${AUTHOR_SELECT} FROM authors ORDER BY created_at DESC, name ASC`
  );
  return rows.map(mapAdminAuthor);
}

export async function getAdminAuthorById(idOrSlug: string) {
  const { rows } = isUuid(idOrSlug)
    ? await getPool().query<AuthorRow>(`SELECT ${AUTHOR_SELECT} FROM authors WHERE id = $1 LIMIT 1`, [idOrSlug])
    : await getPool().query<AuthorRow>(`SELECT ${AUTHOR_SELECT} FROM authors WHERE slug = $1 LIMIT 1`, [idOrSlug]);
  return rows[0] ? mapAdminAuthor(rows[0]) : null;
}

export async function createAdminAuthor(input: AuthorInput) {
  const slug = assertValidSlug(input.slug, input.name, "author slug");
  const author = await withTransaction(async (client) => {
    const { rows } = await client.query<AuthorRow>(
      `INSERT INTO authors (
         slug, name, role, biography, avatar, expertise, topics_covered,
         location, status, social_links, seo_title, seo_description
       ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9, $10::jsonb, $11, $12)
       RETURNING ${AUTHOR_SELECT}`,
      [
        slug,
        input.name.trim(),
        input.role.trim(),
        input.bio,
        normalizeOptionalString(input.avatar),
        JSON.stringify(input.expertise),
        JSON.stringify(input.topicsCovered),
        normalizeOptionalString(input.location),
        input.status,
        JSON.stringify(cleanSocialLinks(input.socialLinks)),
        normalizeOptionalString(input.seoTitle),
        normalizeOptionalString(input.metaDescription),
      ]
    );
    const mapped = mapAdminAuthor(rows[0]!);
    await logActivity(client, {
      type: "author_added",
      title: `Added author ${mapped.name}`,
      description: mapped.role,
      actorName: mapped.name,
      actorAvatar: mapped.avatar,
      href: `/admin/authors/${mapped.id}`,
    });
    return mapped;
  });
  safeRevalidate({ authorSlug: author.slug });
  return author;
}

export async function updateAdminAuthor(idOrSlug: string, patch: AuthorPatch) {
  const existing = await getAdminAuthorById(idOrSlug);
  if (!existing) throw new AdminApiError(404, "NOT_FOUND", "Author not found.");
  const slug = patch.slug !== undefined ? assertValidSlug(patch.slug, patch.name ?? existing.name, "author slug") : existing.slug;
  const author = await withTransaction(async (client) => {
    const { rows } = await client.query<AuthorRow>(
      `UPDATE authors SET
         slug = $2, name = $3, role = $4, biography = $5, avatar = $6,
         expertise = $7::jsonb, topics_covered = $8::jsonb, location = $9,
         status = $10, social_links = $11::jsonb, seo_title = $12, seo_description = $13
       WHERE id = $1
       RETURNING ${AUTHOR_SELECT}`,
      [
        existing.id,
        slug,
        patch.name !== undefined ? patch.name.trim() : existing.name,
        patch.role !== undefined ? patch.role.trim() : existing.role,
        patch.bio !== undefined ? patch.bio : existing.bio,
        normalizeOptionalString(patch.avatar !== undefined ? patch.avatar : existing.avatar),
        JSON.stringify(patch.expertise !== undefined ? patch.expertise : existing.expertise),
        JSON.stringify(patch.topicsCovered !== undefined ? patch.topicsCovered : existing.topicsCovered),
        normalizeOptionalString(patch.location !== undefined ? patch.location : existing.location),
        patch.status !== undefined ? patch.status : existing.status,
        JSON.stringify(cleanSocialLinks(patch.socialLinks !== undefined ? patch.socialLinks : existing.socialLinks)),
        normalizeOptionalString(patch.seoTitle !== undefined ? patch.seoTitle : existing.seoTitle),
        normalizeOptionalString(patch.metaDescription !== undefined ? patch.metaDescription : existing.metaDescription),
      ]
    );
    const mapped = mapAdminAuthor(rows[0]!);
    await logActivity(client, {
      type: "author_added",
      title: `Updated author ${mapped.name}`,
      description: mapped.role,
      actorName: mapped.name,
      actorAvatar: mapped.avatar,
      href: `/admin/authors/${mapped.id}`,
    });
    return mapped;
  });
  safeRevalidate({ authorSlug: author.slug });
  if (existing.slug !== author.slug) safeRevalidate({ authorSlug: existing.slug });
  return author;
}

export async function deleteAdminAuthor(idOrSlug: string) {
  const existing = await getAdminAuthorById(idOrSlug);
  if (!existing) throw new AdminApiError(404, "NOT_FOUND", "Author not found.");
  await withTransaction(async (client) => {
    const countRes = await client.query<{ cnt: number }>(
      `SELECT count(*)::int AS cnt FROM articles WHERE author_id = $1`,
      [existing.id]
    );
    if ((countRes.rows[0]?.cnt ?? 0) > 0) {
      throw new AdminApiError(
        409,
        "AUTHOR_HAS_ARTICLES",
        `Cannot delete ${existing.name} while ${countRes.rows[0]!.cnt} article(s) are assigned to this author.`
      );
    }
    await client.query(`DELETE FROM authors WHERE id = $1`, [existing.id]);
    await logActivity(client, {
      type: "settings_updated",
      title: `Removed author ${existing.name}`,
      description: existing.role,
      href: "/admin/authors",
    });
  });
  safeRevalidate({ authorSlug: existing.slug });
}

/* ---------------- Categories ---------------- */

interface CategoryRow {
  id: string;
  slug: string;
  name: string;
  short_name: string;
  nav_label: string;
  explore_card_label: string;
  tagline: string;
  description: string;
  editorial_focus: string;
  subtopics: unknown;
  hero_image: string;
  explore_card_image: string;
  meta_title: string;
  meta_description: string;
  presentation: unknown;
  visible: boolean;
  updated_at: Date | string;
}

function mapAdminCategory(row: CategoryRow) {
  const pres = asRecord(row.presentation);
  return {
    slug: row.slug,
    name: row.name,
    shortName: row.short_name,
    navLabel: row.nav_label,
    exploreCardLabel: row.explore_card_label,
    tagline: row.tagline,
    description: row.description,
    editorialFocus: row.editorial_focus,
    subtopics: asStringArray(row.subtopics),
    heroImage: row.hero_image,
    exploreCardImage: row.explore_card_image,
    accentHex: typeof pres.accentHex === "string" ? pres.accentHex : "#315BFF",
    visible: row.visible ?? true,
    seoTitle: row.meta_title,
    metaDescription: row.meta_description,
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

const CATEGORY_SELECT = `id, slug, name, short_name, nav_label, explore_card_label, tagline,
  description, editorial_focus, subtopics, hero_image, explore_card_image,
  meta_title, meta_description, presentation, visible, updated_at`;

export async function listAdminCategories() {
  const { rows } = await getPool().query<CategoryRow>(
    `SELECT ${CATEGORY_SELECT} FROM categories ORDER BY name ASC`
  );
  return rows.map(mapAdminCategory);
}

export async function updateAdminCategory(slug: string, patch: CategoryPatch) {
  const category = await withTransaction(async (client) => {
    const existingRes = await client.query<CategoryRow>(
      `SELECT ${CATEGORY_SELECT} FROM categories WHERE slug = $1 LIMIT 1`,
      [slug]
    );
    const existing = existingRes.rows[0];
    if (!existing) throw new AdminApiError(404, "NOT_FOUND", "Category not found.");
    const presentation = {
      ...asRecord(existing.presentation),
      ...(patch.accentHex !== undefined ? { accentHex: patch.accentHex } : {}),
    };
    const { rows } = await client.query<CategoryRow>(
      `UPDATE categories SET
         name = $2,
         short_name = $3,
         nav_label = $4,
         explore_card_label = $5,
         tagline = $6,
         description = $7,
         editorial_focus = $8,
         subtopics = $9::jsonb,
         hero_image = $10,
         explore_card_image = $11,
         meta_title = $12,
         meta_description = $13,
         presentation = $14::jsonb,
         visible = $15
       WHERE slug = $1
       RETURNING ${CATEGORY_SELECT}`,
      [
        slug,
        patch.name ?? existing.name,
        patch.shortName ?? existing.short_name,
        patch.navLabel ?? existing.nav_label,
        patch.exploreCardLabel ?? existing.explore_card_label,
        patch.tagline ?? existing.tagline,
        patch.description ?? existing.description,
        patch.editorialFocus ?? existing.editorial_focus,
        JSON.stringify(patch.subtopics ?? asStringArray(existing.subtopics)),
        patch.heroImage ?? existing.hero_image,
        patch.exploreCardImage ?? existing.explore_card_image,
        patch.seoTitle ?? existing.meta_title,
        patch.metaDescription ?? existing.meta_description,
        JSON.stringify(presentation),
        patch.visible ?? existing.visible,
      ]
    );
    const mapped = mapAdminCategory(rows[0]!);
    await logActivity(client, {
      type: "category_updated",
      title: `Updated category "${mapped.name}"`,
      description: mapped.visible ? "Visible in navigation" : "Hidden from navigation",
      href: "/admin/categories",
    });
    return mapped;
  });
  safeRevalidate({ categorySlug: slug });
  return category;
}

/* ---------------- Tags ---------------- */

export async function listAdminTags() {
  const { rows } = await getPool().query(
    `SELECT t.id, t.slug, t.name, t.description, count(at.article_id)::int AS article_count
       FROM tags t
       LEFT JOIN article_tags at ON at.tag_id = t.id
      GROUP BY t.id
      ORDER BY t.name ASC`
  );
  return rows.map((r) => ({
    id: r.id as string,
    slug: r.slug as string,
    name: r.name as string,
    description: (r.description as string) || "",
    articleCount: Number(r.article_count ?? 0),
  }));
}

export async function createAdminTag(input: TagInput) {
  const slug = assertValidSlug(input.slug || "", input.name, "tag slug");
  const { rows } = await getPool().query(
    `INSERT INTO tags (slug, name, description) VALUES ($1, $2, $3)
     RETURNING id, slug, name, description`,
    [slug, input.name.trim(), input.description]
  );
  const tag = rows[0]!;
  return {
    id: tag.id as string,
    slug: tag.slug as string,
    name: tag.name as string,
    description: (tag.description as string) || "",
    articleCount: 0,
  };
}

export async function updateAdminTag(id: string, patch: TagPatch) {
  if (!isUuid(id)) throw new AdminApiError(400, "INVALID_ID", "Invalid tag ID.");
  const updated = await withTransaction(async (client) => {
    const existingRes = await client.query<{ id: string; slug: string; name: string; description: string }>(
      `SELECT id, slug, name, description FROM tags WHERE id = $1 LIMIT 1`,
      [id]
    );
    const existing = existingRes.rows[0];
    if (!existing) throw new AdminApiError(404, "NOT_FOUND", "Tag not found.");
    const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
    const nextSlug = patch.slug !== undefined ? assertValidSlug(patch.slug, nextName, "tag slug") : existing.slug;
    const nextDescription = patch.description !== undefined ? patch.description : existing.description;

    const { rows } = await client.query<{ id: string; slug: string; name: string; description: string }>(
      `UPDATE tags SET slug = $2, name = $3, description = $4 WHERE id = $1
       RETURNING id, slug, name, description`,
      [id, nextSlug, nextName, nextDescription]
    );

    if (nextSlug !== existing.slug) {
      await client.query(
        `UPDATE articles a
            SET content = jsonb_set(
              a.content,
              '{tags}',
              COALESCE((
                SELECT jsonb_agg(CASE WHEN elem = $2 THEN $3 ELSE elem END)
                  FROM jsonb_array_elements_text(COALESCE(a.content->'tags', '[]'::jsonb)) AS elem
              ), '[]'::jsonb)
            )
          WHERE EXISTS (SELECT 1 FROM article_tags at WHERE at.article_id = a.id AND at.tag_id = $1)`,
        [id, existing.slug, nextSlug]
      );
    }

    const cntRes = await client.query<{ cnt: number }>(
      `SELECT count(*)::int AS cnt FROM article_tags WHERE tag_id = $1`,
      [id]
    );
    return {
      ...rows[0]!,
      articleCount: cntRes.rows[0]?.cnt ?? 0,
    };
  });
  safeRevalidate({});
  return updated;
}

export async function deleteAdminTag(id: string) {
  if (!isUuid(id)) throw new AdminApiError(400, "INVALID_ID", "Invalid tag ID.");
  await withTransaction(async (client) => {
    const existingRes = await client.query<{ id: string; slug: string }>(
      `SELECT id, slug FROM tags WHERE id = $1 LIMIT 1`,
      [id]
    );
    const existing = existingRes.rows[0];
    if (!existing) throw new AdminApiError(404, "NOT_FOUND", "Tag not found.");

    await client.query(
      `UPDATE articles a
          SET content = jsonb_set(
            a.content,
            '{tags}',
            COALESCE((
              SELECT jsonb_agg(elem)
                FROM jsonb_array_elements_text(COALESCE(a.content->'tags', '[]'::jsonb)) AS elem
               WHERE elem <> $2
            ), '[]'::jsonb)
          )
        WHERE EXISTS (SELECT 1 FROM article_tags at WHERE at.article_id = a.id AND at.tag_id = $1)`,
      [id, existing.slug]
    );
    await client.query(`DELETE FROM article_tags WHERE tag_id = $1`, [id]);
    await client.query(`DELETE FROM tags WHERE id = $1`, [id]);
  });
  safeRevalidate({});
}

/* ---------------- Articles ---------------- */

interface ArticleAdminRow {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  excerpt: string;
  category_slug: string;
  subtopic: string;
  author_id: string;
  status: string;
  published_at: Date | string | null;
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
  views: number;
  content: unknown;
  admin_meta: unknown;
  tag_slugs: unknown;
}

const ARTICLE_ADMIN_SELECT = `
  SELECT a.id, a.slug, a.title, a.subtitle, a.excerpt,
         c.slug AS category_slug, a.subtopic, a.author_id, a.status,
         a.published_at, a.updated_at, a.image, a.image_alt, a.reading_minutes,
         a.is_featured_hero, a.trending_rank, a.seo_title, a.seo_description,
         a.canonical_url, a.og_image, a.views, a.content, a.admin_meta,
         COALESCE((
           SELECT jsonb_agg(t.slug ORDER BY at.position ASC)
             FROM article_tags at
             JOIN tags t ON t.id = at.tag_id
            WHERE at.article_id = a.id
         ), '[]'::jsonb) AS tag_slugs
    FROM articles a
    JOIN categories c ON c.id = a.category_id
`;

function mapAdminArticle(row: ArticleAdminRow) {
  const content = asRecord(row.content);
  const meta = asRecord(row.admin_meta);
  const metaSeo = asRecord(meta.seo);
  const { publishedAt, publishTime } = splitPublishedAt(
    row.published_at,
    typeof meta.publishTime === "string" ? meta.publishTime : undefined
  );
  const tagsFromJoin = asStringArray(row.tag_slugs);
  const tagsFromContent = asStringArray(content.tags);
  const tags = tagsFromJoin.length ? tagsFromJoin : tagsFromContent;

  const faqs = Array.isArray(content.faqs)
    ? content.faqs.map((item, idx) => {
        const f = asRecord(item);
        return {
          id: typeof f.id === "string" ? f.id : `faq-${idx + 1}`,
          question: String(f.question ?? ""),
          answer: String(f.answer ?? ""),
        };
      })
    : [];

  const sources = Array.isArray(content.sources)
    ? content.sources.map((item, idx) => {
        const s = asRecord(item);
        return {
          id: typeof s.id === "string" ? s.id : `src-${idx + 1}`,
          title: String(s.title ?? ""),
          publisher: String(s.publisher ?? ""),
          url: String(s.url ?? ""),
        };
      })
    : [];

  const blocks = Array.isArray(meta.blocks)
    ? (meta.blocks as Array<Record<string, unknown>>)
    : contentToBlocksFallback(content);

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    excerpt: row.excerpt,
    directAnswerSummary:
      typeof meta.directAnswerSummary === "string" ? meta.directAnswerSummary : undefined,
    categorySlug: row.category_slug,
    subtopic: row.subtopic,
    authorId: row.author_id,
    tags,
    status: row.status as "draft" | "in_review" | "scheduled" | "published" | "archived",
    publishedAt,
    publishTime,
    timezone: typeof meta.timezone === "string" && meta.timezone ? meta.timezone : "UTC",
    updatedAt: new Date(row.updated_at).toISOString(),
    lastUpdatedAt: typeof meta.lastUpdatedAt === "string" ? meta.lastUpdatedAt : undefined,
    readingMinutes: row.reading_minutes ?? 5,
    featured: Boolean(row.is_featured_hero),
    trendingRank: row.trending_rank ?? null,
    featuredImage: row.image ?? "",
    featuredImageAlt: row.image_alt ?? "",
    featuredImageCaption:
      typeof meta.featuredImageCaption === "string" ? meta.featuredImageCaption : "",
    featuredImageFilename:
      typeof meta.featuredImageFilename === "string" ? meta.featuredImageFilename : undefined,
    featuredImageTitle:
      typeof meta.featuredImageTitle === "string" ? meta.featuredImageTitle : undefined,
    featuredImageDescription:
      typeof meta.featuredImageDescription === "string"
        ? meta.featuredImageDescription
        : undefined,
    featuredImageCredit:
      typeof meta.featuredImageCredit === "string" ? meta.featuredImageCredit : undefined,
    views: Number(row.views ?? 0),
    keyTakeaways: asStringArray(content.keyTakeaways),
    blocks,
    faqs,
    sources,
    seo: {
      ...metaSeo,
      seoTitle: row.seo_title ?? (typeof metaSeo.seoTitle === "string" ? metaSeo.seoTitle : ""),
      metaDescription:
        row.seo_description ??
        (typeof metaSeo.metaDescription === "string" ? metaSeo.metaDescription : ""),
      canonicalUrl:
        row.canonical_url ??
        (typeof metaSeo.canonicalUrl === "string" ? metaSeo.canonicalUrl : ""),
      ogImage: row.og_image ?? (typeof metaSeo.ogImage === "string" ? metaSeo.ogImage : ""),
      noIndex: Boolean(metaSeo.noIndex),
    },
    editorialBrief: meta.editorialBrief ? asRecord(meta.editorialBrief) : undefined,
    optimization: meta.optimization ? asRecord(meta.optimization) : undefined,
    reviewAcknowledgements: Array.isArray(meta.reviewAcknowledgements)
      ? meta.reviewAcknowledgements.map(String)
      : undefined,
  };
}

function buildAdminMeta(source: {
  blocks: Array<Record<string, unknown>>;
  directAnswerSummary?: string;
  featuredImageCaption?: string;
  featuredImageFilename?: string;
  featuredImageTitle?: string;
  featuredImageDescription?: string;
  featuredImageCredit?: string;
  lastUpdatedAt?: string;
  publishTime?: string;
  timezone?: string;
  seo?: Record<string, unknown>;
  editorialBrief?: Record<string, unknown>;
  optimization?: Record<string, unknown>;
  reviewAcknowledgements?: string[];
}): Record<string, unknown> {
  return {
    blocks: source.blocks,
    directAnswerSummary: source.directAnswerSummary,
    featuredImageCaption: source.featuredImageCaption ?? "",
    featuredImageFilename: source.featuredImageFilename,
    featuredImageTitle: source.featuredImageTitle,
    featuredImageDescription: source.featuredImageDescription,
    featuredImageCredit: source.featuredImageCredit,
    lastUpdatedAt: source.lastUpdatedAt,
    publishTime: source.publishTime ?? "09:00",
    timezone: source.timezone ?? "UTC",
    seo: source.seo ?? {},
    editorialBrief: source.editorialBrief,
    optimization: source.optimization,
    reviewAcknowledgements: source.reviewAcknowledgements,
  };
}

async function syncArticleTags(client: PoolClient, articleId: string, rawTags: string[]): Promise<string[]> {
  const uniqueSlugs: Array<{ slug: string; name: string }> = [];
  const seen = new Set<string>();
  for (const raw of rawTags) {
    const trimmed = raw.trim();
    const slug = slugifyValue(trimmed);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    uniqueSlugs.push({ slug, name: trimmed });
  }
  await client.query(`DELETE FROM article_tags WHERE article_id = $1`, [articleId]);
  for (let i = 0; i < uniqueSlugs.length; i++) {
    const entry = uniqueSlugs[i]!;
    await client.query(
      `INSERT INTO tags (slug, name) VALUES ($1, $2) ON CONFLICT (slug) DO NOTHING`,
      [entry.slug, entry.name]
    );
    const { rows } = await client.query<{ id: string }>(
      `SELECT id FROM tags WHERE slug = $1 LIMIT 1`,
      [entry.slug]
    );
    if (rows[0]) {
      await client.query(
        `INSERT INTO article_tags (article_id, tag_id, position) VALUES ($1, $2, $3)`,
        [articleId, rows[0].id, i]
      );
    }
  }
  return uniqueSlugs.map((s) => s.slug);
}

function validatePublishConstraints(state: {
  status: string;
  publishedAtIso: string | null;
  image: string | null;
  imageAlt: string | null;
  readingMinutes: number | null;
}): void {
  if (state.status === "published") {
    const missing: string[] = [];
    if (!state.publishedAtIso) missing.push("publication date");
    if (!state.image) missing.push("featured image");
    if (!state.imageAlt) missing.push("featured image alt text");
    if (!state.readingMinutes || state.readingMinutes < 1) missing.push("reading minutes");
    if (missing.length) {
      throw new AdminApiError(
        400,
        "PUBLISH_REQUIREMENTS_MISSING",
        `Cannot publish article yet. Missing: ${missing.join(", ")}.`
      );
    }
  }
  if (state.status === "scheduled" && !state.publishedAtIso) {
    throw new AdminApiError(400, "SCHEDULE_DATE_REQUIRED", "Scheduled articles require a publication date.");
  }
}

export async function listAdminArticles(filters: {
  status?: string;
  category?: string;
  q?: string;
} = {}) {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (filters.status && filters.status !== "all") {
    params.push(filters.status);
    clauses.push(`a.status = $${params.length}`);
  }
  if (filters.category && filters.category !== "all") {
    params.push(filters.category);
    clauses.push(`c.slug = $${params.length}`);
  }
  if (filters.q && filters.q.trim()) {
    params.push(`%${filters.q.trim()}%`);
    clauses.push(`(a.title ILIKE $${params.length} OR a.slug ILIKE $${params.length} OR a.excerpt ILIKE $${params.length})`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const { rows } = await getPool().query<ArticleAdminRow>(
    `${ARTICLE_ADMIN_SELECT} ${where} ORDER BY a.updated_at DESC, a.id DESC`,
    params
  );
  return rows.map(mapAdminArticle);
}

export async function getAdminArticleById(idOrSlug: string) {
  const query = isUuid(idOrSlug)
    ? `${ARTICLE_ADMIN_SELECT} WHERE a.id = $1 LIMIT 1`
    : `${ARTICLE_ADMIN_SELECT} WHERE a.slug = $1 LIMIT 1`;
  const { rows } = await getPool().query<ArticleAdminRow>(query, [idOrSlug]);
  return rows[0] ? mapAdminArticle(rows[0]) : null;
}

export async function createAdminArticle(input: ArticleInput) {
  const slug = assertValidSlug(input.slug, input.title, "article slug");
  const result = await withTransaction(async (client) => {
    const category = await resolveCategoryId(client, input.categorySlug);
    const author = await resolveAuthor(client, input.authorId);
    const image = normalizeOptionalString(input.featuredImage);
    const imageAlt = normalizeOptionalString(input.featuredImageAlt);
    const readingMinutes = input.readingMinutes ?? 5;
    let publishedAtIso = combinePublishedAt(input.publishedAt, input.publishTime);
    if (input.status === "published" && !publishedAtIso) {
      publishedAtIso = new Date().toISOString();
    }
    validatePublishConstraints({
      status: input.status,
      publishedAtIso,
      image,
      imageAlt,
      readingMinutes,
    });

    if (input.trendingRank) {
      await client.query(`UPDATE articles SET trending_rank = NULL WHERE trending_rank = $1`, [
        input.trendingRank,
      ]);
    }

    const content = buildArticleContent({
      blocks: input.blocks,
      keyTakeaways: input.keyTakeaways,
      faqs: input.faqs,
      sources: input.sources,
      tags: input.tags,
    });
    const seo = asRecord(input.seo);
    const adminMeta = buildAdminMeta({
      blocks: input.blocks,
      directAnswerSummary: input.directAnswerSummary,
      featuredImageCaption: input.featuredImageCaption,
      featuredImageFilename: input.featuredImageFilename,
      featuredImageTitle: input.featuredImageTitle,
      featuredImageDescription: input.featuredImageDescription,
      featuredImageCredit: input.featuredImageCredit,
      lastUpdatedAt: input.lastUpdatedAt,
      publishTime: input.publishTime,
      timezone: input.timezone,
      seo,
      editorialBrief: input.editorialBrief,
      optimization: input.optimization,
      reviewAcknowledgements: input.reviewAcknowledgements,
    });

    const insertRes = await client.query<{ id: string }>(
      `INSERT INTO articles (
         slug, title, subtitle, excerpt, category_id, author_id, subtopic,
         status, published_at, image, image_alt, reading_minutes,
         is_featured_hero, trending_rank, seo_title, seo_description,
         canonical_url, og_image, content, admin_meta
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7,
         $8, $9, $10, $11, $12,
         $13, $14, $15, $16,
         $17, $18, $19::jsonb, $20::jsonb
       ) RETURNING id`,
      [
        slug,
        input.title.trim(),
        input.subtitle,
        input.excerpt,
        category.id,
        author.id,
        input.subtopic,
        input.status,
        publishedAtIso,
        image,
        imageAlt,
        readingMinutes,
        input.featured,
        input.trendingRank ?? null,
        normalizeOptionalString(typeof seo.seoTitle === "string" ? seo.seoTitle : undefined),
        normalizeOptionalString(typeof seo.metaDescription === "string" ? seo.metaDescription : undefined),
        normalizeOptionalString(typeof seo.canonicalUrl === "string" ? seo.canonicalUrl : undefined),
        normalizeOptionalString(typeof seo.ogImage === "string" ? seo.ogImage : undefined),
        JSON.stringify(content),
        JSON.stringify(adminMeta),
      ]
    );
    const id = insertRes.rows[0]!.id;
    await syncArticleTags(client, id, input.tags);

    await logActivity(client, {
      type:
        input.status === "published"
          ? "article_published"
          : input.status === "scheduled"
            ? "article_scheduled"
            : "draft_updated",
      title:
        input.status === "published"
          ? `Published "${input.title.trim()}"`
          : input.status === "scheduled"
            ? `Scheduled "${input.title.trim()}"`
            : `Created draft "${input.title.trim()}"`,
      description: `Category: ${category.slug}`,
      actorName: author.name,
      actorAvatar: author.avatar,
      href: `/admin/articles/${id}`,
    });

    const loaded = await client.query<ArticleAdminRow>(
      `${ARTICLE_ADMIN_SELECT} WHERE a.id = $1 LIMIT 1`,
      [id]
    );
    return { article: mapAdminArticle(loaded.rows[0]!), authorSlug: author.slug, categorySlug: category.slug };
  });

  safeRevalidate({
    articleSlug: result.article.slug,
    categorySlug: result.categorySlug,
    authorSlug: result.authorSlug,
  });
  return result.article;
}

export async function updateAdminArticle(idOrSlug: string, patch: ArticlePatch) {
  const existing = await getAdminArticleById(idOrSlug);
  if (!existing) throw new AdminApiError(404, "NOT_FOUND", "Article not found.");

  const nextSlug =
    patch.slug !== undefined ? assertValidSlug(patch.slug, patch.title ?? existing.title, "article slug") : existing.slug;
  const nextTitle = patch.title !== undefined ? patch.title.trim() : existing.title;
  const nextSubtitle = patch.subtitle !== undefined ? patch.subtitle : existing.subtitle;
  const nextExcerpt = patch.excerpt !== undefined ? patch.excerpt : existing.excerpt;
  const nextCategorySlug = patch.categorySlug ?? existing.categorySlug;
  const nextSubtopic = patch.subtopic ?? existing.subtopic;
  const nextAuthorId = patch.authorId ?? existing.authorId;
  const nextTags = patch.tags ?? existing.tags;
  const nextStatus = patch.status ?? existing.status;
  const nextPublishTime = patch.publishTime ?? existing.publishTime;
  const nextTimezone = patch.timezone ?? existing.timezone;
  const nextReadingMinutes = patch.readingMinutes ?? existing.readingMinutes;
  const nextFeatured = patch.featured ?? existing.featured;
  const nextTrendingRank =
    patch.trendingRank !== undefined ? patch.trendingRank : existing.trendingRank;
  const nextImage = normalizeOptionalString(
    patch.featuredImage !== undefined ? patch.featuredImage : existing.featuredImage
  );
  const nextImageAlt = normalizeOptionalString(
    patch.featuredImageAlt !== undefined ? patch.featuredImageAlt : existing.featuredImageAlt
  );
  const nextBlocks = patch.blocks ?? existing.blocks;
  const nextTakeaways = patch.keyTakeaways ?? existing.keyTakeaways;
  const nextFaqs = patch.faqs ?? existing.faqs;
  const nextSources = patch.sources ?? existing.sources;
  const nextSeo = { ...existing.seo, ...(patch.seo ?? {}) };

  let publishedAtIso: string | null =
    patch.publishedAt !== undefined
      ? combinePublishedAt(patch.publishedAt, nextPublishTime)
      : combinePublishedAt(existing.publishedAt || null, nextPublishTime);
  if (nextStatus === "published" && !publishedAtIso) {
    publishedAtIso = new Date().toISOString();
  }
  validatePublishConstraints({
    status: nextStatus,
    publishedAtIso,
    image: nextImage,
    imageAlt: nextImageAlt,
    readingMinutes: nextReadingMinutes,
  });

  const result = await withTransaction(async (client) => {
    const category = await resolveCategoryId(client, nextCategorySlug);
    const author = await resolveAuthor(client, nextAuthorId);

    if (nextTrendingRank) {
      await client.query(
        `UPDATE articles SET trending_rank = NULL WHERE trending_rank = $1 AND id <> $2`,
        [nextTrendingRank, existing.id]
      );
    }

    const content = buildArticleContent({
      blocks: nextBlocks,
      keyTakeaways: nextTakeaways,
      faqs: nextFaqs,
      sources: nextSources,
      tags: nextTags,
    });
    const adminMeta = buildAdminMeta({
      blocks: nextBlocks,
      directAnswerSummary:
        patch.directAnswerSummary !== undefined
          ? patch.directAnswerSummary
          : existing.directAnswerSummary,
      featuredImageCaption:
        patch.featuredImageCaption !== undefined
          ? patch.featuredImageCaption
          : existing.featuredImageCaption,
      featuredImageFilename:
        patch.featuredImageFilename !== undefined
          ? patch.featuredImageFilename
          : existing.featuredImageFilename,
      featuredImageTitle:
        patch.featuredImageTitle !== undefined
          ? patch.featuredImageTitle
          : existing.featuredImageTitle,
      featuredImageDescription:
        patch.featuredImageDescription !== undefined
          ? patch.featuredImageDescription
          : existing.featuredImageDescription,
      featuredImageCredit:
        patch.featuredImageCredit !== undefined
          ? patch.featuredImageCredit
          : existing.featuredImageCredit,
      lastUpdatedAt:
        patch.lastUpdatedAt !== undefined ? patch.lastUpdatedAt : existing.lastUpdatedAt,
      publishTime: nextPublishTime,
      timezone: nextTimezone,
      seo: nextSeo,
      editorialBrief:
        patch.editorialBrief !== undefined ? patch.editorialBrief : existing.editorialBrief,
      optimization:
        patch.optimization !== undefined ? patch.optimization : existing.optimization,
      reviewAcknowledgements:
        patch.reviewAcknowledgements !== undefined
          ? patch.reviewAcknowledgements
          : existing.reviewAcknowledgements,
    });

    await client.query(
      `UPDATE articles SET
         slug = $2, title = $3, subtitle = $4, excerpt = $5,
         category_id = $6, author_id = $7, subtopic = $8, status = $9,
         published_at = $10, image = $11, image_alt = $12, reading_minutes = $13,
         is_featured_hero = $14, trending_rank = $15, seo_title = $16, seo_description = $17,
         canonical_url = $18, og_image = $19, content = $20::jsonb, admin_meta = $21::jsonb
       WHERE id = $1`,
      [
        existing.id,
        nextSlug,
        nextTitle,
        nextSubtitle,
        nextExcerpt,
        category.id,
        author.id,
        nextSubtopic,
        nextStatus,
        publishedAtIso,
        nextImage,
        nextImageAlt,
        nextReadingMinutes,
        nextFeatured,
        nextTrendingRank,
        normalizeOptionalString(typeof nextSeo.seoTitle === "string" ? nextSeo.seoTitle : undefined),
        normalizeOptionalString(typeof nextSeo.metaDescription === "string" ? nextSeo.metaDescription : undefined),
        normalizeOptionalString(typeof nextSeo.canonicalUrl === "string" ? nextSeo.canonicalUrl : undefined),
        normalizeOptionalString(typeof nextSeo.ogImage === "string" ? nextSeo.ogImage : undefined),
        JSON.stringify(content),
        JSON.stringify(adminMeta),
      ]
    );
    await syncArticleTags(client, existing.id, nextTags);

    await logActivity(client, {
      type:
        nextStatus === "published" && existing.status !== "published"
          ? "article_published"
          : nextStatus === "scheduled" && existing.status !== "scheduled"
            ? "article_scheduled"
            : "draft_updated",
      title:
        nextStatus === "published" && existing.status !== "published"
          ? `Published "${nextTitle}"`
          : nextStatus === "scheduled" && existing.status !== "scheduled"
            ? `Scheduled "${nextTitle}"`
            : `Updated "${nextTitle}"`,
      description: `Status: ${nextStatus.replace("_", " ")}`,
      actorName: author.name,
      actorAvatar: author.avatar,
      href: `/admin/articles/${existing.id}`,
    });

    const loaded = await client.query<ArticleAdminRow>(
      `${ARTICLE_ADMIN_SELECT} WHERE a.id = $1 LIMIT 1`,
      [existing.id]
    );
    return { article: mapAdminArticle(loaded.rows[0]!), authorSlug: author.slug, categorySlug: category.slug };
  });

  safeRevalidate({
    articleSlug: result.article.slug,
    categorySlug: result.categorySlug,
    authorSlug: result.authorSlug,
  });
  if (existing.slug !== result.article.slug) {
    safeRevalidate({ articleSlug: existing.slug });
  }
  return result.article;
}

export async function duplicateAdminArticle(idOrSlug: string) {
  const existing = await getAdminArticleById(idOrSlug);
  if (!existing) throw new AdminApiError(404, "NOT_FOUND", "Article not found.");

  const baseSlug = `${existing.slug}-copy`.slice(0, 180);
  let candidateSlug = baseSlug;
  for (let i = 2; i < 50; i++) {
    const check = await getPool().query(`SELECT 1 FROM articles WHERE slug = $1 LIMIT 1`, [candidateSlug]);
    if (!check.rows[0]) break;
    candidateSlug = `${baseSlug}-${i}`;
  }

  return createAdminArticle({
    slug: candidateSlug,
    title: `${existing.title} (Copy)`,
    subtitle: existing.subtitle,
    excerpt: existing.excerpt,
    directAnswerSummary: existing.directAnswerSummary,
    categorySlug: existing.categorySlug,
    subtopic: existing.subtopic,
    authorId: existing.authorId,
    tags: existing.tags,
    status: "draft",
    publishedAt: null,
    publishTime: existing.publishTime,
    timezone: existing.timezone,
    lastUpdatedAt: undefined,
    readingMinutes: existing.readingMinutes,
    featured: false,
    trendingRank: null,
    featuredImage: existing.featuredImage,
    featuredImageAlt: existing.featuredImageAlt,
    featuredImageCaption: existing.featuredImageCaption,
    featuredImageFilename: existing.featuredImageFilename,
    featuredImageTitle: existing.featuredImageTitle,
    featuredImageDescription: existing.featuredImageDescription,
    featuredImageCredit: existing.featuredImageCredit,
    keyTakeaways: existing.keyTakeaways,
    blocks: existing.blocks,
    faqs: existing.faqs,
    sources: existing.sources,
    seo: { ...existing.seo, canonicalUrl: "" },
    editorialBrief: existing.editorialBrief,
    optimization: existing.optimization,
    reviewAcknowledgements: [],
  });
}

export async function deleteAdminArticle(idOrSlug: string) {
  const existing = await getAdminArticleById(idOrSlug);
  if (!existing) throw new AdminApiError(404, "NOT_FOUND", "Article not found.");

  await withTransaction(async (client) => {
    await client.query(`DELETE FROM articles WHERE id = $1`, [existing.id]);

    const hpRes = await client.query<{ value: unknown }>(
      `SELECT value FROM admin_settings WHERE key = 'homepage' LIMIT 1`
    );
    if (hpRes.rows[0]) {
      const hp = asRecord(hpRes.rows[0].value);
      const heroItems = Array.isArray(hp.heroItems)
        ? hp.heroItems.filter((item) => asRecord(item).articleId !== existing.id)
        : [];
      const trendingItems = Array.isArray(hp.trendingItems)
        ? hp.trendingItems.filter((item) => asRecord(item).articleId !== existing.id)
        : [];
      await client.query(
        `UPDATE admin_settings SET value = $1::jsonb WHERE key = 'homepage'`,
        [JSON.stringify({ ...hp, heroItems, trendingItems })]
      );
    }

    await logActivity(client, {
      type: "draft_updated",
      title: `Deleted article "${existing.title}"`,
      description: `Removed slug: ${existing.slug}`,
      href: "/admin/articles",
    });
  });

  safeRevalidate({ articleSlug: existing.slug, categorySlug: existing.categorySlug });
}

/* ---------------- Live Blogs & Updates ---------------- */

interface LiveBlogRow {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category_slug: string;
  image: string;
  image_alt: string;
  status: string;
  started_at: Date | string;
}

interface LiveUpdateRow {
  id: string;
  live_blog_id: string;
  position: number;
  happened_at: Date | string;
  title: string | null;
  body: unknown;
  article_id: string | null;
}

function mapLiveUpdate(row: LiveUpdateRow) {
  return {
    id: row.id,
    title: row.title ?? "",
    body: joinParagraphs(row.body),
    timestamp: new Date(row.happened_at).toISOString(),
    relatedArticleId: row.article_id ?? undefined,
  };
}

export async function listAdminLiveBlogs() {
  const pool = getPool();
  const [blogsRes, updatesRes] = await Promise.all([
    pool.query<LiveBlogRow>(
      `SELECT b.id, b.slug, b.title, b.summary, c.slug AS category_slug,
              b.image, b.image_alt, b.status, b.started_at
         FROM live_blogs b
         JOIN categories c ON c.id = b.category_id
        ORDER BY b.started_at DESC, b.id DESC`
    ),
    pool.query<LiveUpdateRow>(
      `SELECT id, live_blog_id, position, happened_at, title, body, article_id
         FROM live_blog_updates
        ORDER BY live_blog_id ASC, position ASC, happened_at DESC, id ASC`
    ),
  ]);

  const byBlog = new Map<string, ReturnType<typeof mapLiveUpdate>[]>();
  for (const row of updatesRes.rows) {
    const list = byBlog.get(row.live_blog_id) ?? [];
    list.push(mapLiveUpdate(row));
    byBlog.set(row.live_blog_id, list);
  }

  return blogsRes.rows.map((b) => ({
    id: b.id,
    slug: b.slug,
    title: b.title,
    summary: b.summary,
    categorySlug: b.category_slug,
    coverImage: b.image,
    coverImageAlt: b.image_alt,
    status: b.status as "live" | "ended",
    startedAt: new Date(b.started_at).toISOString(),
    updates: byBlog.get(b.id) ?? [],
  }));
}

async function getAdminLiveBlogById(client: DbClient, idOrSlug: string) {
  const query = isUuid(idOrSlug)
    ? `SELECT b.id, b.slug, b.title, b.summary, c.slug AS category_slug,
              b.image, b.image_alt, b.status, b.started_at
         FROM live_blogs b JOIN categories c ON c.id = b.category_id WHERE b.id = $1 LIMIT 1`
    : `SELECT b.id, b.slug, b.title, b.summary, c.slug AS category_slug,
              b.image, b.image_alt, b.status, b.started_at
         FROM live_blogs b JOIN categories c ON c.id = b.category_id WHERE b.slug = $1 LIMIT 1`;
  const { rows } = await client.query<LiveBlogRow>(query, [idOrSlug]);
  return rows[0] ?? null;
}

export async function createAdminLiveBlog(input: LiveBlogInput) {
  const slug = assertValidSlug(input.slug, input.title, "live blog slug");
  const startedAt = input.startedAt ? new Date(input.startedAt) : new Date();
  if (Number.isNaN(startedAt.getTime())) {
    throw new AdminApiError(400, "INVALID_DATE", "Invalid live blog start timestamp.");
  }

  const blog = await withTransaction(async (client) => {
    const category = await resolveCategoryId(client, input.categorySlug);
    const { rows } = await client.query<LiveBlogRow>(
      `INSERT INTO live_blogs (slug, title, summary, category_id, status, started_at, image, image_alt)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, slug, title, summary, $9::text AS category_slug, image, image_alt, status, started_at`,
      [
        slug,
        input.title.trim(),
        input.summary,
        category.id,
        input.status,
        startedAt.toISOString(),
        input.coverImage.trim(),
        input.coverImageAlt.trim(),
        category.slug,
      ]
    );
    const b = rows[0]!;
    await logActivity(client, {
      type: "live_blog_updated",
      title: `Created live blog "${b.title}"`,
      description: `Status: ${b.status}`,
      href: "/admin/live-blogs",
    });
    return {
      id: b.id,
      slug: b.slug,
      title: b.title,
      summary: b.summary,
      categorySlug: b.category_slug,
      coverImage: b.image,
      coverImageAlt: b.image_alt,
      status: b.status as "live" | "ended",
      startedAt: new Date(b.started_at).toISOString(),
      updates: [] as ReturnType<typeof mapLiveUpdate>[],
    };
  });
  safeRevalidate({ liveBlogSlug: blog.slug });
  return blog;
}

export async function updateAdminLiveBlog(idOrSlug: string, patch: LiveBlogPatch) {
  const blog = await withTransaction(async (client) => {
    const existing = await getAdminLiveBlogById(client, idOrSlug);
    if (!existing) throw new AdminApiError(404, "NOT_FOUND", "Live blog not found.");
    const nextSlug = patch.slug !== undefined ? assertValidSlug(patch.slug, patch.title ?? existing.title, "live blog slug") : existing.slug;
    const category = await resolveCategoryId(client, patch.categorySlug ?? existing.category_slug);
    const nextStarted = patch.startedAt ? new Date(patch.startedAt) : new Date(existing.started_at);
    if (Number.isNaN(nextStarted.getTime())) {
      throw new AdminApiError(400, "INVALID_DATE", "Invalid start timestamp.");
    }
    const { rows } = await client.query<LiveBlogRow>(
      `UPDATE live_blogs SET
         slug = $2, title = $3, summary = $4, category_id = $5,
         status = $6, started_at = $7, image = $8, image_alt = $9
       WHERE id = $1
       RETURNING id, slug, title, summary, $10::text AS category_slug, image, image_alt, status, started_at`,
      [
        existing.id,
        nextSlug,
        patch.title ?? existing.title,
        patch.summary ?? existing.summary,
        category.id,
        patch.status ?? existing.status,
        nextStarted.toISOString(),
        patch.coverImage ?? existing.image,
        patch.coverImageAlt ?? existing.image_alt,
        category.slug,
      ]
    );
    const updatesRes = await client.query<LiveUpdateRow>(
      `SELECT id, live_blog_id, position, happened_at, title, body, article_id
         FROM live_blog_updates
        WHERE live_blog_id = $1
        ORDER BY position ASC, happened_at DESC, id ASC`,
      [existing.id]
    );
    const b = rows[0]!;
    await logActivity(client, {
      type: "live_blog_updated",
      title: `Updated live blog "${b.title}"`,
      description: `Status: ${b.status}`,
      href: "/admin/live-blogs",
    });
    return {
      id: b.id,
      slug: b.slug,
      title: b.title,
      summary: b.summary,
      categorySlug: b.category_slug,
      coverImage: b.image,
      coverImageAlt: b.image_alt,
      status: b.status as "live" | "ended",
      startedAt: new Date(b.started_at).toISOString(),
      updates: updatesRes.rows.map(mapLiveUpdate),
    };
  });
  safeRevalidate({ liveBlogSlug: blog.slug });
  return blog;
}

export async function deleteAdminLiveBlog(idOrSlug: string) {
  const slug = await withTransaction(async (client) => {
    const existing = await getAdminLiveBlogById(client, idOrSlug);
    if (!existing) throw new AdminApiError(404, "NOT_FOUND", "Live blog not found.");
    await client.query(`DELETE FROM live_blogs WHERE id = $1`, [existing.id]);
    await logActivity(client, {
      type: "live_blog_updated",
      title: `Deleted live blog "${existing.title}"`,
      description: existing.slug,
      href: "/admin/live-blogs",
    });
    return existing.slug;
  });
  safeRevalidate({ liveBlogSlug: slug });
}

export async function addAdminLiveUpdate(liveBlogIdOrSlug: string, input: LiveUpdateInput) {
  const happenedAt = input.timestamp ? new Date(input.timestamp) : new Date();
  if (Number.isNaN(happenedAt.getTime())) {
    throw new AdminApiError(400, "INVALID_DATE", "Invalid update timestamp.");
  }
  const paragraphs = splitParagraphs(input.body);
  if (!paragraphs.length) {
    throw new AdminApiError(400, "VALIDATION_ERROR", "Update body is required.");
  }
  const result = await withTransaction(async (client) => {
    const blog = await getAdminLiveBlogById(client, liveBlogIdOrSlug);
    if (!blog) throw new AdminApiError(404, "NOT_FOUND", "Live blog not found.");

    const articleId =
      input.relatedArticleId && isUuid(input.relatedArticleId) ? input.relatedArticleId : null;

    // Shift existing positions down by 1 in descending order so the newest update sits at position 0.
    const existing = await client.query<{ id: string; position: number }>(
      `SELECT id, position FROM live_blog_updates WHERE live_blog_id = $1 ORDER BY position DESC`,
      [blog.id]
    );
    const maxPos = existing.rows[0]?.position ?? -1;
    for (let i = 0; i < existing.rows.length; i++) {
      await client.query(`UPDATE live_blog_updates SET position = $2 WHERE id = $1`, [
        existing.rows[i]!.id,
        maxPos + 1000 + (existing.rows.length - i),
      ]);
    }
    const { rows } = await client.query<LiveUpdateRow>(
      `INSERT INTO live_blog_updates (live_blog_id, position, happened_at, title, body, article_id)
       VALUES ($1, 0, $2, $3, $4::jsonb, $5)
       RETURNING id, live_blog_id, position, happened_at, title, body, article_id`,
      [blog.id, happenedAt.toISOString(), input.title.trim(), JSON.stringify(paragraphs), articleId]
    );
    for (let i = 0; i < existing.rows.length; i++) {
      const rowId = existing.rows[existing.rows.length - 1 - i]!.id;
      await client.query(`UPDATE live_blog_updates SET position = $2 WHERE id = $1`, [rowId, i + 1]);
    }
    await logActivity(client, {
      type: "live_blog_updated",
      title: `Posted update to "${blog.title}"`,
      description: input.title.trim(),
      href: "/admin/live-blogs",
    });
    return { update: mapLiveUpdate(rows[0]!), slug: blog.slug };
  });
  safeRevalidate({ liveBlogSlug: result.slug });
  return result.update;
}

export async function updateAdminLiveUpdate(
  liveBlogIdOrSlug: string,
  updateId: string,
  patch: LiveUpdatePatch
) {
  if (!isUuid(updateId)) throw new AdminApiError(400, "INVALID_ID", "Invalid update ID.");
  const result = await withTransaction(async (client) => {
    const blog = await getAdminLiveBlogById(client, liveBlogIdOrSlug);
    if (!blog) throw new AdminApiError(404, "NOT_FOUND", "Live blog not found.");
    const existingRes = await client.query<LiveUpdateRow>(
      `SELECT id, live_blog_id, position, happened_at, title, body, article_id
         FROM live_blog_updates WHERE id = $1 AND live_blog_id = $2 LIMIT 1`,
      [updateId, blog.id]
    );
    const existing = existingRes.rows[0];
    if (!existing) throw new AdminApiError(404, "NOT_FOUND", "Live update not found.");

    const nextBody = patch.body !== undefined ? splitParagraphs(patch.body) : (existing.body as string[]);
    const nextTime = patch.timestamp ? new Date(patch.timestamp) : new Date(existing.happened_at);
    if (Number.isNaN(nextTime.getTime())) {
      throw new AdminApiError(400, "INVALID_DATE", "Invalid timestamp.");
    }
    const nextArticleId =
      patch.relatedArticleId !== undefined
        ? patch.relatedArticleId && isUuid(patch.relatedArticleId)
          ? patch.relatedArticleId
          : null
        : existing.article_id;

    const { rows } = await client.query<LiveUpdateRow>(
      `UPDATE live_blog_updates SET title = $2, body = $3::jsonb, happened_at = $4, article_id = $5
        WHERE id = $1
        RETURNING id, live_blog_id, position, happened_at, title, body, article_id`,
      [
        updateId,
        patch.title !== undefined ? patch.title.trim() : existing.title,
        JSON.stringify(nextBody),
        nextTime.toISOString(),
        nextArticleId,
      ]
    );
    return { update: mapLiveUpdate(rows[0]!), slug: blog.slug };
  });
  safeRevalidate({ liveBlogSlug: result.slug });
  return result.update;
}

export async function deleteAdminLiveUpdate(liveBlogIdOrSlug: string, updateId: string) {
  if (!isUuid(updateId)) throw new AdminApiError(400, "INVALID_ID", "Invalid update ID.");
  const slug = await withTransaction(async (client) => {
    const blog = await getAdminLiveBlogById(client, liveBlogIdOrSlug);
    if (!blog) throw new AdminApiError(404, "NOT_FOUND", "Live blog not found.");
    const del = await client.query(
      `DELETE FROM live_blog_updates WHERE id = $1 AND live_blog_id = $2`,
      [updateId, blog.id]
    );
    if (!del.rowCount) throw new AdminApiError(404, "NOT_FOUND", "Live update not found.");
    return blog.slug;
  });
  safeRevalidate({ liveBlogSlug: slug });
}

export async function reorderAdminLiveUpdate(
  liveBlogIdOrSlug: string,
  updateId: string,
  direction: "up" | "down"
) {
  const result = await withTransaction(async (client) => {
    const blog = await getAdminLiveBlogById(client, liveBlogIdOrSlug);
    if (!blog) throw new AdminApiError(404, "NOT_FOUND", "Live blog not found.");
    const { rows } = await client.query<LiveUpdateRow>(
      `SELECT id, live_blog_id, position, happened_at, title, body, article_id
         FROM live_blog_updates
        WHERE live_blog_id = $1
        ORDER BY position ASC, happened_at DESC, id ASC`,
      [blog.id]
    );
    const idx = rows.findIndex((r) => r.id === updateId);
    if (idx === -1) throw new AdminApiError(404, "NOT_FOUND", "Live update not found.");
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= rows.length) {
      return { slug: blog.slug, updates: rows.map(mapLiveUpdate) };
    }
    const ordered = [...rows];
    const [moved] = ordered.splice(idx, 1);
    ordered.splice(targetIdx, 0, moved!);

    // Assign high temp positions first to satisfy UNIQUE (live_blog_id, position) and CHECK (position >= 0).
    for (let i = 0; i < ordered.length; i++) {
      await client.query(`UPDATE live_blog_updates SET position = $2 WHERE id = $1`, [
        ordered[i]!.id,
        1_000_000 + i,
      ]);
    }
    for (let i = 0; i < ordered.length; i++) {
      await client.query(`UPDATE live_blog_updates SET position = $2 WHERE id = $1`, [
        ordered[i]!.id,
        i,
      ]);
    }
    return { slug: blog.slug, updates: ordered.map(mapLiveUpdate) };
  });
  safeRevalidate({ liveBlogSlug: result.slug });
  return result.updates;
}

/* ---------------- Settings: Homepage, SEO, Site ---------------- */

export async function getAdminSetting<T extends Record<string, unknown>>(
  key: "homepage" | "seo" | "site",
  fallback: T
): Promise<T> {
  const { rows } = await getPool().query<{ value: unknown }>(
    `SELECT value FROM admin_settings WHERE key = $1 LIMIT 1`,
    [key]
  );
  if (!rows[0]) return fallback;
  return { ...fallback, ...asRecord(rows[0].value) } as T;
}

export async function saveAdminSetting<T extends Record<string, unknown>>(
  key: "seo" | "site",
  value: T
): Promise<T> {
  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO admin_settings (key, value) VALUES ($1, $2::jsonb)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [key, JSON.stringify(value)]
    );
    await logActivity(client, {
      type: "settings_updated",
      title: key === "seo" ? "Updated SEO & Schema settings" : "Updated publication settings",
      description: key === "seo" ? "Global metadata & indexing rules saved." : "General site config saved.",
      href: key === "seo" ? "/admin/seo" : "/admin/settings",
    });
  });
  safeRevalidate({});
  return value;
}

export async function saveHomepageConfig(config: HomepageConfig): Promise<HomepageConfig> {
  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO admin_settings (key, value) VALUES ('homepage', $1::jsonb)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [JSON.stringify(config)]
    );

    await client.query(`UPDATE articles SET is_featured_hero = false WHERE is_featured_hero = true`);
    const heroIds = [...new Set(config.heroItems.filter((h) => h.enabled && isUuid(h.articleId)).map((h) => h.articleId))];
    if (heroIds.length) {
      await client.query(
        `UPDATE articles SET is_featured_hero = true WHERE id = ANY($1::uuid[])`,
        [heroIds]
      );
    }

    await client.query(`UPDATE articles SET trending_rank = NULL WHERE trending_rank IS NOT NULL`);
    const trendingIds = [
      ...new Set(config.trendingItems.filter((t) => t.visible && isUuid(t.articleId)).map((t) => t.articleId)),
    ].slice(0, 3);
    for (let i = 0; i < trendingIds.length; i++) {
      await client.query(`UPDATE articles SET trending_rank = $2 WHERE id = $1`, [
        trendingIds[i]!,
        i + 1,
      ]);
    }

    await logActivity(client, {
      type: "homepage_updated",
      title: "Updated Homepage curation",
      description: `${heroIds.length} hero story slot(s), ${trendingIds.length} trending slot(s).`,
      href: "/admin/homepage",
    });
  });
  safeRevalidate({});
  return config;
}

/* ---------------- Newsletter Subscribers ---------------- */

export async function listSubscribers() {
  const { rows } = await getPool().query(
    `SELECT id, email, name, source, status, subscribed_at
       FROM newsletter_subscribers
      ORDER BY subscribed_at DESC`
  );
  return rows.map((r) => ({
    id: r.id as string,
    email: r.email as string,
    name: (r.name as string) || "",
    source: r.source as string,
    status: r.status as "active" | "unsubscribed",
    subscribedAt: new Date(r.subscribed_at as Date).toISOString(),
  }));
}

export async function createSubscriber(input: SubscriberInput) {
  const { rows } = await getPool().query(
    `INSERT INTO newsletter_subscribers (email, name, source, status)
     VALUES ($1, $2, $3, $4)
     RETURNING id, email, name, source, status, subscribed_at`,
    [input.email.toLowerCase(), input.name, input.source, input.status]
  );
  const r = rows[0]!;
  return {
    id: r.id as string,
    email: r.email as string,
    name: (r.name as string) || "",
    source: r.source as string,
    status: r.status as "active" | "unsubscribed",
    subscribedAt: new Date(r.subscribed_at as Date).toISOString(),
  };
}

export async function updateSubscriber(id: string, patch: SubscriberPatch) {
  if (!isUuid(id)) throw new AdminApiError(400, "INVALID_ID", "Invalid subscriber ID.");
  const existingRes = await getPool().query(
    `SELECT id, email, name, source, status, subscribed_at FROM newsletter_subscribers WHERE id = $1 LIMIT 1`,
    [id]
  );
  const existing = existingRes.rows[0];
  if (!existing) throw new AdminApiError(404, "NOT_FOUND", "Subscriber not found.");
  const { rows } = await getPool().query(
    `UPDATE newsletter_subscribers SET name = $2, source = $3, status = $4
      WHERE id = $1
      RETURNING id, email, name, source, status, subscribed_at`,
    [
      id,
      patch.name !== undefined ? patch.name : (existing.name as string),
      patch.source ?? (existing.source as string),
      patch.status ?? (existing.status as string),
    ]
  );
  const r = rows[0]!;
  return {
    id: r.id as string,
    email: r.email as string,
    name: (r.name as string) || "",
    source: r.source as string,
    status: r.status as "active" | "unsubscribed",
    subscribedAt: new Date(r.subscribed_at as Date).toISOString(),
  };
}

export async function deleteSubscriber(id: string) {
  if (!isUuid(id)) throw new AdminApiError(400, "INVALID_ID", "Invalid subscriber ID.");
  const res = await getPool().query(`DELETE FROM newsletter_subscribers WHERE id = $1`, [id]);
  if (!res.rowCount) throw new AdminApiError(404, "NOT_FOUND", "Subscriber not found.");
}

/* ---------------- Team Members ---------------- */

export async function listTeamMembers() {
  const { rows } = await getPool().query(
    `SELECT id, name, email, role, avatar, department, status, last_active
       FROM team_members
      ORDER BY created_at ASC`
  );
  return rows.map((r) => ({
    id: r.id as string,
    name: r.name as string,
    email: r.email as string,
    role: r.role as string,
    avatar: (r.avatar as string) || "",
    department: (r.department as string) || "Editorial",
    status: r.status as "active" | "invited",
    lastActive: new Date(r.last_active as Date).toISOString(),
  }));
}

export async function createTeamMember(input: TeamInput) {
  const member = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO team_members (name, email, role, department, avatar, status)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, email, role, avatar, department, status, last_active`,
      [input.name.trim(), input.email.toLowerCase(), input.role, input.department, input.avatar, input.status]
    );
    const r = rows[0]!;
    await logActivity(client, {
      type: "settings_updated",
      title: `Invited ${r.name as string} to team`,
      description: `Role: ${r.role as string}`,
      href: "/admin/team",
    });
    return {
      id: r.id as string,
      name: r.name as string,
      email: r.email as string,
      role: r.role as string,
      avatar: (r.avatar as string) || "",
      department: (r.department as string) || "Editorial",
      status: r.status as "active" | "invited",
      lastActive: new Date(r.last_active as Date).toISOString(),
    };
  });
  return member;
}

export async function updateTeamMember(id: string, patch: TeamPatch) {
  if (!isUuid(id)) throw new AdminApiError(400, "INVALID_ID", "Invalid team member ID.");
  const existingRes = await getPool().query(
    `SELECT id, name, email, role, avatar, department, status, last_active FROM team_members WHERE id = $1 LIMIT 1`,
    [id]
  );
  const existing = existingRes.rows[0];
  if (!existing) throw new AdminApiError(404, "NOT_FOUND", "Team member not found.");
  const nextRole = patch.role ?? (existing.role as string);

  if (existing.role === "Admin" && nextRole !== "Admin") {
    const adminCount = await getPool().query<{ cnt: number }>(
      `SELECT count(*)::int AS cnt FROM team_members WHERE role = 'Admin'`
    );
    if ((adminCount.rows[0]?.cnt ?? 0) <= 1) {
      throw new AdminApiError(409, "LAST_ADMIN", "Cannot demote the last remaining Admin.");
    }
  }

  const { rows } = await getPool().query(
    `UPDATE team_members SET name = $2, role = $3, department = $4, status = $5, last_active = now()
      WHERE id = $1
      RETURNING id, name, email, role, avatar, department, status, last_active`,
    [
      id,
      patch.name ?? (existing.name as string),
      nextRole,
      patch.department ?? (existing.department as string),
      patch.status ?? (existing.status as string),
    ]
  );
  const r = rows[0]!;
  return {
    id: r.id as string,
    name: r.name as string,
    email: r.email as string,
    role: r.role as string,
    avatar: (r.avatar as string) || "",
    department: (r.department as string) || "Editorial",
    status: r.status as "active" | "invited",
    lastActive: new Date(r.last_active as Date).toISOString(),
  };
}

export async function deleteTeamMember(id: string) {
  if (!isUuid(id)) throw new AdminApiError(400, "INVALID_ID", "Invalid team member ID.");
  await withTransaction(async (client) => {
    const existingRes = await client.query<{ id: string; name: string; role: string }>(
      `SELECT id, name, role FROM team_members WHERE id = $1 LIMIT 1`,
      [id]
    );
    const existing = existingRes.rows[0];
    if (!existing) throw new AdminApiError(404, "NOT_FOUND", "Team member not found.");
    if (existing.role === "Admin") {
      const adminCount = await client.query<{ cnt: number }>(
        `SELECT count(*)::int AS cnt FROM team_members WHERE role = 'Admin'`
      );
      if ((adminCount.rows[0]?.cnt ?? 0) <= 1) {
        throw new AdminApiError(409, "LAST_ADMIN", "Cannot remove the last remaining Admin.");
      }
    }
    await client.query(`DELETE FROM team_members WHERE id = $1`, [id]);
    await logActivity(client, {
      type: "settings_updated",
      title: `Removed ${existing.name} from team`,
      description: `Former role: ${existing.role}`,
      href: "/admin/team",
    });
  });
}

/* ---------------- Bootstrap ---------------- */

export async function getAdminBootstrap() {
  const [
    articles,
    authors,
    categories,
    tags,
    liveBlogs,
    subscribers,
    teamMembers,
    activities,
    homepageConfig,
    seoConfig,
    siteSettings,
  ] = await Promise.all([
    listAdminArticles(),
    listAdminAuthors(),
    listAdminCategories(),
    listAdminTags(),
    listAdminLiveBlogs(),
    listSubscribers(),
    listTeamMembers(),
    listActivities(30),
    getAdminSetting("homepage", DEFAULT_HOMEPAGE_CONFIG),
    getAdminSetting("seo", DEFAULT_SEO_CONFIG),
    getAdminSetting("site", DEFAULT_SITE_SETTINGS),
  ]);

  return {
    articles,
    authors,
    categories,
    tags,
    liveBlogs,
    subscribers,
    teamMembers,
    activities,
    homepageConfig,
    seoConfig,
    siteSettings,
  };
}

/* ---------------- Analytics ---------------- */

function parseDateOnly(raw?: string | null): Date | null {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const d = new Date(`${raw}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function getAdminAnalytics(options: {
  range?: string | null;
  start?: string | null;
  end?: string | null;
}) {
  const pool = getPool();
  const now = new Date();
  const endUtc = parseDateOnly(options.end) ?? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  let days = 30;
  if (options.range === "7d") days = 7;
  else if (options.range === "90d") days = 90;
  const parsedStart = parseDateOnly(options.start);
  const startUtc = parsedStart && parsedStart <= endUtc
    ? new Date(Math.max(parsedStart.getTime(), endUtc.getTime() - 179 * 86_400_000))
    : new Date(endUtc.getTime() - (days - 1) * 86_400_000);
  const endInclusive = new Date(endUtc.getTime() + 86_400_000 - 1);

  const [
    countsRes,
    mediaCountRes,
    seriesRes,
    catRes,
    topRes,
    newsPriorRes,
    newsGrowthRes,
  ] = await Promise.all([
    pool.query(`
      SELECT
        (SELECT count(*)::int FROM articles) AS total_articles,
        (SELECT count(*)::int FROM articles WHERE status = 'published') AS published_count,
        (SELECT count(*)::int FROM articles WHERE status = 'draft') AS draft_count,
        (SELECT count(*)::int FROM articles WHERE status = 'scheduled') AS scheduled_count,
        (SELECT count(*)::int FROM articles WHERE status = 'in_review') AS in_review_count,
        (SELECT count(*)::int FROM articles WHERE status = 'archived') AS archived_count,
        (SELECT COALESCE(sum(views), 0)::int FROM articles) AS total_article_views,
        (SELECT count(*)::int FROM authors) AS authors_count,
        (SELECT count(*)::int FROM categories) AS categories_count,
        (SELECT count(*)::int FROM tags) AS tags_count,
        (SELECT count(*)::int FROM live_blogs) AS live_blogs_count,
        (SELECT count(*)::int FROM newsletter_subscribers) AS total_subscribers,
        (SELECT count(*)::int FROM newsletter_subscribers WHERE status = 'active') AS active_subscribers,
        (SELECT count(*)::int FROM newsletter_subscribers WHERE status = 'unsubscribed') AS unsubscribed_count
    `),
    pool.query<{ cnt: number }>(`SELECT count(*)::int AS cnt FROM media_assets WHERE status = 'ready'`).catch(() => ({ rows: [{ cnt: 0 }] })),
    pool.query<{ day: Date; published_count: number; views: number }>(
      `SELECT date_trunc('day', COALESCE(published_at, created_at))::date AS day,
              count(*) FILTER (WHERE status = 'published')::int AS published_count,
              COALESCE(sum(views), 0)::int AS views
         FROM articles
        WHERE COALESCE(published_at, created_at) BETWEEN $1 AND $2
        GROUP BY 1
        ORDER BY 1 ASC`,
      [startUtc.toISOString(), endInclusive.toISOString()]
    ),
    pool.query<{ slug: string; name: string; article_count: number; published_count: number; views: number }>(
      `SELECT c.slug, c.name,
              count(a.id)::int AS article_count,
              count(a.id) FILTER (WHERE a.status = 'published')::int AS published_count,
              COALESCE(sum(a.views), 0)::int AS views
         FROM categories c
         LEFT JOIN articles a ON a.category_id = c.id
        GROUP BY c.id
        ORDER BY published_count DESC, views DESC, c.name ASC`
    ),
    pool.query<{
      id: string;
      slug: string;
      title: string;
      category_slug: string;
      published_at: Date | null;
      views: number;
      reading_minutes: number | null;
    }>(
      `SELECT a.id, a.slug, a.title, c.slug AS category_slug, a.published_at, a.views, a.reading_minutes
         FROM articles a
         JOIN categories c ON c.id = a.category_id
        WHERE a.status = 'published'
        ORDER BY a.views DESC, a.published_at DESC NULLS LAST
        LIMIT 10`
    ),
    pool.query<{ cnt: number }>(
      `SELECT count(*)::int AS cnt
         FROM newsletter_subscribers
        WHERE subscribed_at < date_trunc('month', now()) - interval '5 months'`
    ),
    pool.query<{ month: Date; new_count: number }>(
      `SELECT date_trunc('month', subscribed_at)::date AS month,
              count(*)::int AS new_count
         FROM newsletter_subscribers
        WHERE subscribed_at >= date_trunc('month', now()) - interval '5 months'
        GROUP BY 1
        ORDER BY 1 ASC`
    ),
  ]);

  const c = countsRes.rows[0] ?? {};
  const byDay = new Map<string, { publishedCount: number; views: number }>();
  for (const r of seriesRes.rows) {
    const key = new Date(r.day).toISOString().slice(0, 10);
    byDay.set(key, { publishedCount: Number(r.published_count), views: Number(r.views) });
  }

  const series: Array<{
    date: string;
    label: string;
    pageViews: number;
    uniqueVisitors: number;
    sessions: number;
    publishedCount: number;
  }> = [];
  for (let t = startUtc.getTime(); t <= endUtc.getTime(); t += 86_400_000) {
    const d = new Date(t);
    const key = d.toISOString().slice(0, 10);
    const entry = byDay.get(key);
    series.push({
      date: key,
      label: d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
      pageViews: entry?.views ?? 0,
      uniqueVisitors: 0,
      sessions: 0,
      publishedCount: entry?.publishedCount ?? 0,
    });
  }

  const monthMap = new Map<string, number>();
  for (const r of newsGrowthRes.rows) {
    monthMap.set(new Date(r.month).toISOString().slice(0, 7), Number(r.new_count));
  }
  const newsletterGrowth: Array<{ month: string; newSubscribers: number; total: number }> = [];
  let running = Number(newsPriorRes.rows[0]?.cnt ?? 0);
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    const added = monthMap.get(key) ?? 0;
    running += added;
    newsletterGrowth.push({
      month: d.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
      newSubscribers: added,
      total: running,
    });
  }

  return {
    range: options.range ?? "30d",
    startDate: startUtc.toISOString().slice(0, 10),
    endDate: endUtc.toISOString().slice(0, 10),
    trackingAvailable: false,
    counts: {
      totalArticles: Number(c.total_articles ?? 0),
      publishedCount: Number(c.published_count ?? 0),
      draftCount: Number(c.draft_count ?? 0),
      scheduledCount: Number(c.scheduled_count ?? 0),
      inReviewCount: Number(c.in_review_count ?? 0),
      archivedCount: Number(c.archived_count ?? 0),
      totalArticleViews: Number(c.total_article_views ?? 0),
      authorsCount: Number(c.authors_count ?? 0),
      categoriesCount: Number(c.categories_count ?? 0),
      tagsCount: Number(c.tags_count ?? 0),
      liveBlogsCount: Number(c.live_blogs_count ?? 0),
      mediaCount: Number(mediaCountRes.rows[0]?.cnt ?? 0),
      totalSubscribers: Number(c.total_subscribers ?? 0),
      activeSubscribers: Number(c.active_subscribers ?? 0),
      unsubscribedCount: Number(c.unsubscribed_count ?? 0),
    },
    series,
    categoryBreakdown: catRes.rows.map((r) => ({
      slug: r.slug,
      name: r.name,
      articleCount: Number(r.article_count),
      publishedCount: Number(r.published_count),
      views: Number(r.views),
    })),
    topArticles: topRes.rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      categorySlug: r.category_slug,
      publishedAt: r.published_at ? new Date(r.published_at).toISOString().slice(0, 10) : "",
      views: Number(r.views),
      readingMinutes: Number(r.reading_minutes ?? 5),
    })),
    newsletterGrowth,
  };
}
