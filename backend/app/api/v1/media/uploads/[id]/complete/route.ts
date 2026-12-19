import { getMediaService } from "@/storage";
import { markLegacyDeprecated, mediaJson, withMediaRoute } from "@/storage/route-helpers";

export const dynamic = "force-dynamic";

/*
 * DEPRECATED (kept for compatibility): prefer POST /api/v1/media. See STORAGE.md.
 * POST /api/v1/media/uploads/{id}/complete   (editor token required)
 * Verifies the uploaded file (size, type, real image bytes). 200 { asset }
 * when ready; a rejected file is deleted from S3 and the upload marked failed.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return markLegacyDeprecated(await withMediaRoute(`media complete ${id}`, request, async () => {
    const asset = await getMediaService().completeUpload(id);
    return mediaJson({ asset });
  }), "uploads_complete");
}
