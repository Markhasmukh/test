-- Extends media_assets (migration 008) with AVIF optimization metadata,
-- generated thumbnail key, pixel dimensions, and editorial metadata.
-- Only object keys and metadata live in PostgreSQL, never file bytes or Base64.
ALTER TABLE media_assets
  ADD COLUMN IF NOT EXISTS thumbnail_key text UNIQUE CHECK (thumbnail_key IS NULL OR char_length(thumbnail_key) BETWEEN 1 AND 1024),
  ADD COLUMN IF NOT EXISTS thumbnail_byte_size bigint CHECK (thumbnail_byte_size IS NULL OR thumbnail_byte_size > 0),
  ADD COLUMN IF NOT EXISTS width integer CHECK (width IS NULL OR width > 0),
  ADD COLUMN IF NOT EXISTS height integer CHECK (height IS NULL OR height > 0),
  ADD COLUMN IF NOT EXISTS original_content_type text CHECK (original_content_type IS NULL OR original_content_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif')),
  ADD COLUMN IF NOT EXISTS original_byte_size bigint CHECK (original_byte_size IS NULL OR original_byte_size > 0),
  ADD COLUMN IF NOT EXISTS encoding_mode text CHECK (encoding_mode IS NULL OR encoding_mode IN ('visually_lossless', 'lossless', 'passthrough')),
  ADD COLUMN IF NOT EXISTS alt_text text NOT NULL DEFAULT '' CHECK (char_length(alt_text) <= 500),
  ADD COLUMN IF NOT EXISTS caption text NOT NULL DEFAULT '' CHECK (char_length(caption) <= 1000),
  ADD COLUMN IF NOT EXISTS folder text NOT NULL DEFAULT 'uploads' CHECK (folder IN ('articles', 'authors', 'categories', 'brand', 'uploads')),
  ADD COLUMN IF NOT EXISTS uploaded_by text NOT NULL DEFAULT 'Editorial Studio' CHECK (char_length(uploaded_by) <= 120);

CREATE INDEX IF NOT EXISTS media_assets_ready_created_idx ON media_assets (created_at DESC) WHERE status = 'ready';
