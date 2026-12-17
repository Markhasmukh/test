import { pingDatabase } from "@/db";

export const dynamic = "force-dynamic";

/*
 * Readiness check: is the backend able to serve content right now?
 * Pings the database. Point your load balancer / Docker HEALTHCHECK /
 * uptime monitor here.
 *
 * /api/health stays a plain liveness check ("is the process up?") with no
 * database access, so a database outage doesn't make the platform restart
 * a healthy server in a loop.
 */
export async function GET() {
  try {
    await pingDatabase();
    return Response.json({ status: "ready", database: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[ready] database check failed:", error);
    return Response.json(
      { status: "not_ready", database: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
