import { requireAdminAuthAsync } from "@/lib/admin-auth";
import { forwardToBackendMedia, relayBackendJson } from "@/lib/backend-media";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminAuthAsync(request);
  if (denied) return denied;
  const { id } = await params;
  const upstream = await forwardToBackendMedia(`/api/v1/media/${encodeURIComponent(id)}`, {
    method: "GET",
  });
  return relayBackendJson(upstream);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminAuthAsync(request, { enforceCsrf: true });
  if (denied) return denied;
  const declared = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > 16 * 1024) {
    return Response.json(
      { error: { code: "TOO_LARGE", message: "Metadata payload is too large." } },
      { status: 413, headers: { "Cache-Control": "no-store" } }
    );
  }
  const { id } = await params;
  const body = await request.text();
  if (Buffer.byteLength(body, "utf8") > 16 * 1024) {
    return Response.json(
      { error: { code: "TOO_LARGE", message: "Metadata payload is too large." } },
      { status: 413, headers: { "Cache-Control": "no-store" } }
    );
  }
  const upstream = await forwardToBackendMedia(`/api/v1/media/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body,
  });
  return relayBackendJson(upstream);
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminAuthAsync(request, { enforceCsrf: true });
  if (denied) return denied;
  const { id } = await params;
  const upstream = await forwardToBackendMedia(`/api/v1/media/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  return relayBackendJson(upstream);
}
