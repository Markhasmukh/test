-- Extends the core Klientyora schema for full Admin Panel persistence.
-- Additive and backwards-compatible with public frontend queries and test-queries.mjs
-- (does not seed dummy articles, authors, or live blogs).

-- 1. Articles: support full editorial workflow statuses, view counter, and admin editor metadata.
ALTER TABLE articles DROP CONSTRAINT IF EXISTS articles_status_check;
ALTER TABLE articles
  ADD CONSTRAINT articles_status_check
  CHECK (status IN ('draft', 'in_review', 'scheduled', 'published', 'archived'));

ALTER TABLE articles DROP CONSTRAINT IF EXISTS articles_scheduled_date_required;
ALTER TABLE articles
  ADD CONSTRAINT articles_scheduled_date_required
  CHECK (status IN ('draft', 'in_review', 'archived') OR published_at IS NOT NULL);

ALTER TABLE articles
  ADD COLUMN IF NOT EXISTS views integer NOT NULL DEFAULT 0 CHECK (views >= 0),
  ADD COLUMN IF NOT EXISTS admin_meta jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(admin_meta) = 'object');

-- 2. Authors: editorial status and topics covered.
ALTER TABLE authors
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'guest', 'inactive')),
  ADD COLUMN IF NOT EXISTS topics_covered jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(topics_covered) = 'array');

-- 3. Categories: visibility toggle (preserves all 6 seeded category slugs).
ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS visible boolean NOT NULL DEFAULT true;

-- 4. Tags: optional taxonomy description.
ALTER TABLE tags
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';

-- 5. Key-value configuration for Homepage, SEO, and Site Settings.
CREATE TABLE IF NOT EXISTS admin_settings (
  key text PRIMARY KEY CHECK (key IN ('homepage', 'seo', 'site')),
  value jsonb NOT NULL CHECK (jsonb_typeof(value) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS admin_settings_set_updated_at ON admin_settings;
CREATE TRIGGER admin_settings_set_updated_at
  BEFORE UPDATE ON admin_settings FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6. Newsletter subscribers managed in Admin.
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (char_length(email) BETWEEN 3 AND 254),
  name text NOT NULL DEFAULT '' CHECK (char_length(name) <= 160),
  source text NOT NULL DEFAULT 'newsletter_page'
    CHECK (source IN ('newsletter_banner', 'article_sidebar', 'newsletter_page', 'footer', 'website')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'unsubscribed')),
  subscribed_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS newsletter_subscribers_set_updated_at ON newsletter_subscribers;
CREATE TRIGGER newsletter_subscribers_set_updated_at
  BEFORE UPDATE ON newsletter_subscribers FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX IF NOT EXISTS newsletter_subscribers_subscribed_idx
  ON newsletter_subscribers (subscribed_at DESC);

-- 7. Newsroom team roster & roles.
CREATE TABLE IF NOT EXISTS team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 160),
  email text NOT NULL UNIQUE CHECK (char_length(email) BETWEEN 3 AND 254),
  role text NOT NULL CHECK (role IN ('Admin', 'Managing Editor', 'Senior Editor', 'Author', 'SEO Strategist')),
  avatar text NOT NULL DEFAULT '',
  department text NOT NULL DEFAULT 'Editorial' CHECK (char_length(department) <= 120),
  status text NOT NULL DEFAULT 'invited' CHECK (status IN ('active', 'invited')),
  last_active timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS team_members_set_updated_at ON team_members;
CREATE TRIGGER team_members_set_updated_at
  BEFORE UPDATE ON team_members FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX IF NOT EXISTS team_members_created_idx ON team_members (created_at ASC);

-- 8. Persistent editorial audit & activity log.
CREATE TABLE IF NOT EXISTS admin_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN (
    'article_published',
    'article_scheduled',
    'draft_updated',
    'author_added',
    'category_updated',
    'live_blog_updated',
    'media_uploaded',
    'homepage_updated',
    'settings_updated'
  )),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  actor_name text NOT NULL DEFAULT 'Editorial Studio' CHECK (char_length(actor_name) <= 120),
  actor_avatar text NOT NULL DEFAULT '',
  href text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_activities_created_idx ON admin_activities (created_at DESC);
