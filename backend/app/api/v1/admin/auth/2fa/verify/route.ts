import { z } from "zod";
import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { handleAdminLoginRateLimit } from "@/admin/auth-state";
import {
  consumeMfaChallengeJti,
  isUserSessionTokenRevoked,
  JTI_HEX_PATTERN,
  UUID_PATTERN,
  verifyAdminTotpChallenge,
} from "@/admin/users";
import { jsonError } from "@/http";

export const dynamic = "force-dynamic";

const verifySchema = z.object({
  userId: z.string().regex(UUID_PATTERN),
  challengeJti: z.string().regex(JTI_HEX_PATTERN),
  challengeExpiresAtMs: z.number().int().positive(),
  purpose: z.enum(["totp_verify", "totp_setup"]),
  code: z.string().regex(/^\d{6}$/),
  clientKey: z.string().max(64).optional(),
});

export async function POST(request: Request) {
  return withAdminRoute("admin 2FA verify", request, async () => {
    const raw = await parseJsonBody(request);
    const parsed = verifySchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError(400, "INVALID_CODE", "Enter a valid 6-digit code.", {
        "Cache-Control": "no-store",
      });
    }

    const { userId, challengeJti, challengeExpiresAtMs, purpose, code, clientKey } = parsed.data;
    if (challengeExpiresAtMs <= Date.now() || (await isUserSessionTokenRevoked(challengeJti))) {
      return jsonError(401, "INVALID_CHALLENGE", "Verification expired. Sign in again.", {
        "Cache-Control": "no-store",
      });
    }
    const ipKey = `2fa-ip:${clientKey ?? "direct"}`;
    const userKey = `2fa-user:${userId}`;

    const [ipCheck, userCheck] = await Promise.all([
      handleAdminLoginRateLimit("check", ipKey),
      handleAdminLoginRateLimit("check", userKey),
    ]);
    if (ipCheck.limited || userCheck.limited) {
      return jsonError(
        429,
        "TOO_MANY_ATTEMPTS",
        "Too many invalid codes. Wait 15 minutes and try again.",
        { "Cache-Control": "no-store" }
      );
    }

    const result = await verifyAdminTotpChallenge(userId, code, purpose);
    if (!result.ok) {
      if (result.code === "INVALID_CHALLENGE") {
        return jsonError(401, "INVALID_CHALLENGE", "Verification expired. Sign in again.", {
          "Cache-Control": "no-store",
        });
      }
      const [ipFail, userFail] = await Promise.all([
        handleAdminLoginRateLimit("fail", ipKey),
        handleAdminLoginRateLimit("fail", userKey),
      ]);
      if (ipFail.limited || userFail.limited) {
        return jsonError(
          429,
          "TOO_MANY_ATTEMPTS",
          "Too many invalid codes. Wait 15 minutes and try again.",
          { "Cache-Control": "no-store" }
        );
      }
      const message =
        result.code === "CODE_ALREADY_USED"
          ? "Code already used. Wait for the next 6-digit code."
          : "Invalid 6-digit code.";
      return jsonError(401, result.code, message, { "Cache-Control": "no-store" });
    }

    // Consume challenge JTI atomically so the same MFA cookie cannot be replayed.
    const consumed = await consumeMfaChallengeJti(challengeJti, challengeExpiresAtMs);
    if (!consumed) {
      return jsonError(401, "INVALID_CHALLENGE", "Verification already used. Sign in again.", {
        "Cache-Control": "no-store",
      });
    }

    await Promise.all([
      handleAdminLoginRateLimit("clear", ipKey),
      handleAdminLoginRateLimit("clear", userKey),
    ]);

    return adminJson({
      verified: true,
      user: result.user,
      sessionVersion: result.sessionVersion,
    });
  });
}
