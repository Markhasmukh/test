CREATE TABLE categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  short_name text NOT NULL,
  nav_label text NOT NULL,
  explore_card_label text NOT NULL,
  tagline text NOT NULL,
  description text NOT NULL,
  editorial_focus text NOT NULL,
  subtopics jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(subtopics) = 'array'),
  hero_image text NOT NULL,
  explore_card_image text NOT NULL,
  meta_title text NOT NULL,
  meta_description text NOT NULL,
  presentation jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(presentation) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE authors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  role text NOT NULL,
  biography text NOT NULL,
  avatar text,
  expertise jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(expertise) = 'array'),
  location text,
  social_links jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(social_links) = 'object'),
  seo_title text,
  seo_description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  hero_title_prefix text,
  hero_title_highlight text,
  subtitle text NOT NULL,
  excerpt text NOT NULL,
  category_id uuid NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  author_id uuid NOT NULL REFERENCES authors(id) ON DELETE RESTRICT,
  subtopic text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'published')),
  published_at timestamptz,
  image text,
  image_alt text,
  reading_minutes integer CHECK (reading_minutes IS NULL OR reading_minutes > 0),
  is_featured_hero boolean NOT NULL DEFAULT false,
  trending_rank smallint CHECK (trending_rank IS NULL OR trending_rank BETWEEN 1 AND 3),
  is_featured_latest boolean NOT NULL DEFAULT false,
  seo_title text,
  seo_description text,
  canonical_url text,
  og_image text,
  content jsonb NOT NULL DEFAULT '{"schemaVersion":1,"keyTakeaways":[],"sections":[],"faqs":[],"sources":[],"tags":[]}'::jsonb
    CHECK (jsonb_typeof(content) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'published' OR published_at IS NOT NULL)
);

CREATE TABLE tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE article_tags (
  article_id uuid NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags(id) ON DELETE RESTRICT,
  position integer NOT NULL CHECK (position >= 0),
  PRIMARY KEY (article_id, tag_id),
  UNIQUE (article_id, position)
);

CREATE TABLE live_blogs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  summary text NOT NULL,
  category_id uuid NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'ended' CHECK (status IN ('live', 'ended')),
  started_at timestamptz NOT NULL,
  image text,
  image_alt text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE live_blog_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  live_blog_id uuid NOT NULL REFERENCES live_blogs(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position >= 0),
  happened_at timestamptz NOT NULL,
  title text,
  body jsonb NOT NULL CHECK (jsonb_typeof(body) = 'array'),
  article_id uuid REFERENCES articles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (live_blog_id, position)
);
