import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { requireAdmin } from "../../src/admin/auth.ts";
import {
  adminArticleInputSchema,
  adminArticlePatchSchema,
  adminAuthorInputSchema,
  adminAuthorPatchSchema,
  adminCategoryPatchSchema,
  adminLiveBlogPatchSchema,
  adminSubscriberInputSchema,
  adminTagPatchSchema,
  adminTeamInputSchema,
  buildArticleContent,
  homepageConfigSchema,
  slugifyValue,
} from "../../src/admin/schemas.ts";
import { articleContentSchema } from "../../src/schemas/content.ts";

const ORIGINAL_ADMIN = process.env.ADMIN_API_TOKEN;
const ORIGINAL_MEDIA = process.env.MEDIA_ADMIN_TOKEN;
const VALID_TOKEN = "a".repeat(40);
const OTHER_TOKEN = "b".repeat(40);

afterEach(() => {
  if (ORIGINAL_ADMIN === undefined) delete process.env.ADMIN_API_TOKEN;
  else process.env.ADMIN_API_TOKEN = ORIGINAL_ADMIN;
  if (ORIGINAL_MEDIA === undefined) delete process.env.MEDIA_ADMIN_TOKEN;
  else process.env.MEDIA_ADMIN_TOKEN = ORIGINAL_MEDIA;
});

function makeReq(auth?: string): Request {
  const headers = new Headers();
  if (auth) headers.set("Authorization", auth);
  return new Request("http://127.0.0.1:3001/api/v1/admin/bootstrap", { headers });
}

describe("requireAdmin", () => {
  it("fails closed with 503 when neither token is configured or too short", () => {
    delete process.env.ADMIN_API_TOKEN;
    delete process.env.MEDIA_ADMIN_TOKEN;
    const res = requireAdmin(makeReq(`Bearer ${VALID_TOKEN}`));
    assert.ok(res);
    assert.equal(res.status, 503);

    process.env.ADMIN_API_TOKEN = "short-token";
    const res2 = requireAdmin(makeReq("Bearer short-token"));
    assert.ok(res2);
    assert.equal(res2.status, 503);
  });

  it("rejects missing or invalid Bearer tokens with 401", () => {
    process.env.ADMIN_API_TOKEN = VALID_TOKEN;
    const missing = requireAdmin(makeReq());
    assert.ok(missing);
    assert.equal(missing.status, 401);

    const wrong = requireAdmin(makeReq(`Bearer ${OTHER_TOKEN}`));
    assert.ok(wrong);
    assert.equal(wrong.status, 401);
  });

  it("accepts ADMIN_API_TOKEN and falls back to MEDIA_ADMIN_TOKEN", () => {
    process.env.ADMIN_API_TOKEN = VALID_TOKEN;
    process.env.MEDIA_ADMIN_TOKEN = OTHER_TOKEN;
    assert.equal(requireAdmin(makeReq(`Bearer ${VALID_TOKEN}`)), null);
    assert.equal(requireAdmin(makeReq(`Bearer ${OTHER_TOKEN}`))?.status, 401);

    delete process.env.ADMIN_API_TOKEN;
    assert.equal(requireAdmin(makeReq(`Bearer ${OTHER_TOKEN}`)), null);
  });
});

describe("admin schemas & buildArticleContent", () => {
  it("slugifyValue produces clean URL-safe slugs", () => {
    assert.equal(slugifyValue("  AI Agents: 2026 Guide! "), "ai-agents-2026-guide");
    assert.equal(slugifyValue("foo__bar--baz"), "foo-bar-baz");
  });

  it("buildArticleContent converts rich blocks to valid schemaVersion 1 ArticleContent", () => {
    const content = buildArticleContent({
      blocks: [
        { type: "h2", text: "Overview" },
        { type: "paragraph", text: "Lead paragraph." },
        { type: "blockquote", quote: "Measured insight.", attribution: "CTO" },
        { type: "unorderedList", items: ["Item A", "  ", "Item B"] },
        { type: "codeBlock", language: "ts", filename: "a.ts", code: "const x = 1;" },
        { type: "table", headers: ["Metric", "Value"], rows: [["P95", "18ms"]] },
        { type: "callout", title: "Note", body: "Key callout." },
        { type: "h3", text: "Case Study" },
        { type: "caseStudy", title: "Rollout", context: "ctx", outcome: "out", metrics: "2x" },
        { type: "expertCommentary", quote: "Sharp", expertName: "Dr. Lin", expertRole: "Lead" },
        { type: "alsoRead", mode: "manual", articleSlug: "other-story", articleTitle: "Other" },
      ],
      keyTakeaways: ["  Takeaway 1 ", ""],
      faqs: [{ question: "Why?", answer: "Because." }, { question: "", answer: "skip" }],
      sources: [
        { title: "Valid", publisher: "Klientyora", url: "https://example.com/report" },
        { title: "Bad", publisher: "Evil", url: "javascript:alert(1)" },
      ],
      tags: ["AI Agents", "Zero Trust"],
    });

    const parsed = articleContentSchema.safeParse(content);
    assert.equal(parsed.success, true);
    assert.equal(content.schemaVersion, 1);
    assert.deepEqual(content.keyTakeaways, ["Takeaway 1"]);
    assert.equal(content.sections.length, 2);
    assert.equal(content.faqs?.length, 1);
    assert.equal(content.sources.length, 1);
    assert.deepEqual(content.tags, ["ai-agents", "zero-trust"]);
  });

  it("validates core admin input schemas strictly", () => {
    assert.equal(
      adminArticleInputSchema.safeParse({
        slug: "test-article",
        title: "Test Article",
        categorySlug: "artificial-intelligence",
        authorId: "author-1",
      }).success,
      true
    );
    assert.equal(
      adminArticleInputSchema.safeParse({
        slug: "test",
        title: "Bad Status",
        categorySlug: "artificial-intelligence",
        authorId: "author-1",
        status: "bogus",
      }).success,
      false
    );
    assert.equal(
      adminAuthorInputSchema.safeParse({
        slug: "ada",
        name: "Ada Lovelace",
        role: "Editor",
      }).success,
      true
    );
    assert.equal(
      adminCategoryPatchSchema.safeParse({ accentHex: "#315BFF", visible: false }).success,
      true
    );
    assert.equal(
      adminCategoryPatchSchema.safeParse({ accentHex: "not-a-color" }).success,
      false
    );
    assert.equal(
      adminSubscriberInputSchema.safeParse({ email: "Reader@Example.com" }).data?.email,
      "reader@example.com"
    );
    assert.equal(
      adminTeamInputSchema.safeParse({ name: "Sam", email: "sam@example.com", role: "Admin" }).success,
      true
    );
    assert.equal(
      homepageConfigSchema.safeParse({
        heroItems: [],
        trendingItems: [],
        latestSection: { title: "Latest", count: 12, showCategoryTabs: true },
        exploreInDepth: { visible: true, heading: "Explore", description: "", categoryOrder: [] },
        categorySections: [],
        newsletterBanner: { enabled: true, headline: "", description: "", ctaLabel: "Join" },
      }).success,
      true
    );
  });

  it("patch schemas do not inject default empty values for omitted fields", () => {
    assert.deepEqual(adminArticlePatchSchema.parse({ status: "published" }), { status: "published" });
    assert.deepEqual(adminAuthorPatchSchema.parse({ location: "NYC" }), { location: "NYC" });
    assert.deepEqual(adminTagPatchSchema.parse({ name: "AI" }), { name: "AI" });
    assert.deepEqual(adminLiveBlogPatchSchema.parse({ status: "ended" }), { status: "ended" });
  });
});
