-- 1. Keep updated_at current automatically on every edit, so sitemap
--    <lastmod> and article "modified" dates reflect real changes.
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER categories_set_updated_at
  BEFORE UPDATE ON categories FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER authors_set_updated_at
  BEFORE UPDATE ON authors FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER articles_set_updated_at
  BEFORE UPDATE ON articles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER live_blogs_set_updated_at
  BEFORE UPDATE ON live_blogs FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. Each trending slot (1, 2, 3) can hold only one article at a time.
--    To move an article into a taken slot, clear the old holder first.
CREATE UNIQUE INDEX articles_trending_rank_unique
  ON articles (trending_rank)
  WHERE trending_rank IS NOT NULL;

-- 3. Index the live-update -> article link, so deleting an article (which
--    sets matching live_blog_updates.article_id to NULL) doesn't scan the
--    whole updates table.
CREATE INDEX live_blog_updates_article_idx
  ON live_blog_updates (article_id)
  WHERE article_id IS NOT NULL;
