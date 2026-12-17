# Klientyora application architecture

**Status:** Frontend and backend are separate npm workspaces.

## 1. Executive summary

The repository contains two independent Next.js apps. `frontend/` owns the website, static demo content, UI assets, and rendering. `backend/` owns API route handlers, PostgreSQL access and queries, migrations, and database scripts. Frontend server-rendered pages call the backend through `BACKEND_API_URL`; browser requests to `/api/*` are forwarded by the frontend rewrite.

Run both apps from the repository root with `npm install`, `npm run dev:frontend`, and `npm run dev:backend`. The frontend runs on port 3000 and the backend API on port 3001. `npm run build`, `npm run lint`, and `npm run typecheck` cover both workspaces. Frontend configuration belongs in `frontend/.env.local`; database and provider configuration belongs in `backend/.env.local`.

**Requirements:** PostgreSQL **13 or newer** (the schema uses the built-in `gen_random_uuid()`; `npm run db:migrate` refuses older servers). `/api/health` is a liveness check (no database); `/api/ready` checks the database and is the one to use for load balancers and uptime monitors. For Docker images, build with `NEXT_OUTPUT=standalone` and run `node .next/standalone/server.js`. `backend/src/data/categories.ts` must stay identical to `frontend/src/data/categories.ts`; `npm run lint` fails if they differ.

## 2. Frontend inspected

- Next.js **15.5.31**, React **19.1.0**, TypeScript **5.9.2**, App Router under `frontend/src/app/`, using the `src/` directory and `@/*` alias.
- Strict TypeScript is enabled. Existing scripts are `dev`, `build`, `start`, `lint`, and `typecheck`.
- Frontend runtime dependencies are Next, React, React DOM, and lucide-react. Backend runtime dependencies include Next, `pg`, and Zod. No ORM, image-processing, or object-storage SDK is used.
- `frontend/next.config.ts` enables AVIF and WebP output formats for Next Image; article/category/author images are in `frontend/public/images/`.
- Frontend demo datasets and helpers are in `frontend/src/data/`; SEO and site helpers are in `frontend/src/lib/`.
- Website pages include `/`, `/categories`, `/category/[slug]`, `/articles/[slug]`, `/search`, `/live/[slug]`, `/newsletter`, informational and legal pages, `/sitemap.xml`, `/robots.txt`, and `/rss.xml`.
- Backend API handlers are under `backend/app/api/`; PostgreSQL queries, schemas, and pool setup are in `backend/src/`; migrations and integration scripts are under `backend/migrations/` and `backend/scripts/`.
- Home, category, article, search, sitemap and RSS content is currently sourced from in-repository data. Article/category routes use static params. Home and detail pages derive content on the server; UI interactions needing state use Client Components.

## 3. Current content and data model

### Articles

`Article` includes slug, title, optional hero title fragments, subtitle, excerpt, category slug, subtopic, author ID, publish/update dates, display date, reading-time label and minutes, image path and alt text, hero/trending/latest presentation flags, key takeaways, structured sections, optional FAQs, sources, and tags. A section supports heading, paragraphs, bullets, code block, table, and callout. The detail page also presents related stories, sidebar picks, live blogs, newsletter prompts, social sharing, narration, and JSON-LD. At audit time there are 27 static article records.

### Categories

There are six stable category slugs: Artificial Intelligence, Software & Development, Open Source, Startups & SaaS, Cybersecurity, and Digital Business. `CategoryDefinition` holds editorial description, tagline, focus, subtopics, hero/explore images, SEO title and description, plus color/style tokens used directly by the presentation. Article selection is by category slug. Category trending is currently the newest three in that category, not an engagement metric.

### Authors

Four static authors are keyed by ID. Each has name, role, avatar, bio, expertise, location, and optional X/LinkedIn URLs. Unknown author IDs currently fall back to Mark; future database integrity should instead require a valid author reference.

### Live blogs

Five static live blogs currently contain slug, title, summary, category, live/ended status, start time, image and a list of timestamped updates. Updates may have title, multiple body paragraphs, and an article slug. Live blogs are linked from article pages and their data affects the article sidebar and update timestamps. This is a real frontend content type and should be considered for persistence if these feeds are intended to be editorially updated after deployment.

### Content absent from the current frontend

There are no article comments, accounts, reader engagement metrics, author profile routes, admin/editor screens, media upload forms, or user personalization. Do not create infrastructure for these in this scope. Tags exist on article data but no current tag filter/page is present. There is no frontend need for general-purpose tag browsing yet.

## 4. Frontend-to-backend requirements map

| Page or component | Current behavior/data | Backend requirement when content becomes database-backed |
|---|---|---|
| Home hero (`HeroCarousel`) | Article records flagged for hero, plus manually ranked trending list; carousel next/previous/dots/pause is client state | One compact home query for hero items and trending summaries; preserve editorial ordering, return only card fields |
| Home latest (`LatestArticlesSection`) | Server passes 16 newest non-hero articles and all article records; client category tabs filter in memory | Latest summaries, category filtering; avoid sending full article bodies to the client |
| Home category sections / Explore / strip | Category metadata and article lists; section layout/order and visual theme are presentation configuration | Query only the article summaries required per category; keep style tokens/static layout in frontend config unless editorial controls prove necessary |
| Homepage supporting story sections | Select latest/category/related records from local dataset | Reuse one home content query or cached server data rather than one request per widget |
| Header search modal | Client searches a full list of article summaries passed by root layout; displays up to six and navigates to `/search?q=` | Search API or server query for suggestions; only title, excerpt, category, date, reading-time, slug fields |
| Search results (`/search`) | GET query param `q`; title/subtitle/excerpt/subtopic/tags/takeaways substring matching; returns every result, no pagination | Validated bounded `q`, PostgreSQL full-text search (title/excerpt/body as selected), paginated compact results and total/hasMore |
| Category directory | Static categories plus per-category article counts | Category list and count; category data may remain static if no editorial editing is required |
| Category detail | Category hero, article count, newest article spotlight, newest three called trending, topic chips, article grid, related-category links | Category lookup, paginated article summaries, subtopic filter, explicit spotlight/trending policy; preserve category metadata for SEO |
| Category grid | Client-side subtopic filter and 3-at-a-time Load More / Show Fewer | Currently no server request is needed for interaction. For larger data, use URL-backed topic/page or cursor and server pagination; avoid downloading full content |
| Article detail | Article content, author/category, SEO, image, sources, FAQ, related and additional picks, live blog sidebar, newsletter | Published article by slug with structured body and references; related summaries, author/category; include public dates and SEO fields |
| Live blog detail and article sidebar | Live feed and update list from static file; article updates matched to articles | Live blog query by slug and a bounded latest-live/updated query for sidebar; public endpoint/page must exclude unpublished linked articles |
| Newsletter banner/page | Browser POSTs email and source to `/api/newsletter`; provider integrations optional | Persist/submit reliably, duplicate handling, consent semantics, rate limits, safe provider errors. Current UI has no explicit consent checkbox or verification flow: settle required consent/verification UX before promising those behaviors |
| Footer/header/navigation | Static category links, publication details, social/legal links | No API needed for static configuration or legal pages; don't add endpoints for these |
| Metadata, JSON-LD, sitemap, RSS | Built from local datasets and `SITE_URL`; sitemap currently includes all local article records | Read only published records; use canonical/SEO data, modified timestamps and cache invalidation; sitemap/RSS must exclude draft/future items |
| Image rendering | Local files via Next Image; metadata includes alt text | Continue Next Image; if uploads become a real requirement, object storage and generated responsive variants are separate media work, not a synchronous article-read operation |

## 5. Existing interactions and server boundaries

- Header: mobile menu toggle, modal open/close, Escape to close, click outside to close, autofocus and local suggestion search; navigation is regular Next links.
- Homepage: hero carousel buttons/dots and pause state; latest category tabs; no server calls in those controls today.
- Category page: category subtopic tabs and Load More/Show Fewer controls are local state and slice a preloaded category list.
- Search page: native GET form and popular topic links. Search modal submits/navigates to search route.
- Article page: copy/share controls, reading tools/narration, TOC navigation; these do not imply server APIs. Newsletter form is the only current content-adjacent write interaction.
- TimeAgo uses client state to format live-blog timestamps. Existing page rendering otherwise directly calls local data helper functions; there is no internal HTTP fetch loop.

## 6. Proposed architecture and folder layout

One Next.js app, one PostgreSQL database, and no separate backend server:

```text
src/
  app/
    api/v1/home/route.ts                 # only if external/client API use is needed
    api/v1/articles/route.ts
    api/v1/articles/[slug]/route.ts
    api/v1/categories/route.ts
    api/v1/search/route.ts
    api/v1/newsletter/subscribe/route.ts
  backend/                               # dedicated backend implementation folder
    db.ts                                # pooled pg client, server-only
    queries/                             # focused parameterized SQL functions
    schemas/                             # Zod request/content validation
    cache.ts                             # targeted tags/revalidation helpers
    errors.ts                            # safe public error mapping
```

The frontend consumes explicit JSON API responses from the backend for database-backed pages. Backend Route Handlers call the focused query functions directly. Keep React/UI types out of SQL modules; return explicit view-shaped records where useful.

Proposed dependencies at implementation time: `pg`, `zod`, and `server-only` (if useful for preventing accidental client imports). `pg` is a lightweight typed-query approach consistent with the brief; do not add an ORM without a concrete need. Add Sharp and an S3-compatible client only with the media phase. No Redis, search cluster, auth package, or editor dependencies in this phase.

## 7. Proposed database schema

The initial schema is implemented in ordered SQL migrations under `backend/migrations/`. It uses UUID primary keys, UTC timestamps (`timestamptz`), foreign keys, and unique stable slugs. Review those migrations before making schema changes.

- **categories**: id, name, slug, description, tagline, editorial_focus, subtopics (text array or normalized only if filtering needs it), hero_image, SEO title/description, created_at, updated_at. Keep color classes, icon choices, and layout tokens in frontend code because they are design concerns, not content.
- **authors**: id, name, slug, role, biography, avatar reference/path, expertise, location, social links (validated JSONB), created_at, updated_at.
- **articles**: id, slug, title, hero title fragments, subtitle, excerpt, category_id, author_id, subtopic, status (`draft`, `scheduled`, `published`), published_at, updated_at, image reference/path, image_alt, reading_minutes, is_featured, optional editorial trending rank, SEO title/description, canonical URL, created_at. Add a `content` JSONB for the existing structured sections, key takeaways, FAQs, and sources, with Zod validation at write boundaries. Keep derived display date/reading label generated in app code rather than duplicate persisted presentation strings.
- **tags** and **article_tags** (unique article/tag pair) only for existing article tags and search; no tag routes until demanded.
- **live_blogs** and **live_blog_updates**: needed only if the current five feeds are to be updated as live content in production. Updates reference a blog, optionally a published article, and have an indexed timestamp. If live blog updates are intentionally code-managed, these tables can be deferred.
- **newsletter_subscribers**: only if Klientyora is the system of record rather than a provider. Unique normalized email, status, consent timestamp/source, confirmation/unsubscribe timestamps and provider ID. Do not store consent as implied: UI/confirmation requirements must be decided before this table is treated as final.
- **media**: defer until uploads are implemented. Current files are local public assets; if editors later upload, store object key and metadata in DB and bytes in private S3-compatible storage. Do not make PostgreSQL the file store.

Indexes justified by observed query patterns: unique category/article/author slugs; article `(status, published_at DESC)` for public latest; `(category_id, status, published_at DESC)` for category listing; optional partial index on featured/trending published records; article-tag lookup indexes; live update `(live_blog_id, time DESC)`. Add only after SQL/query review. FTS generated `tsvector` plus GIN index can cover selected title/excerpt/content fields; measure it before considering separate search infrastructure.

## 8. API surface

Use JSON `{ "data": ..., "meta": ... }` for success and `{ "error": { "code": ..., "message": ... } }` for safe failures. Preserve existing newsletter UI compatibility during migration or update it in the integration phase. API inputs are Zod validated; pagination defaults are bounded (for example `limit=20`, maximum 50), with stable ordering and cursor or page semantics documented. Never serialize full content for card lists.

| Route | Need and contract outline |
|---|---|
| `GET /api/v1/home` | Implemented combined response for featured, trending, latest and category article summaries. |
| `GET /api/v1/articles/[slug]` | Implemented published article detail, related articles, author, category and sidebar summaries; unknown/unpublished articles return 404. |
| `GET /api/v1/categories` and `/[slug]` | Implemented category metadata/counts and category detail with article summaries. |
| `GET /api/v1/categories/[slug]/articles` | Implemented bounded pagination and optional topic filter for category browsing. |
| `GET /api/v1/search?q=` | Implemented bounded, validated search with compact article summaries and pagination metadata. |
| `GET /api/v1/authors/[slug]`, `/api/v1/live-blogs/[slug]` | Implemented public author and live-blog content reads. |
| `GET /api/v1/sitemap`, `/api/v1/rss` | Implemented data endpoints consumed by the frontend sitemap and RSS handlers. |
| `GET /api/health` | Implemented backend health check without database access. |
| Trending | No separate route initially: home query includes manually curated rank. Add `/trending` only if a distinct client is demonstrated. No invented views/popularity metrics. |
| Related articles | Compute with a focused query or include in detail response; do not require an extra route/request on article rendering. |
| `POST /api/v1/newsletter/subscribe` | Zod email/source/consent validation, idempotent duplicate behavior, rate limit, provider/database result checked before success. Do not report success on unconfigured/failed delivery. Decide double opt-in and consent UI before completion. |
| `POST /api/newsletter` | Implemented in backend and forwarded to the configured webhook or Resend integration. |

Status rules: public reads require `status='published' AND published_at <= now()`. API errors must not include SQL/provider secrets. Add cache headers only for public content; do not publicly cache subscriber operations. Newsletter rate limiting must use an available durable/shared mechanism in a multi-instance deployment or a documented platform primitive; a process-local counter is not reliable across replicas.

## 9. Caching and performance approach

- Frontend server components fetch the backend API; use the backend's query layer directly inside API handlers.
- Use Next.js cache tags for article, category, home, search and live-blog data only after the chosen rendering/cache model is verified under Next 15. Revalidate affected tags/paths after a future publishing operation; no editor publish route exists yet.
- Cache public published content, categories, RSS and sitemap appropriately. Search cache can be short-lived or bypassed based on URL query and traffic. Never cache newsletter PII publicly.
- Use one parameterized SQL query per page data set where practical; aggregate only needed fields and avoid N+1 lookups. Consider joining article and category/author or fetching associated records in a bounded query.
- Keep `pg.Pool` in a module singleton, with connection limits appropriate to deployment/serverless constraints and documented environment variables. Use a hosted pooler when the deployment needs one; do not assume a provider before deployment is known.
- Keep list payloads to cards' fields, and detail query to fields the article page actually renders. Current homepage layout currently passes all complete articles to client components; integration should reduce this to summaries and fetch full bodies only on detail pages.
- Images remain optimized by Next Image. Do not add a synchronous Sharp transform to page retrieval. Upload/variants/CDN belong to media phase if a real editorial upload path is confirmed.
- Add query timing and request timing instrumentation only with a concrete runtime/deployment path. No latency, throughput, cache hit, or payload measurement is claimed in this audit.

## 10. Security and operational considerations

- Keep database credentials and provider secrets server-only; validate environment at startup/use and never expose them through `NEXT_PUBLIC_*`.
- Use parameterized SQL exclusively, Zod for API inputs and content writes, bounded request bodies and pagination, explicit output mapping, and safe generic errors.
- Prevent unpublished/future articles from detail/list/search/home/sitemap/RSS and related queries. Add a test fixture or query review for this invariant in the database/API phase.
- Newsletter is a public write endpoint: rate limit, normalize email, handle duplicates safely, restrict `source` to known values or bounded strings, and define consent/confirmation/unsubscribe semantics. Current form has no explicit consent checkbox; privacy policy describes voluntary subscription. Do not imply double opt-in unless actually implemented.
- CORS is unnecessary for same-origin frontend usage; configure only if an identified cross-origin consumer needs it. Upload validation/private storage is deferred with media; don't build unused upload endpoints now.
- No editor auth in this scope. A future editor must have protected write operations and role checks before exposing mutations; current public reads remain read-only.
- Production database provider, connection pooling model, object-storage vendor, newsletter provider, and multi-region requirements are not specified. Avoid provider-specific infrastructure until deployment details are known.

## 11. Phased implementation plan

1. **Phase 1 — audit and architecture (this document):** inspect existing app and document requirements, schema/API/cache/security and decisions. Complete.
2. **Phase 2 — database foundation:** choose PostgreSQL host/connection mode, add minimal driver and Zod, create migration runner and initial schema/seeds for the six categories, authors, articles and (if content will be managed) live blogs. Configure pooled access and safe env handling. Verify connectivity when credentials exist.
3. **Phase 3 — public content data layer/APIs:** typed query helpers, published-only rules, home/category/article/search/trending selections, compact route handlers where needed, search. Add static-to-db read parity before switching pages.
4. **Phase 4 — media:** only after upload ownership and storage provider are chosen; private object storage, validation, metadata, asynchronous variants, CDN/Next Image.
5. **Phase 5 — frontend integration:** connect frontend rendering to backend API responses while preserving design, category filters/pagination and search, metadata, related content, RSS and sitemap.
6. **Phase 6 — newsletter/support:** choose system of record/provider and consent/confirmation UX; implement resilient subscription endpoint, rate limiting, duplicate handling and UI states.
7. **Phase 7 — measured hardening:** run typecheck/lint/build and functional/security checks; measure real query/API latency, warm/cold cache, payload size, connection behavior and image delivery in the target deployment; fix findings and report measured values.

## 12. Open decisions before Phase 2

These are deployment/product decisions the repository cannot answer: PostgreSQL provider and runtime (long-lived Node vs serverless), whether live blogs are edited dynamically, newsletter provider/system of record and consent/double opt-in process, whether content itself will be edited in this phase or merely seeded/migrated, and S3-compatible storage/CDN vendor for future uploads. The brief specifies PostgreSQL and S3-compatible storage but not providers; the database phase cannot prove connectivity without credentials. These do not block the Phase 1 audit.

## 13. Phase 1 completion record

- **Implemented:** separate frontend and backend Next.js workspaces with frontend-to-backend API calls.
- **Files:** website source/configuration under `frontend/`; API/query/database implementation under `backend/`.
- **API routes:** search, category listing, home content, article detail, author detail, live blogs, sitemap/RSS data, and newsletter.
- **Tests or performance measurements:** see current workspace validation; no performance claims are made.
- **Findings:** current data is static; newsletter is the only API and has optional provider forwarding but no DB persistence, explicit consent, confirmation, or rate limiting; article list data is passed wholesale to client-side search/latest components; live blogs are another real content type.
- **Remaining:** choose the deployment/provider and newsletter/content ownership decisions, then proceed to Phase 2. No backend implementation was started.

> **Updated direction (2026-12-17):** Existing articles, authors, and live blogs are demo fixtures, not production content. Do not seed or permanently migrate them. Keep those files unchanged for visual testing until backend integration is verified. Only the six category definitions are retained as initial category configuration. See [the revised Phase 2 database plan](./PHASE-2-DATABASE-PLAN.md).
