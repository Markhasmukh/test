import { describeJob, getDeletionService } from "@/storage";
import { mediaJson, withMediaRoute } from "@/storage/route-helpers";
import { jsonError } from "@/http";

export const dynamic = "force-dynamic";

/*
 * GET /api/v1/media/{id}/deletion   (editor token required)
 *   200 { job, message } — state of the latest deletion job for this media.
 *   Only available with MEDIA_DELETION_JOBS_ENABLED=true (after migration 011).
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withMediaRoute(`media deletion status ${id}`, request, async () => {
    const deletion = getDeletionService();
    if (!deletion) {
      return jsonError(404, "NOT_ENABLED", "Deletion job tracking is not enabled.", { "Cache-Control": "no-store" });
    }
    const job = await deletion.status(id);
    return mediaJson({ job, message: describeJob(job) });
  });
}
