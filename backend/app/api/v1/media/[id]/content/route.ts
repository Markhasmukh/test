import { getMediaService } from "@/storage";
import { withMediaRoute } from "@/storage/route-helpers";

export const dynamic = "force-dynamic";

/*
 * GET /api/v1/media/{id}/content?variant=main|thumb  (editor token required)
 * Streams the stored AVIF image or thumbnail from private S3 for authenticated
 * admin previews while MEDIA_CDN_URL is not yet configured.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const variant = new URL(request.url).searchParams.get("variant") === "thumb" ? "thumb" : "main";
  return withMediaRoute(`media content ${id}`, request, async () => {
    const { bytes, contentType } = await getMediaService().getObjectContent(id, variant);
    const body = Buffer.from(bytes);
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(body.byteLength),
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}
