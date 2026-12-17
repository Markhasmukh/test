ALTER TABLE articles ADD COLUMN search_document tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(subtitle, '') || ' ' || coalesce(excerpt, '') || ' ' || coalesce(subtopic, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(content->'keyTakeaways', '[]'::jsonb)::text || ' ' || coalesce(content->'sections', '[]'::jsonb)::text || ' ' || coalesce(content->'tags', '[]'::jsonb)::text), 'C')
  ) STORED;

CREATE INDEX articles_search_document_idx ON articles USING GIN (search_document);
