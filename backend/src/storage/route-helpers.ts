import "server-only";
import { jsonError } from "../http.ts";
import { isStorageError } from "./errors.ts";
import { requireMediaAdmin } from "./auth.ts";

const NO_STORE = { "Cache-Control": "no-store" };

export function mediaJson(body: unknown, status = 200) {
  return Response.json(body, { status, headers: NO_STORE });
}

/**
 * Wraps a media route: checks the editor token, maps StorageError to its
 * HTTP status, and turns anything else into a logged, generic 500.
 */
export async function withMediaRoute(label: string, request: Request, handler: () => Promise<Response>): Promise<Response> {
  const denied = requireMediaAdmin(request);
  if (denied) return denied;
  try {
    return await handler();
  } catch (error) {
    if (isStorageError(error)) {
      if (error.status >= 500) console.error(`[api] ${label}:`, error.code, error.message, error.cause ?? "");
      return jsonError(error.status, error.code, error.message, NO_STORE);
    }
    console.error(`[api] ${label} failed:`, error);
    return jsonError(500, "UNAVAILABLE", "Media storage is temporarily unavailable. Please try again shortly.", NO_STORE);
  }
}

/**
 * Legacy presigned-upload routes are DEPRECATED (kept, hardened). Adds
 * standard deprecation headers and logs one structured usage line (no
 * personal data) so we can confirm no external integration still uses them
 * before retiring them. Behaviour is unchanged.
 */
export function markLegacyDeprecated(response: Response, route: "uploads" | "uploads_complete"): Response {
  try {
    response.headers.set("Deprecation", "true");
    response.headers.set("Link", '</api/v1/media>; rel="successor-version"');
    response.headers.set("X-Klientyora-Deprecated", "Use POST /api/v1/media (server-processed upload).");
  } catch {
    // Immutable headers: deprecation headers are best-effort only.
  }
  console.warn(JSON.stringify({ ts: new Date().toISOString(), level: "warn", event: "legacy_presigned_upload_used", route, status: response.status }));
  return response;
}
