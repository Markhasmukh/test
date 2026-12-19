import { z } from "zod";
import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { MAX_ADMIN_PASSWORD_LENGTH, MIN_ADMIN_PASSWORD_LENGTH } from "@/admin/crypto";
import { changeAdminUserPassword, UUID_PATTERN } from "@/admin/users";
import { jsonError } from "@/http";

export const dynamic = "force-dynamic";

const passwordChangeSchema = z.object({
  userId: z.string().regex(UUID_PATTERN),
  currentPassword: z.string().min(1).max(MAX_ADMIN_PASSWORD_LENGTH),
  newPassword: z.string().min(MIN_ADMIN_PASSWORD_LENGTH).max(MAX_ADMIN_PASSWORD_LENGTH),
});

export async function POST(request: Request) {
  return withAdminRoute("admin password change", request, async () => {
    const raw = await parseJsonBody(request);
    const parsed = passwordChangeSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError(
        400,
        "WEAK_PASSWORD",
        `New password must be ${MIN_ADMIN_PASSWORD_LENGTH}-${MAX_ADMIN_PASSWORD_LENGTH} characters.`,
        { "Cache-Control": "no-store" }
      );
    }

    const result = await changeAdminUserPassword(
      parsed.data.userId,
      parsed.data.currentPassword,
      parsed.data.newPassword
    );
    if (!result.ok) {
      if (result.code === "INVALID_PASSWORD") {
        return jsonError(401, "INVALID_PASSWORD", "Current password is incorrect.", {
          "Cache-Control": "no-store",
        });
      }
      if (result.code === "WEAK_PASSWORD") {
        return jsonError(
          400,
          "WEAK_PASSWORD",
          `New password must be ${MIN_ADMIN_PASSWORD_LENGTH}-${MAX_ADMIN_PASSWORD_LENGTH} characters.`,
          { "Cache-Control": "no-store" }
        );
      }
      return jsonError(404, "NOT_FOUND", "Admin account not found.", {
        "Cache-Control": "no-store",
      });
    }

    return adminJson({
      updated: true,
      user: result.user,
      sessionVersion: result.sessionVersion,
    });
  });
}
