export const dynamic = "force-dynamic";

/**
 * Liveness check: the process is up and answering. Deliberately does NOT
 * touch the database; use /api/ready for that.
 */
export function GET() {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
