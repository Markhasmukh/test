# Phase 2 — Revised database foundation plan

**Status:** Historical planning document. The current two-workspace layout and run instructions are documented in [ARCHITECTURE.md](./ARCHITECTURE.md); details below describe the earlier single-app assumption.

## 1. Scope and data policy

Build the PostgreSQL foundation for the existing Next.js application. The existing articles, authors, and live blogs are demonstration data only. They will **not** be imported into a permanent database, and no demonstration record will be represented as published editorial content. The six category definitions are retained as initial category configuration. Existing `src/data` files stay available, unchanged, for visual testing until Phase 4 integration has passed verification; deletion is deferred to Phase 6.

The backend remains inside this Next.js app. Put server-only query/pool/schema code in `src/backend/`; keep SQL migrations and a reviewed category bootstrap in `backend/`; keep Next.js handlers under `src/app/api/`. Server Components call backend query functions directly. No separate service, Redis, search cluster, media upload, editor auth, newsletter subscriber table, or production database is part of this phase.

## 2. Database target gate

No production database may be selected or contacted under this plan. The workspace has Docker CLI installed, but the Docker engine is not running; `psql` is not available, and there is no database environment configuration in the workspace. Therefore actual PostgreSQL migration and integration tests cannot yet be run here.

Before implementation, select and explicitly configure a **non-production** target:

- Preferred local option: PostgreSQL in a developer-controlled local Docker engine/container, bound to loopback only, with a disposable named volume and a local-only credential. Do not publish its port on a public interface.
- Alternative: an explicitly identified staging database with non-production credentials and documented host/TLS/pooler details.
- Runtime must be Node.js, not Edge, for `pg` use.
- Deployment model (long-lived Node or serverless) must be known before final pool sizing. Serverless generally needs a provider-supported pooler and a very small per-process pool.

No credentials are requested or stored in this document. Do not point tooling at production. Migration scripts will reject `DB_ENVIRONMENT=production` and require an explicit non-production environment label.

## 3. Schema proposal

Use PostgreSQL UUID primary keys, `timestamptz`, foreign keys, check constraints, and unique stable slugs. Keep rich content as validated, versioned JSONB so the data model is independent of React components and can support the later editor. Do not store JSX or frontend component names.

### `categories`

`id uuid PK`, `slug text UNIQUE NOT NULL`, `name text NOT NULL`, `short_name`, `nav_label`, `explore_card_label`, `tagline`, `description`, `editorial_focus`, `subtopics jsonb` (ordered string array), `hero_image`, `explore_card_image`, `meta_title`, `meta_description`, `presentation jsonb` (existing visual tokens retained as configuration), `created_at`, `updated_at`.

Bootstrap only the six approved category definitions from `src/data/categories.ts`. This category seed is idempotent and reviewed; unlike demo article content, category configuration is intended to persist.

### `authors`

`id uuid PK`, `slug text UNIQUE NOT NULL`, `name text NOT NULL`, `role`, `biography`, `avatar`, `expertise jsonb`, `location`, `social_links jsonb`, `created_at`, `updated_at`. Start empty. Do not seed the four dummy authors.

### `articles`

`id uuid PK`, `slug text UNIQUE NOT NULL`, `title text NOT NULL`, `hero_title_prefix text NULL`, `hero_title_highlight text NULL`, `subtitle`, `excerpt`, `category_id uuid NOT NULL FK`, `author_id uuid NOT NULL FK`, `subtopic`, `status text CHECK draft/scheduled/published`, `published_at timestamptz NULL`, `created_at`, `updated_at`, `image text NULL`, `image_alt text NULL`, `reading_minutes integer NULL CHECK > 0`, `is_featured_hero boolean NOT NULL DEFAULT false`, `trending_rank smallint NULL CHECK 1..3`, `is_featured_latest boolean NOT NULL DEFAULT false`, `seo jsonb NOT NULL DEFAULT '{}'`, `content jsonb NOT NULL`.

`content` shape, versioned with `schemaVersion: 1`: ordered key takeaways; sections containing id, heading, paragraph strings, optional bullet strings, code block (language/filename/code), table (headers/rows), and callout (title/body); optional FAQs; sources; and tags. Zod validates the full object. Optional data stays absent when not supplied. SEO JSON stores actual title, description, canonical URL, and Open Graph image only when editorially set; defaults may be derived at read time. No demo records are inserted.

Status rules: new rows default to `draft`. A row is publicly eligible only when `status='published' AND published_at <= current_timestamp`. `scheduled` and `draft` remain private. A future publishing workflow must set state and date transactionally; no publishing endpoint/editor is built now.

### `tags`, `article_tags`

`tags(id uuid PK, slug text UNIQUE NOT NULL, name text NOT NULL, created_at timestamptz NOT NULL)`.

`article_tags(article_id uuid FK ON DELETE CASCADE, tag_id uuid FK ON DELETE RESTRICT, position integer CHECK >= 0, PRIMARY KEY(article_id, tag_id), UNIQUE(article_id, position))`. Keeps tag filtering relational and preserves author order.

### Live blog decision

Live blogs are visible in the current article sidebar and have a `/live/[slug]` route, so the feature is real frontend functionality, even though its current records are dummy. Add empty `live_blogs` and `live_blog_updates` tables in this foundation to support future real events without migrating those samples:

- `live_blogs(id uuid PK, slug text UNIQUE, title, summary, category_id FK, status CHECK live/ended, started_at timestamptz, image, image_alt, created_at, updated_at)`.
- `live_blog_updates(id uuid PK, live_blog_id FK ON DELETE CASCADE, position integer CHECK >= 0, happened_at timestamptz, title NULL, body jsonb string array, article_id uuid NULL FK ON DELETE SET NULL, created_at, UNIQUE(live_blog_id, position))`.

No sample live blog or update rows are seeded. Future APIs return only intentionally public live-blog content and associated published articles.

### Deferred

No media table or upload path now: existing static image paths remain usable during transition. No newsletter subscriber table until system-of-record, consent, and confirmation behavior are decided. No users, roles, sessions, editor auth, or admin tables now.

## 4. Indexes

- Unique indexes on all slugs and tag relation constraints.
- `articles(status, published_at DESC, id)` for latest published listing.
- `articles(category_id, status, published_at DESC, id)` for category listings.
- Partial published indexes for hero flag and non-null trending rank if query plans show their use.
- `article_tags(tag_id, article_id)` for tag filters.
- `live_blog_updates(live_blog_id, happened_at DESC, id)` and `live_blogs(status, updated_at DESC)`.
- Foreign-key lookup indexes for `articles.author_id`, `articles.category_id`, and live-blog article/category references when not already covered by a composite index.
- Full-text GIN index only in the search/API phase after selecting and measuring the indexed fields. No Elasticsearch.

Do not add blanket indexes. Verify with `EXPLAIN (ANALYZE, BUFFERS)` on non-production data once real records exist; no performance claim is made now.

## 5. Migrations and category bootstrap

Use immutable, ordered SQL files in `backend/migrations/`, plus a small TypeScript runner backed by `pg`. Maintain a `schema_migrations` ledger with version and SHA-256 checksum. Use a PostgreSQL advisory lock to serialize runners. Verify the checksum of applied files; fail if a deployed file changes. Run migrations explicitly as a developer/deploy command, never from `next dev`, `next build`, or a request.

Initial sequence:

1. Create ledger and category/author/article/tag/live-blog tables and constraints.
2. Add query-pattern indexes.
3. Add empty-category-only bootstrap for six actual category definitions.

Category bootstrap uses stable slug keys and refuses to overwrite a changed existing row without an explicit reviewed migration. No articles/authors/live blogs are seeded. The existing mock files are read-only visual fixtures for now.

Schema migrations should be additive and transactional where PostgreSQL supports it. For each change, document a compensating migration/restore approach. Never auto-run destructive down migrations. Back up any non-production shared target before migration; production is explicitly outside scope.

## 6. Pool and environment configuration

`src/backend/db.ts` owns one server-only singleton `pg.Pool`; no pool per request. Runtime credentials are separate from DDL credentials when host supports it. Set explicit `max`, idle timeout, connection timeout, query timeout, application name, and TLS behavior based on the approved host/runtime. Always release checked-out clients in `finally`; use short transactions. Migration runner uses its own client lifecycle.

Proposed server-only variables:

- `DATABASE_URL`: runtime connection string for local/staging only.
- `DATABASE_MIGRATION_URL`: migration credential, optional local fallback only when explicitly documented.
- `DB_ENVIRONMENT`: `local` or `staging`; production rejected in this phase.
- `DB_POOL_MAX`, `DB_IDLE_TIMEOUT_MS`, `DB_CONNECTION_TIMEOUT_MS`, `DB_QUERY_TIMEOUT_MS`.
- `DB_SSL_MODE` and optional `DB_SSL_CA` only if the approved provider requires them.

Validate with Zod at use/startup, bound numeric values, never prefix with `NEXT_PUBLIC_`, never log credentials, and add only empty placeholders to `.env.example` after implementation is approved. Keep secrets out of git.

## 7. Proposed query layer and later public read contracts

Keep query functions in `src/backend/queries/`, separate from route handlers and React. Use typed explicit projections and parameterized SQL. Avoid generic repository abstractions.

- `getHomeContent`: bounded set of compact hero, latest, manually curated trending, and category data. One or a small fixed number of queries; no per-widget query loop.
- `listArticles`: compact summaries, stable sort, bounded `limit` (default 20, max 50), cursor/page contract, optional category/tag/subtopic filters.
- `getArticleBySlug`: one published article with full JSONB content and required author/category metadata.
- `listCategoryArticles`: compact published summaries with category and topic filters.
- `getRelatedArticles`: compact same-category candidates with deterministic fallback; either included in article detail data or fetched by one direct function, not an internal HTTP call.
- `searchArticles`: parameterized PostgreSQL FTS after FTS schema/index is implemented and measured; compact summaries and bounded pagination.
- `getTrendingArticles`: editorial rank only; no invented view counts.

Server Components call functions directly. Client-facing Route Handlers are added only where browser interaction or external consumers need them. Public query code always filters out drafts and future scheduled rows. Summary SQL must not select `content`; detail query selects it only for one slug. Return only fields currently rendered.

Targeted Next cache tags/revalidation belong with data integration and publication mutation flows. During these phases no editor mutation route exists; use Next.js revalidation on relevant content updates only when an authorized backend write path exists. Never cache private content publicly. Do not introduce Redis.

## 8. Verification plan (not yet executed)

After a non-production target is available, Phase 2 tests must demonstrate:

- Fresh migration, migration replay no-op, checksum mismatch rejection, and advisory-lock serialization.
- All tables, constraints and indexes exist; invalid status/rank/reading length, duplicate slugs, bad foreign keys and relation positions fail.
- Category bootstrap creates exactly six slugs, reruns without change, and refuses unexpected overwrites.
- No authors, articles, or live blog samples are inserted; related tables remain empty.
- `DB_ENVIRONMENT=production` fails before any connection attempt.
- Approved local/staging readiness check succeeds; invalid credentials and timeout report safe errors.
- Pool reuse/bounds, timeout, and client release behavior work.
- Draft/future scheduled query fixtures cannot appear in public selections; published due rows can.
- Summary query omits content and detail query returns full JSONB only by slug.
- SQL-like input is parameterized; no secret appears in logs/client output.
- Typecheck, lint, migration tests, and isolated PostgreSQL integration tests pass before Phase 2 is reported complete.

These are planned checks, not passing results. No timings or performance claims are available until measured against a named test environment.

## 9. Current blockers and review gate

The Docker engine is not running; `psql` and DB environment variables are absent. No approved local/staging target exists. The earlier Phase 2 plan incorrectly treated dummy records as permanent migration input; this revised plan supersedes that migration strategy. Before creating migrations or connecting, review this revised schema and provide/enable an explicit non-production PostgreSQL target (or start the local Docker engine for an isolated local database). No production database will be modified.
