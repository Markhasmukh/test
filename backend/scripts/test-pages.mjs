import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

const { Client } = pg;
const connectionString = process.env.DATABASE_URL;
const target = connectionString ? new URL(connectionString) : null;
const baseUrl = process.env.TEST_SITE_URL || "http://127.0.0.1:3017";
if (process.env.DB_ENVIRONMENT !== "test" || !target ||
    !["127.0.0.1", "localhost", "::1"].includes(target.hostname) ||
    !target.pathname.toLowerCase().includes("test")) {
  throw new Error("Page integration tests require DB_ENVIRONMENT=test and a loopback database with 'test' in its name.");
}

const client = new Client({ connectionString, application_name: "klientyora-page-tests" });
const token = randomUUID().replaceAll("-", "");
const authorSlug = `page-test-author-${token}`;
const articleSlug = `page-test-article-${token}`;
const draftSlug = `page-test-draft-${token}`;
const blogSlug = `page-test-live-${token}`;
let authorId;
let articleId;
let blogId;

try {
  await client.connect();
  const category = await client.query("SELECT id FROM categories WHERE slug = 'artificial-intelligence'");
  const author = await client.query(
    `INSERT INTO authors (slug, name, role, biography, avatar, expertise, social_links)
     VALUES ($1, 'Editorial Integration Author', 'Senior Editor', 'Real author profile fixture',
       '/images/authors/mark.png', '["AI systems"]'::jsonb, '{"linkedin":"https://www.linkedin.com/company/klientyora"}'::jsonb)
     RETURNING id`, [authorSlug]
  );
  authorId = author.rows[0].id;
  const content = {
    schemaVersion: 1,
    keyTakeaways: ["Integration tests exercise published delivery."],
    sections: [{ id: "intro", heading: "Editorial integration", paragraphs: ["Published content reaches the existing article design."] }],
    faqs: [{ question: "Is this public?", answer: "Only on the isolated test database." }],
    sources: [], tags: ["Integration"],
  };
  const insertArticle = async (slug, status) => {
    const { rows } = await client.query(
      `INSERT INTO articles (slug, title, subtitle, excerpt, category_id, author_id, subtopic,
        status, published_at, image, image_alt, reading_minutes, content, is_featured_hero,
        trending_rank, seo_title, seo_description, canonical_url)
       VALUES ($1, $2, 'Integration subtitle', 'Integration excerpt', $3, $4, 'AI Agents',
         $5, CASE WHEN $5 = 'scheduled' THEN now() + interval '1 day' ELSE now() - interval '1 day' END,
         '/images/articles/hero-ai-agents.jpg', 'Integration test art', 5, $6::jsonb,
         $7, $8, 'Editorial SEO title', 'Editorial SEO description', $9)
       RETURNING id`,
      [slug, `Integration Article ${token}`, category.rows[0].id, authorId, status,
        JSON.stringify(content), status === "published", status === "published" ? 1 : null,
        `https://klientyora.com/articles/${slug}`]
    );
    if (status === "published") articleId = rows[0].id;
  };
  await insertArticle(articleSlug, "published");
  await insertArticle(draftSlug, "draft");
  const blog = await client.query(
    `INSERT INTO live_blogs (slug, title, summary, category_id, status, started_at, image, image_alt)
     VALUES ($1, 'Integration Live Blog', 'Live blog fixture', $2, 'live', now() - interval '1 hour',
       '/images/articles/hero-ai-agents.jpg', 'Live blog fixture image') RETURNING id`,
    [blogSlug, category.rows[0].id]
  );
  blogId = blog.rows[0].id;
  await client.query(
    `INSERT INTO live_blog_updates (live_blog_id, position, happened_at, title, body, article_id)
     VALUES ($1, 0, now() - interval '10 minutes', 'Published article update', '["Update content"]'::jsonb, $2)`,
    [blogId, articleId]
  );

  const get = async (path) => {
    const response = await fetch(`${baseUrl}${path}`);
    return { response, body: await response.text() };
  };
  const paths = ["/", `/category/artificial-intelligence`, `/articles/${articleSlug}`,
    `/authors/${authorSlug}`, `/search?q=${token}`, "/sitemap.xml", "/rss.xml", `/live/${blogSlug}`];
  const pages = await Promise.all(paths.map(get));
  for (const page of pages) assert.equal(page.response.status, 200, `expected 200 for ${page.response.url}`);
  assert.match(pages[0].body, new RegExp(articleSlug), "homepage includes the database-backed featured article");
  assert.match(pages[2].body, new RegExp(`Integration Article ${token}`), "article page renders database content");
  assert.match(pages[2].body, new RegExp(`Editorial SEO title`), "article metadata uses editorial SEO values");
  assert.match(pages[2].body, new RegExp(`/authors/${authorSlug}`), "article links to its real author profile");
  assert.match(pages[3].body, new RegExp(`Editorial Integration Author`), "author page renders a database profile");
  assert.match(pages[3].body, new RegExp(articleSlug), "author page lists its published article");
  assert.match(pages[4].body, new RegExp(`Integration Article ${token}`), "search page returns database-backed results");
  assert.match(pages[5].body, new RegExp(articleSlug), "sitemap includes published content");
  assert.match(pages[6].body, new RegExp(articleSlug), "RSS feed includes published content");
  assert.match(pages[7].body, new RegExp(`Published article update`), "live blog page renders its published update");
  const draft = await fetch(`${baseUrl}/articles/${draftSlug}`);
  assert.equal(draft.status, 404, "draft article route remains private");
  const searchApi = await fetch(`${baseUrl}/api/v1/search?q=${token}`);
  const searchData = await searchApi.json();
  assert.equal(searchApi.status, 200);
  assert.ok(searchData.data.some((item) => item.slug === articleSlug), "search API returns the published article");
  const categoryApi = await fetch(`${baseUrl}/api/v1/categories/artificial-intelligence/articles?limit=1`);
  const categoryData = await categoryApi.json();
  assert.equal(categoryApi.status, 200);
  assert.ok(categoryData.data.some((item) => item.slug === articleSlug), "category API returns published content");
  const invalidPage = await fetch(`${baseUrl}/api/v1/categories/artificial-intelligence/articles?limit=999`);
  assert.equal(invalidPage.status, 400, "invalid pagination is rejected");
  const missingCategory = await fetch(`${baseUrl}/api/v1/categories/not-a-category/articles`);
  assert.equal(missingCategory.status, 404, "unknown categories return not found");
  console.log("Page integration tests passed: homepage, category, article, author, search, sitemap, RSS, live blog, private draft, API pagination.");
} finally {
  if (client._connected) {
    if (blogId) await client.query("DELETE FROM live_blogs WHERE id = $1", [blogId]);
    if (articleId) await client.query("DELETE FROM articles WHERE id = $1", [articleId]);
    if (draftSlug) await client.query("DELETE FROM articles WHERE slug = $1", [draftSlug]);
    if (authorId) await client.query("DELETE FROM authors WHERE id = $1", [authorId]);
    await client.end();
  }
}
