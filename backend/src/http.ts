import "server-only";

/**
 * Shared JSON responses for the API routes, so every failure has the same
 * shape: { "error": { "code": "...", "message": "..." } }.
 * Messages are safe for the public: never include SQL, stack traces or
 * provider secrets.
 */

export function jsonError(status: number, code: string, message: string, headers?: HeadersInit) {
  return Response.json({ error: { code, message } }, { status, headers });
}

export function notFound(what: string) {
  return jsonError(404, "NOT_FOUND", `${what} not found.`);
}

/**
 * Runs a route handler and turns any unexpected throw (database down,
 * missing DATABASE_URL, bad row data…) into a clean JSON 500 instead of an
 * empty error page. The real error is logged on the server only.
 */
export async function withApiErrors(
  label: string,
  handler: () => Promise<Response>
): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    console.error(`[api] ${label} failed:`, error);
    return jsonError(500, "UNAVAILABLE", "This content is temporarily unavailable. Please try again shortly.");
  }
}
