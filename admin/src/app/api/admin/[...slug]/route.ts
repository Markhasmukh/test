import { requireAdminAuthAsync } from "@/lib/admin-auth";
import { forwardToBackendMedia, relayBackendJson } from "@/lib/backend-media";

export const dynamic = "force-dynamic";

const SEGMENT_REGEX = /^[a-z0-9-]+$/i;

function buildUpstreamPath(slug: string[], requestUrl: string): string | null {
  if (!slug.length || slug.length > 6) return null;
  // Block direct browser access to internal backend auth endpoints.
  if (slug[0]!.toLowerCase() === "auth") return null;
  for (const segment of slug) {
    if (!SEGMENT_REGEX.test(segment)) return null;
  }
  const url = new URL(requestUrl);
  return `/api/v1/admin/${slug.map(encodeURIComponent).join("/")}${url.search}`;
}

async function proxy(
  request: Request,
  ctx: { params: Promise<{ slug: string[] }> },
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
): Promise<Response> {
  const denied = await requireAdminAuthAsync(request, { enforceCsrf: method !== "GET" });
  if (denied) return denied;
  const { slug } = await ctx.params;
  const upstreamPath = buildUpstreamPath(slug, request.url);
  if (!upstreamPath) {
    return Response.json(
      { error: { code: "INVALID_PATH", message: "Invalid admin API path." } },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const init: RequestInit = { method };
  if (method === "POST" || method === "PUT" || method === "PATCH") {
    const bodyText = await request.text();
    if (bodyText) {
      init.body = bodyText;
      init.headers = { "Content-Type": request.headers.get("content-type") ?? "application/json" };
    }
  }

  const upstream = await forwardToBackendMedia(upstreamPath, init);
  return relayBackendJson(upstream);
}

type Ctx = { params: Promise<{ slug: string[] }> };

export function GET(request: Request, ctx: Ctx) {
  return proxy(request, ctx, "GET");
}
export function POST(request: Request, ctx: Ctx) {
  return proxy(request, ctx, "POST");
}
export function PUT(request: Request, ctx: Ctx) {
  return proxy(request, ctx, "PUT");
}
export function PATCH(request: Request, ctx: Ctx) {
  return proxy(request, ctx, "PATCH");
}
export function DELETE(request: Request, ctx: Ctx) {
  return proxy(request, ctx, "DELETE");
}
