import { z } from "zod";
import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { handleAdminLoginRateLimit } from "@/admin/auth-state";
import { normalizeAdminEmail, MAX_ADMIN_PASSWORD_LENGTH } from "@/admin/crypto";
import { verifyAdminPasswordLogin } from "@/admin/users";
import { jsonError } from "@/http";

export const dynamic = "force-dynamic";

const loginPayloadSchema = z.object({
  email: z.string().trim().min(3).max(254).email(),
  password: z.string().min(1).max(MAX_ADMIN_PASSWORD_LENGTH),
  clientKey: z.string().max(64).optional(),
});

export async function POST(request: Request) {
  return withAdminRoute("admin email login", request, async () => {
    const raw = await parseJsonBody(request);
    const parsed = loginPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError(401, "INVALID_CREDENTIALS", "Invalid email or password.", {
        "Cache-Control": "no-store",
      });
    }

    const email = normalizeAdminEmail(parsed.data.email);
    const ipKey = `ip:${parsed.data.clientKey ?? "direct"}`;
    const emailKey = `email:${email}`;

    const [ipCheck, emailCheck] = await Promise.all([
      handleAdminLoginRateLimit("check", ipKey),
      handleAdminLoginRateLimit("check", emailKey),
    ]);
    if (ipCheck.limited || emailCheck.limited) {
      return jsonError(
        429,
        "TOO_MANY_ATTEMPTS",
        "Too many failed login attempts. Wait 15 minutes and try again.",
        { "Cache-Control": "no-store" }
      );
    }

    const result = await verifyAdminPasswordLogin(email, parsed.data.password);
    if (!result) {
      const [ipFail, emailFail] = await Promise.all([
        handleAdminLoginRateLimit("fail", ipKey),
        handleAdminLoginRateLimit("fail", emailKey),
      ]);
      if (ipFail.limited || emailFail.limited) {
        return jsonError(
          429,
          "TOO_MANY_ATTEMPTS",
          "Too many failed login attempts. Wait 15 minutes and try again.",
          { "Cache-Control": "no-store" }
        );
      }
      return jsonError(401, "INVALID_CREDENTIALS", "Invalid email or password.", {
        "Cache-Control": "no-store",
      });
    }

    await Promise.all([
      handleAdminLoginRateLimit("clear", ipKey),
      handleAdminLoginRateLimit("clear", emailKey),
    ]);
    return adminJson(result);
  });
}
