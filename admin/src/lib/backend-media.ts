import { getConfiguredAdminToken, MIN_ADMIN_TOKEN_LENGTH } from "./admin-auth.ts";

const BACKEND_URL = process.env.BACKEND_API_URL ?? "http://127.0.0.1:3001";
const TIMEOUT_MS = Math.max(5000, Number.parseInt(process.env.BACKEND_TIMEOUT_MS ?? "30000", 10) || 30000);

export function missingMediaAuthResponse(): Response | null {
  const token = getConfiguredAdminToken();
  if (token.length < MIN_ADMIN_TOKEN_LENGTH) {
    return Response.json(
      {
        error: {
          code: "NOT_CONFIGURED",
          message: "ADMIN_API_TOKEN / MEDIA_ADMIN_TOKEN is not configured on the admin server.",
        },
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
  return null;
}

export async function forwardToBackendMedia(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const denied = missingMediaAuthResponse();
  if (denied) return denied;

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${getConfiguredAdminToken()}`);

  try {
    return await fetch(new URL(path, BACKEND_URL), {
      ...init,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    const isTimeout =
      error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return Response.json(
      {
        error: {
          code: "BACKEND_UNREACHABLE",
          message: isTimeout
            ? "Media backend request timed out."
            : "Could not reach the media backend service.",
        },
      },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function relayBackendJson(upstream: Response): Promise<Response> {
  if (upstream.status === 204) {
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  }
  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "application/json",
      "Cache-Control": "no-store",
    },
  });
}
