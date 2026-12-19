import { describeJob, getDeletionService, getMediaService, type MediaFolder } from "@/storage";
import { mediaJson, withMediaRoute } from "@/storage/route-helpers";
import { jsonError } from "@/http";

export const dynamic = "force-dynamic";

const VALID_FOLDERS = new Set<MediaFolder>(["articles", "authors", "categories", "brand", "uploads"]);

/*
 * GET /api/v1/media/{id}      (editor token required)
 *   200 { asset, download: { url, expiresAt } }
 * PATCH /api/v1/media/{id}    (editor token required)
 *   200 { asset } — updates altText, caption, folder metadata in PostgreSQL.
 * DELETE /api/v1/media/{id}   (editor token required)
 *   200 { deleted: true, s3: "deleted", cdn, cdnCacheCleared, retried, message }
 *   The S3 original + thumbnail are gone. `cdn.status`:
 *     "requested"      CloudFront invalidation created; edges drop the cached
 *                      copy asynchronously (usually within minutes).
 *     "failed"         invalidation NOT created (cdn.code says why); the old
 *                      URL may keep serving the image. Call DELETE again to
 *                      retry only the CDN step (same CallerReference).
 *     "not_configured" no CLOUDFRONT_DISTRIBUTION_ID set.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withMediaRoute(`media get ${id}`, request, async () => {
    const { asset, url, expiresAt } = await getMediaService().getDownloadUrl(id);
    return mediaJson({ asset, download: { url, expiresAt } });
  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withMediaRoute(`media patch ${id}`, request, async () => {
    let body: { altText?: unknown; alt?: unknown; caption?: unknown; folder?: unknown };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return jsonError(400, "INVALID_JSON", "Invalid JSON payload.", { "Cache-Control": "no-store" });
    }
    const rawAlt = body.altText !== undefined ? body.altText : body.alt;
    const altText = typeof rawAlt === "string" ? rawAlt : undefined;
    const caption = typeof body.caption === "string" ? body.caption : undefined;
    const folder = typeof body.folder === "string" && VALID_FOLDERS.has(body.folder as MediaFolder)
      ? (body.folder as MediaFolder)
      : undefined;

    const asset = await getMediaService().updateMetadata(id, { altText, caption, folder });
    return mediaJson({ asset });
  });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withMediaRoute(`media delete ${id}`, request, async () => {
    // Stage 6 (only with MEDIA_DELETION_JOBS_ENABLED=true, after migration 011):
    // crash-safe job; 200 when fully done, 202 while it continues in the background.
    const deletion = getDeletionService();
    if (deletion) {
      const { job, created } = await deletion.requestDelete(id);
      return mediaJson({ accepted: true, created, job, message: describeJob(job) }, job.state === "completed" ? 200 : 202);
    }
    const result = await getMediaService().delete(id);
    const message =
      result.cdn.status === "requested"
        ? "Deleted from storage. CDN cache invalidation is in progress; the old URL stops serving the image within a few minutes."
        : result.cdn.status === "failed"
          ? "Deleted from storage, but the CDN cache was NOT invalidated. The old URL may still serve the image. Retry the delete to retry the invalidation."
          : "Deleted from storage. No CDN invalidation is configured.";
    return mediaJson({ deleted: true, ...result, message });
  });
}
