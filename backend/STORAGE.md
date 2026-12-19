# Media storage (AWS S3)

Code: `src/storage/` · Routes: `app/api/v1/media/` · Table: `migrations/008_media_assets.sql`

- The bucket stays **private**. No ACLs, no public access. Reads use presigned GET URLs that expire after 5 minutes by default.
- Object keys are generated: `klientyora/media/<yyyy>/<mm>/<uuid>.<ext>`. Client filenames are stored only as sanitised display text.
- Accepted types are JPEG, PNG, WebP, AVIF and GIF. SVG is refused. Max size is `MEDIA_MAX_UPLOAD_BYTES` (10 MB). Uploads are checked in three places: the declared type and size, S3's presigned-POST policy, and the real file bytes (magic numbers) after upload.
- PostgreSQL stores only the key and metadata (`media_assets`).

## API (all require `Authorization: Bearer $MEDIA_ADMIN_TOKEN`)

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/media/uploads` | `{filename, contentType, size}` → pending asset + presigned POST form |
| POST | `/api/v1/media/uploads/{id}/complete` | verify the uploaded file → `ready`, or delete it and mark it `failed` |
| POST | `/api/v1/media` | direct multipart upload (field `file`) through the server |
| GET | `/api/v1/media/{id}` | metadata + short-lived download URL |
| DELETE | `/api/v1/media/{id}` | delete the object, mark the row `deleted` |

Run `MediaService.cleanupStalePending()` on a schedule to remove uploads that never completed. As a backstop, add a bucket lifecycle rule that aborts incomplete multipart uploads after 1 day.

## Deleting media and the CDN cache

`DELETE /api/v1/media/{id}` deletes the original and thumbnail from S3, marks the row deleted, then creates one CloudFront invalidation for exactly those two paths (never `/*`). It answers `200` with `cdn.status`:
- `requested`: invalidation created; edges drop the cached copy within minutes. This is not reported as complete.
- `failed` (`cdn.code` = `ACCESS_DENIED`, `THROTTLED`, …): S3 is deleted but the old URL may still serve the image. Calling DELETE again retries only the invalidation.
- `not_configured`: `CLOUDFRONT_DISTRIBUTION_ID` is not set.

Retries reuse a CallerReference built from the asset and its deletion time, so CloudFront returns the existing invalidation instead of creating another. Needs `cloudfront:CreateInvalidation` on `arn:aws:cloudfront::936270099642:distribution/E29N4LSMS5XIY0`. Reading invalidation status would also need `cloudfront:GetInvalidation`; without it the status is reported as unknown.

## Stage 6: crash-safe deletion (off by default)

With `MEDIA_DELETION_JOBS_ENABLED=true` (only after migration 011 is applied), DELETE runs a recoverable job instead of the inline flow above: `202` while in progress, `200` when CloudFront confirmed completion, and `GET /api/v1/media/{id}/deletion` reports progress. See `docs/STAGE-6-DELETION.md`.

## Legacy presigned uploads (deprecated)

`POST /api/v1/media/uploads` and `POST /api/v1/media/uploads/{id}/complete` still work, hardened as before. They now return `Deprecation: true` and log a `legacy_presigned_upload_used` line on every call. Retire them once those logs show no use for an agreed period and no external integration depends on them. Use `POST /api/v1/media` instead.

## Credentials

Never put access keys in `.env` files. The SDK's default chain is used:
- **AWS production:** an IAM role on the EC2 instance, ECS task or Lambda.
- **Locally:** the AWS CLI profile (`aws configure` or `aws sso login`; set `AWS_PROFILE` if it isn't `default`).

Minimum IAM policy for the app role:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::klientyora-production-assets-936270099642-ap-south-1-an/klientyora/*" },
    { "Effect": "Allow", "Action": ["s3:GetBucketPublicAccessBlock", "s3:GetBucketOwnershipControls"],
      "Resource": "arn:aws:s3:::klientyora-production-assets-936270099642-ap-south-1-an" }
  ]
}
```

## Bucket settings (set once in the console or CLI)

- Block Public Access: all four settings **on**. Object Ownership: **Bucket owner enforced** (ACLs disabled).
- CORS, so browsers can POST presigned uploads (use your real admin origins):

```json
[{ "AllowedOrigins": ["http://localhost:3002", "https://admin.example.com"],
   "AllowedMethods": ["POST", "GET"], "AllowedHeaders": ["*"], "MaxAgeSeconds": 3000 }]
```

## Commands

- `npm run storage:check`: read-only check that the bucket is private.
- `npm run media:live-test`: real end-to-end test. Converts a test JPEG to AVIF + thumbnail with Sharp, uploads both to S3, verifies them with HeadObject, reads them back, fetches them through CloudFront (`MEDIA_CDN_URL`), then deletes them. It always cleans up. Needs AWS credentials (e.g. `$env:AWS_PROFILE="klientyora"`).
- `npm run media:live-invalidation-test`: real CloudFront test. Uploads a test image, waits until the edge caches it, deletes it from S3, invalidates exactly its two paths, waits, and confirms the old URLs stop serving it.
- `npm test`: unit tests with mocked S3 and CloudFront clients.
- `npm run test:s3:integration`: real S3. Needs `S3_INTEGRATION_TEST=1` and `AWS_S3_TEST_BUCKET`. It writes only under `<prefix>integration-tests/` and deletes what it creates. Using the production bucket needs `S3_INTEGRATION_ALLOW_PROD_BUCKET=yes`.
- `npm run db:migrate`: creates `media_assets` (migration 008).
