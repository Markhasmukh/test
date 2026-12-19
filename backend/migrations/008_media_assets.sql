-- Uploaded media (images) kept in the private S3 bucket.
-- Only the S3 object key and metadata live here, never the file bytes.
--
-- status:
--   pending  presigned upload handed out, file not yet verified
--   ready    file verified (size, MIME type, magic bytes) and usable
--   failed   upload rejected or never completed; S3 object removed
--   deleted  removed by an editor; S3 object removed
CREATE TABLE media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  object_key text NOT NULL UNIQUE CHECK (char_length(object_key) BETWEEN 1 AND 1024),
  -- Shown to editors only; sanitised, never used to build the object key.
  original_filename text CHECK (original_filename IS NULL OR char_length(original_filename) <= 255),
  content_type text NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif')),
  byte_size bigint NOT NULL CHECK (byte_size > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ready', 'failed', 'deleted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  uploaded_at timestamptz,
  deleted_at timestamptz,
  CHECK (status <> 'ready' OR uploaded_at IS NOT NULL),
  CHECK (status <> 'deleted' OR deleted_at IS NOT NULL)
);

-- Finds stale pending uploads for cleanup.
CREATE INDEX media_assets_pending_created_idx ON media_assets (created_at) WHERE status = 'pending';
