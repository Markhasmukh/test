import { requireAdminAuthAsync } from "@/lib/admin-auth";
import { forwardToBackendMedia } from "@/lib/backend-media";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminAuthAsync(request);
  if (denied) return denied;
  const { id } = await params;
  const variant = new URL(request.url).searchParams.get("variant") === "thumb" ? "thumb" : "main";
  const upstream = await forwardToBackendMedia(
    `/api/v1/media/${encodeURIComponent(id)}/content?variant=${variant}`,
    { method: "GET" }
  );

  if (!upstream.ok) {
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "image/avif",
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
