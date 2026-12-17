import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

const { Client } = pg;
const connectionString = process.env.DATABASE_URL;
const target = connectionString ? new URL(connectionString) : null;
if (process.env.DB_ENVIRONMENT !== "test" || !target ||
    !["127.0.0.1", "localhost", "::1"].includes(target.hostname) ||
    !target.pathname.toLowerCase().includes("test")) {
  throw new Error("Query integration tests require DB_ENVIRONMENT=test and a loopback database with 'test' in its name.");
}

const client = new Client({ connectionString, application_name: "klientyora-query-tests" });
const token = randomUUID().replaceAll("-", "");
const authorSlug = `test-author-${token}`;
const slugs = [`test-published-a-${token}`, `test-published-b-${token}`, `test-draft-${token}`, `test-scheduled-${token}`];
const liveSlug = `test-live-${token}`;
const insertedIds = [];
let appPool;
let getPool;
let liveBlogId;
const content = {
  schemaVersion: 1,
  keyTakeaways: ["quantumfindercontenttoken"],
  sections: [{ id: "intro", heading: "Integration fixture", paragraphs: ["backend query test"] }],
  sources: [],
  tags: [],
};

try {
  await client.connect();
  const initial = await client.query(`
    SELECT (SELECT count(*)::int FROM categories) AS categories,
           (SELECT count(*)::int FROM authors) AS authors,
           (SELECT count(*)::int FROM articles) AS articles,
           (SELECT count(*)::int FROM live_blogs) AS live_blogs`);
  assert.equal(initial.rows[0].categories, 6, "six categories are seeded");
  assert.equal(initial.rows[0].authors, 0, "dummy authors are not seeded");
  assert.equal(initial.rows[0].articles, 0, "dummy articles are not seeded");
  assert.equal(initial.rows[0].live_blogs, 0, "dummy live blogs are not seeded");

  const category = await client.query("SELECT id FROM categories WHERE slug = $1", ["artificial-intelligence"]);
  assert.equal(category.rowCount, 1, "article category exists");
  const author = await client.query(
    `INSERT INTO authors (slug, name, role, biography, expertise)
     VALUES ($1, 'Query Test Author', 'Reporter', 'Temporary integration fixture', '[]'::jsonb)
     RETURNING id`, [authorSlug]
  );
  const authorId = author.rows[0].id;

  const createArticle = async (slug, status, publishedAt, featured = false, trendingRank = null) => {
    const { rows } = await client.query(
      `INSERT INTO articles (slug, title, subtitle, excerpt, category_id, author_id,
        subtopic, status, published_at, image, image_alt, reading_minutes, content, is_featured_hero, trending_rank)
       VALUES ($1, $2, 'Query subtitle', 'Query excerpt', $3, $4, 'AI Agents', $5,
        $6, '/test/article.png', 'Test image', 4, $7::jsonb, $8, $9) RETURNING id`,
      [slug, `Backend query ${token}`, category.rows[0].id, authorId, status, publishedAt,
        JSON.stringify(content), featured, trendingRank]
    );
    insertedIds.push(rows[0].id);
  };

  const due = new Date(Date.now() - 60_000).toISOString();
  const future = new Date(Date.now() + 86_400_000).toISOString();
  await createArticle(slugs[0], "published", due, true, 1);
  await createArticle(slugs[1], "published", due, false, 2);
  await createArticle(slugs[2], "draft", due);
  await createArticle(slugs[3], "scheduled", future);
  const live = await client.query(
    `INSERT INTO live_blogs (slug, title, summary, category_id, status, started_at, image, image_alt)
     VALUES ($1, 'Live test', 'Temporary live blog fixture', $2, 'live', $3, '/test/live.png', 'Test image')
     RETURNING id`, [liveSlug, category.rows[0].id, due]
  );
  liveBlogId = live.rows[0].id;
  await client.query(
    `INSERT INTO live_blog_updates (live_blog_id, position, happened_at, title, body, article_id)
     VALUES ($1, 0, $2, 'Published update', '["test update"]'::jsonb,
       (SELECT id FROM articles WHERE slug = $3))`, [liveBlogId, due, slugs[0]]
  );

  const query = await import("../src/queries/articles.ts");
  const authors = await import("../src/queries/authors.ts");
  const categories = await import("../src/queries/categories.ts");
  const liveBlogs = await import("../src/queries/live-blogs.ts");
  ({ getPool } = await import("../src/db.ts"));
  appPool = getPool();
  const [published, featured, trending, found, draft, scheduled, related, authorArticles, byCategory, search, home] = await Promise.all([
    query.listArticles({ limit: 10, category: "artificial-intelligence" }),
    query.getFeaturedArticles(),
    query.getTrendingArticles(),
    query.getArticleBySlug(slugs[0]),
    query.getArticleBySlug(slugs[2]),
    query.getArticleBySlug(slugs[3]),
    query.getRelatedArticles(slugs[0]),
    authors.listAuthorArticles(authorSlug, 10),
    categories.listCategoryArticles("artificial-intelligence", { limit: 10 }),
    query.searchArticles({ query: "quantumfindercontenttoken" }),
    query.getHomeContent(),
  ]);
  assert.deepEqual(published.items.map((item) => item.slug).sort(), slugs.slice(0, 2).sort(), "public listing excludes draft and scheduled content");
  assert.equal(featured[0]?.slug, slugs[0], "featured selector returns featured published content");
  assert.equal(trending.length, 2, "trending selector returns curated ranks");
  assert.equal(found?.content.schemaVersion, 1, "detail lookup returns validated full content");
  assert.equal(JSON.stringify(published.items).includes("schemaVersion"), false, "summary responses omit article content");
  assert.equal(draft, null, "draft detail is private");
  assert.equal(scheduled, null, "future scheduled detail is private");
  assert.equal(await query.getArticleBySlug("missing' OR 1=1 --"), null, "slug input is treated as a parameterized value");
  assert.equal(related.items?.some((item) => item.slug === slugs[1]) ?? related.some((item) => item.slug === slugs[1]), true, "related query returns same-category published article");
  assert.equal(authorArticles.items.length, 2, "author profile query returns multiple published articles");
  assert.equal(byCategory.items.length, 2, "category listing filters to published content");
  assert.equal(search.items.length, 2, "full-text search finds matching published content");
  assert.equal(home.latest.some((item) => slugs.includes(item.slug)), true, "home query returns compact latest items");
  const profile = await authors.getAuthorBySlug(authorSlug);
  assert.equal(profile?.slug, authorSlug, "author profile is retrievable by unique slug");
  assert.equal(getPool(), appPool, "query layer reuses one pooled connection manager");
  const liveBlog = await liveBlogs.getLiveBlogBySlug(liveSlug);
  assert.equal(liveBlog?.updates[0]?.articleSlug, slugs[0], "live update links a published article");
  assert.equal(liveBlog?.updates[0]?.articleTitle, `Backend query ${token}`, "live update includes compact published article title");
  console.log("Query integration tests passed: public filtering, summaries, detail, author, category, featured, trending, related, search, home.");
} finally {
  if (client._connected) {
    if (liveBlogId) await client.query("DELETE FROM live_blogs WHERE id = $1", [liveBlogId]);
    if (insertedIds.length) await client.query("DELETE FROM articles WHERE id = ANY($1::uuid[])", [insertedIds]);
    await client.query("DELETE FROM authors WHERE slug = $1", [authorSlug]);
    await client.end();
  }
  await appPool?.end();
}
