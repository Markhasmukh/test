-- 011_media_deletion_jobs.sql
--
-- Approved for production 2026-12-19 after a read-only pre-flight check and
-- a verified pg_dump backup. The feature stays off until
-- MEDIA_DELETION_JOBS_ENABLED=true is separately approved.
--
-- Crash-safe media deletion: one job per deletion covering the S3 phase and
-- the CloudFront invalidation phase. Additive: every existing media_assets
-- row stays valid; existing CHECKs, UNIQUE keys and indexes are untouched.
-- Rollback: docs/011_media_deletion_jobs.down.sql.

SET LOCAL lock_timeout = '5s';        -- fail fast instead of queueing behind live traffic
SET LOCAL statement_timeout = '60s';

-- 0. Preconditions: abort if the database differs from what 008-010 define.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                 WHERE conrelid = 'media_assets'::regclass AND conname = 'media_assets_status_check') THEN
    RAISE EXCEPTION '011: media_assets_status_check not found; inspect constraints first';
  END IF;
  IF EXISTS (SELECT 1 FROM media_assets WHERE status NOT IN ('pending', 'ready', 'failed', 'deleted')) THEN
    RAISE EXCEPTION '011: unexpected media_assets.status values present';
  END IF;
  IF to_regprocedure('set_updated_at()') IS NULL THEN
    RAISE EXCEPTION '011: set_updated_at() (migration 006) is missing';
  END IF;
  IF to_regclass('public.media_deletion_jobs') IS NOT NULL THEN
    RAISE EXCEPTION '011: media_deletion_jobs already exists';
  END IF;
END $$;

-- 1. media_assets: allow 'deleting'. Superset of the old values.
ALTER TABLE media_assets DROP CONSTRAINT media_assets_status_check;
ALTER TABLE media_assets ADD CONSTRAINT media_assets_status_check
  CHECK (status IN ('pending', 'ready', 'failed', 'deleting', 'deleted'));

ALTER TABLE media_assets ADD COLUMN deletion_requested_at timestamptz;
ALTER TABLE media_assets ADD CONSTRAINT media_assets_deleting_has_request_time
  CHECK (status <> 'deleting' OR deletion_requested_at IS NOT NULL);
CREATE INDEX media_assets_deleting_idx ON media_assets (deletion_requested_at) WHERE status = 'deleting';

-- 2. One job per deletion.
CREATE TABLE media_deletion_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- RESTRICT: a media row can never be physically deleted while a job
  -- references it, so history and pending invalidations can't be erased.
  media_asset_id uuid NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,

  -- Snapshots taken at request time; immutable (see guard trigger).
  object_key text NOT NULL CHECK (char_length(object_key) BETWEEN 1 AND 1024),
  thumbnail_key text CHECK (thumbnail_key IS NULL OR char_length(thumbnail_key) BETWEEN 1 AND 1024),
  distribution_id text CHECK (distribution_id IS NULL OR distribution_id ~ '^E[A-Z0-9]{8,20}$'),
  invalidation_paths text[] NOT NULL DEFAULT '{}',
  caller_reference text NOT NULL UNIQUE CHECK (char_length(caller_reference) BETWEEN 1 AND 128),

  state text NOT NULL DEFAULT 'pending_s3' CHECK (state IN (
    'pending_s3', 'pending_invalidation', 'submitting', 'awaiting_completion',
    'completed', 'failed', 'cancelled')),
  failed_phase text CHECK (failed_phase IS NULL OR failed_phase IN (
    'pending_s3', 'pending_invalidation', 'submitting', 'awaiting_completion')),

  s3_original_deleted_at timestamptz,
  s3_thumbnail_deleted_at timestamptz,
  cloudfront_invalidation_id text UNIQUE,
  submitted_at timestamptz,
  cdn_completion_confirmed_at timestamptz,   -- set ONLY from GetInvalidation = Completed
  completed_at timestamptz,

  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 10),
  max_attempts integer NOT NULL DEFAULT 10 CHECK (max_attempts BETWEEN 1 AND 10),
  manual_retries integer NOT NULL DEFAULT 0 CHECK (manual_retries >= 0),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),

  lease_owner text CHECK (lease_owner IS NULL OR char_length(lease_owner) <= 200),
  lease_token uuid,                          -- fencing token: every write must match it
  lease_expires_at timestamptz,

  last_error_code text CHECK (last_error_code IS NULL OR char_length(last_error_code) <= 100),
  last_error_class text CHECK (last_error_class IS NULL OR last_error_class IN ('retryable', 'permanent')),
  last_error_message text CHECK (last_error_message IS NULL OR char_length(last_error_message) <= 1000),
  last_error_at timestamptz,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT mdj_paths_bounded CHECK (cardinality(invalidation_paths) <= 10),
  CONSTRAINT mdj_paths_exact CHECK (cardinality(invalidation_paths) = 0 OR
    array_to_string(invalidation_paths, E'\n') ~ '^/[A-Za-z0-9._/-]+(\n/[A-Za-z0-9._/-]+)*$'),
  CONSTRAINT mdj_cdn_has_paths CHECK (distribution_id IS NULL OR cardinality(invalidation_paths) >= 1),
  CONSTRAINT mdj_cdn_states CHECK (state NOT IN ('pending_invalidation', 'submitting', 'awaiting_completion')
    OR distribution_id IS NOT NULL),
  CONSTRAINT mdj_awaiting_has_id CHECK (state <> 'awaiting_completion' OR cloudfront_invalidation_id IS NOT NULL),
  CONSTRAINT mdj_completed_confirmed CHECK (state <> 'completed' OR (completed_at IS NOT NULL AND
    (distribution_id IS NULL OR (cloudfront_invalidation_id IS NOT NULL AND cdn_completion_confirmed_at IS NOT NULL)))),
  CONSTRAINT mdj_failed_classified CHECK (state <> 'failed' OR (failed_phase IS NOT NULL AND last_error_code IS NOT NULL)),
  CONSTRAINT mdj_lease_pair CHECK ((lease_token IS NULL) = (lease_expires_at IS NULL))
);

CREATE UNIQUE INDEX media_deletion_jobs_one_active_idx ON media_deletion_jobs (media_asset_id)
  WHERE state IN ('pending_s3', 'pending_invalidation', 'submitting', 'awaiting_completion');
CREATE INDEX media_deletion_jobs_due_idx ON media_deletion_jobs (next_attempt_at)
  WHERE state IN ('pending_s3', 'pending_invalidation', 'submitting', 'awaiting_completion');
CREATE INDEX media_deletion_jobs_asset_idx ON media_deletion_jobs (media_asset_id, created_at DESC);

CREATE TRIGGER media_deletion_jobs_set_updated_at
  BEFORE UPDATE ON media_deletion_jobs FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE FUNCTION media_deletion_jobs_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'media_deletion_jobs rows are history and cannot be deleted (job %)', OLD.id;
  END IF;
  IF NEW.media_asset_id IS DISTINCT FROM OLD.media_asset_id
  OR NEW.object_key IS DISTINCT FROM OLD.object_key
  OR NEW.thumbnail_key IS DISTINCT FROM OLD.thumbnail_key
  OR NEW.distribution_id IS DISTINCT FROM OLD.distribution_id
  OR NEW.invalidation_paths IS DISTINCT FROM OLD.invalidation_paths
  OR NEW.caller_reference IS DISTINCT FROM OLD.caller_reference
  OR (OLD.cloudfront_invalidation_id IS NOT NULL
      AND NEW.cloudfront_invalidation_id IS DISTINCT FROM OLD.cloudfront_invalidation_id) THEN
    RAISE EXCEPTION 'media_deletion_jobs identity columns are immutable (job %)', OLD.id;
  END IF;
  IF OLD.state IN ('completed', 'cancelled') AND NEW.state IS DISTINCT FROM OLD.state THEN
    RAISE EXCEPTION 'job % is terminal (%)', OLD.id, OLD.state;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER media_deletion_jobs_guard_update BEFORE UPDATE ON media_deletion_jobs
  FOR EACH ROW EXECUTE FUNCTION media_deletion_jobs_guard();
CREATE TRIGGER media_deletion_jobs_guard_delete BEFORE DELETE ON media_deletion_jobs
  FOR EACH ROW EXECUTE FUNCTION media_deletion_jobs_guard();

-- 3. Append-only history of every transition and error.
CREATE TABLE media_deletion_job_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id uuid NOT NULL REFERENCES media_deletion_jobs(id) ON DELETE RESTRICT,
  at timestamptz NOT NULL DEFAULT now(),
  from_state text,
  to_state text NOT NULL,
  attempt integer NOT NULL CHECK (attempt >= 0),
  worker text CHECK (worker IS NULL OR char_length(worker) <= 200),
  error_code text,
  error_class text CHECK (error_class IS NULL OR error_class IN ('retryable', 'permanent')),
  message text CHECK (message IS NULL OR char_length(message) <= 1000),
  detail jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(detail) = 'object')
);
CREATE INDEX media_deletion_job_events_job_idx ON media_deletion_job_events (job_id, at);

CREATE FUNCTION media_deletion_job_events_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'media_deletion_job_events is append-only';
END $$;
CREATE TRIGGER media_deletion_job_events_no_change BEFORE UPDATE OR DELETE ON media_deletion_job_events
  FOR EACH ROW EXECUTE FUNCTION media_deletion_job_events_append_only();
