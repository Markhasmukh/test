CREATE INDEX articles_published_latest_idx
  ON articles (published_at DESC, id)
  WHERE status = 'published';

CREATE INDEX articles_category_published_idx
  ON articles (category_id, published_at DESC, id)
  WHERE status = 'published';

CREATE INDEX articles_author_published_idx
  ON articles (author_id, published_at DESC, id)
  WHERE status = 'published';

CREATE INDEX articles_featured_published_idx
  ON articles (published_at DESC, id)
  WHERE status = 'published' AND is_featured_hero = true;

CREATE INDEX articles_trending_published_idx
  ON articles (trending_rank, published_at DESC)
  WHERE status = 'published' AND trending_rank IS NOT NULL;

CREATE INDEX article_tags_tag_idx ON article_tags (tag_id, article_id);
CREATE INDEX live_blog_updates_recent_idx ON live_blog_updates (live_blog_id, happened_at DESC, id);
CREATE INDEX live_blogs_status_updated_idx ON live_blogs (status, updated_at DESC);
