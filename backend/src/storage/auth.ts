import "server-only";
import { requireAdmin } from "../admin/auth.ts";

/** Delegates media auth checks to the shared admin Bearer guard. */
export function requireMediaAdmin(request: Request): Response | null {
  return requireAdmin(request);
}
