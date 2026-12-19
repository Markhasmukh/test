import { requireAdminAuthAsync } from "@/lib/admin-auth";
import { forwardToBackendMedia, relayBackendJson } from "@/lib/backend-media";

export const dynamic = "force-dynamic";

const MAX_UPLOAD_REQUEST_BYTES = 10 * 1024 * 1024 + 64 * 1024;

export async function GET(request: Request) {
  const denied = await requireAdminAuthAsync(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const query = url.searchParams.toString();
  const path = query ? `/api/v1/media?${query}` : "/api/v1/media";
  const upstream = await forwardToBackendMedia(path, { method: "GET" });
  return relayBackendJson(upstream);
}

export async function POST(request: Request) {
  const denied = await requireAdminAuthAsync(request, { enforceCsrf: true });
  if (denied) return denied;

  const declared = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > MAX_UPLOAD_REQUEST_BYTES) {
    return Response.json(
      { error: { code: "TOO_LARGE", message: "Upload request exceeds the 10 MB limit." } },
      { status: 413, headers: { "Cache-Control": "no-store" } }
    );
  }
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    return Response.json(
      { error: { code: "INVALID_FORM", message: "Invalid multipart form payload." } },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const reader = request.body?.getReader();
  if (!reader) {
    return Response.json(
      { error: { code: "INVALID_FORM", message: "Invalid multipart form payload." } },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_UPLOAD_REQUEST_BYTES) {
      await reader.cancel().catch(() => undefined);
      return Response.json(
        { error: { code: "TOO_LARGE", message: "Upload request exceeds the 10 MB limit." } },
        { status: 413, headers: { "Cache-Control": "no-store" } }
      );
    }
    chunks.push(value);
  }
  const bodyBytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bodyBytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const upstream = await forwardToBackendMedia("/api/v1/media", {
    method: "POST",
    headers: { "Content-Type": contentType },
    body: Buffer.from(bodyBytes),
  });
  return relayBackendJson(upstream);
}
