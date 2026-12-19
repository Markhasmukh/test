import { getMediaService } from "@/storage";
import { markLegacyDeprecated, mediaJson, withMediaRoute } from "@/storage/route-helpers";
import { isRateLimited } from "@/rate-limit";
import { jsonError } from "@/http";

export const dynamic = "force-dynamic";

const UPLOAD_RATE_LIMIT = { bucket: "media-upload", limit: 30, windowMs: 60 * 1000 };

/*
 * DEPRECATED (kept for compatibility): prefer POST /api/v1/media. See STORAGE.md.
 * POST /api/v1/media/uploads   (editor token required, legacy flow)
 * Body: { "filename": "photo.jpg", "contentType": "image/jpeg", "size": 123456 }
 * 201:  { asset, upload: { url, fields, expiresAt } }
 * Staging object is forced private/no-store; POST /complete decodes, validates
 * dimensions/pixels/frames, strips metadata, converts to AVIF + thumbnail, and
 * removes the raw staging object before marking the row ready.
 */
export async function POST(request: Request) {
  return markLegacyDeprecated(await withMediaRoute("media upload request", request, async () => {
    if (await isRateLimited("authenticated-admin", UPLOAD_RATE_LIMIT)) {
      return jsonError(429, "TOO_MANY_REQUESTS", "Upload rate limit exceeded. Please wait a minute and try again.", {
        "Cache-Control": "no-store",
      });
    }
    let body: { filename?: unknown; contentType?: unknown; size?: unknown };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return jsonError(400, "INVALID_JSON", "Invalid JSON payload.", { "Cache-Control": "no-store" });
    }
    const { asset, upload } = await getMediaService().requestUpload({
      filename: typeof body.filename === "string" ? body.filename : null,
      contentType: typeof body.contentType === "string" ? body.contentType : "",
      size: typeof body.size === "number" ? body.size : Number.NaN,
    });
    // The object key stays internal; only the upload form fields are returned.
    return mediaJson({ asset, upload: { url: upload.url, fields: upload.fields, expiresAt: upload.expiresAt } }, 201);
  }), "uploads");
}
