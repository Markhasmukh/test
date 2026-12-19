# Stage 6: crash-safe media deletion

**Status:** migration 011 **applied to production on 2026-12-19** after a read-only pre-flight and a verified backup (`C:\Users\hasmu\klientyora-backups\klientyora_production-before-011-*.dump`).
The feature is still **off** (`MEDIA_DELETION_JOBS_ENABLED=false`): until it is turned on, `DELETE /api/v1/media/{id}` behaves exactly as in Stage 5.

Production note: this PostgreSQL server adds a non-standard column option `pg_attver=<n>` to every column (also in system catalogs). DDL works normally, but a `pg_dump` will not restore onto stock PostgreSQL unless those lines are removed: `pg_restore -f - backup.dump | grep -v 'SET (pg_attver=' | psql -v ON_ERROR_STOP=1 …` (verified).

## Pieces

| File | Role |
|---|---|
| `migrations/011_media_deletion_jobs.sql` | `deleting` status, `media_deletion_jobs`, `media_deletion_job_events` |
| `docs/011_media_deletion_jobs.down.sql` | rollback (refuses while work is active) |
| `src/storage/deletion/job-repository.ts` | transaction A, `FOR UPDATE SKIP LOCKED` claims, leases, fenced updates, history |
| `src/storage/deletion/worker.ts` | state machine: `pending_s3 → pending_invalidation → submitting → awaiting_completion → completed` |
| `src/storage/deletion/deletion-service.ts` | API facade (202 while in progress, 200 when completed) |
| `app/api/v1/media/[id]/deletion/route.ts` | `GET` job status |
| `scripts/media-maintenance.mjs` | `run`, `status`, `inspect`, `retry`, `cancel`, `reconcile-legacy`, all with `--dry-run` |

## Turning it on (each step needs explicit approval)

1. ~~Pre-flight, backup, apply 011, `status` + `run --dry-run`~~ — done 2026-12-19.
5. Set `MEDIA_DELETION_JOBS_ENABLED=true`, restart the backend.
6. Schedule `media-maintenance.mjs run --max-runtime 50` every minute.
7. Optional: `reconcile-legacy --dry-run`, then without `--dry-run`, for assets deleted under Stage 5.

## Rollback

App only (preferred): set the flag to false (Stage 5 delete flow; the additive schema can stay). Drain first with `run` until `status` shows no active jobs.
Schema: archive both job tables, run `docs/011_media_deletion_jobs.down.sql`, and remove the 011 file from `migrations/` in the same deploy. Last resort: restore the backup.

## Running the tests

```
npm test                                   # unit tests (no DB, no AWS)
docker run -d --name klientyora-stage6-testdb -e POSTGRES_PASSWORD=<pw> -e POSTGRES_DB=klientyora_stage6_test -p 127.0.0.1:55499:5432 postgres:18-alpine
STAGE6_TEST_DATABASE_URL=postgresql://postgres:<pw>@127.0.0.1:55499/klientyora_stage6_test npm run test:stage6
```
The DB helper refuses any database that is not on loopback and named with `test`.
Not covered on Windows: SIGTERM/SIGINT handling of the script (Windows cannot deliver catchable signals to a child). The same stop path is unit-tested through `runBatch({ shouldStop })`; run the signal test on Linux CI before production.
