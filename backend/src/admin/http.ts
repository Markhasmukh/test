import "server-only";
import { ZodError } from "zod";
import { jsonError } from "../http.ts";
import { requireAdmin } from "./auth.ts";

export const NO_STORE = { "Cache-Control": "no-store" };

export class AdminApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
  }
}

export function adminJson(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: NO_STORE });
}

export function mapPgError(error: unknown): Response | null {
  if (!error || typeof error !== "object") return null;
  const e = error as { code?: string; constraint?: string; detail?: string; message?: string };
  if (e.code === "23505") {
    return jsonError(409, "CONFLICT", "A record with this unique value (slug or email) already exists.", NO_STORE);
  }
  if (e.code === "23503") {
    return jsonError(409, "REFERENCE_CONFLICT", "This record is referenced by existing content or references a missing record.", NO_STORE);
  }
  if (e.code === "22P02") {
    return jsonError(400, "INVALID_INPUT", "Invalid identifier or value syntax.", NO_STORE);
  }
  if (e.code === "23514") {
    return jsonError(400, "VALIDATION_ERROR", e.detail || "Record violates database validation rules.", NO_STORE);
  }
  if (e.code === "23502") {
    return jsonError(400, "MISSING_FIELD", "A required database field is missing.", NO_STORE);
  }
  return null;
}

export async function withAdminRoute(
  label: string,
  request: Request,
  handler: () => Promise<Response>
): Promise<Response> {
  const denied = requireAdmin(request);
  if (denied) return denied;
  try {
    return await handler();
  } catch (error) {
    if (error instanceof AdminApiError) {
      return jsonError(error.status, error.code, error.message, NO_STORE);
    }
    if (error instanceof ZodError) {
      const msg = error.issues
        .map((i) => `${i.path.join(".") || "input"}: ${i.message}`)
        .slice(0, 4)
        .join("; ");
      return jsonError(400, "VALIDATION_ERROR", msg || "Invalid request payload.", NO_STORE);
    }
    const mapped = mapPgError(error);
    if (mapped) return mapped;
    console.error(`[admin-api] ${label} failed:`, error);
    return jsonError(500, "UNAVAILABLE", "Admin operation failed. Please try again shortly.", NO_STORE);
  }
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AdminApiError(400, "INVALID_JSON", "Invalid JSON payload.");
  }
}
