-- Rollback for 011_media_deletion_jobs.sql. Run manually (migrate.mjs has no
-- down migrations), only after the application has been rolled back or the
-- deletion-jobs feature flag is off, and all jobs are drained.
--
-- Before running: archive the history, e.g.
--   \copy media_deletion_jobs TO 'media_deletion_jobs.csv' CSV HEADER
--   \copy media_deletion_job_events TO 'media_deletion_job_events.csv' CSV HEADER
-- In the same deploy, remove 011_media_deletion_jobs.sql from migrations/,
-- otherwise db:migrate will try to apply it again.

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM media_assets WHERE status = 'deleting') THEN
    RAISE EXCEPTION 'rollback refused: media assets are still in state deleting';
  END IF;
  IF EXISTS (SELECT 1 FROM media_deletion_jobs
             WHERE state IN ('pending_s3', 'pending_invalidation', 'submitting', 'awaiting_completion')) THEN
    RAISE EXCEPTION 'rollback refused: active deletion jobs remain';
  END IF;
END $$;

DROP TABLE media_deletion_job_events;
DROP TABLE media_deletion_jobs;
DROP FUNCTION media_deletion_job_events_append_only();
DROP FUNCTION media_deletion_jobs_guard();

DROP INDEX media_assets_deleting_idx;
ALTER TABLE media_assets DROP CONSTRAINT media_assets_deleting_has_request_time;
ALTER TABLE media_assets DROP COLUMN deletion_requested_at;
ALTER TABLE media_assets DROP CONSTRAINT media_assets_status_check;
ALTER TABLE media_assets ADD CONSTRAINT media_assets_status_check
  CHECK (status IN ('pending', 'ready', 'failed', 'deleted'));

DELETE FROM schema_migrations WHERE version = '011_media_deletion_jobs.sql';
COMMIT;
