ALTER TABLE categories
  ADD CONSTRAINT categories_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

ALTER TABLE authors
  ADD CONSTRAINT authors_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

ALTER TABLE articles
  ADD CONSTRAINT articles_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  ADD CONSTRAINT articles_scheduled_date_required
    CHECK (status = 'draft' OR published_at IS NOT NULL),
  ADD CONSTRAINT articles_publish_fields_required
    CHECK (status <> 'published' OR
      (published_at IS NOT NULL AND image IS NOT NULL AND image_alt IS NOT NULL AND reading_minutes IS NOT NULL));

ALTER TABLE tags
  ADD CONSTRAINT tags_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

ALTER TABLE live_blogs
  ADD CONSTRAINT live_blogs_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
