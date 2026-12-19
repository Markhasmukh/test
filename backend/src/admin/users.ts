import "server-only";
import { getPool } from "../db.ts";
import {
  buildOtpAuthUri,
  decryptTotpSecret,
  DUMMY_PASSWORD_HASH,
  encryptTotpSecret,
  formatTotpSecretForDisplay,
  generateTotpSecret,
  MAX_ADMIN_PASSWORD_LENGTH,
  MIN_ADMIN_PASSWORD_LENGTH,
  normalizeAdminEmail,
  TOTP_ISSUER,
  verifyPassword,
  verifyTotpCode,
  hashPassword,
} from "./crypto.ts";

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const JTI_HEX_PATTERN = /^[0-9a-f]{32}$/;

export interface PublicAdminUser {
  id: string;
  email: string;
  name: string;
  role: "admin" | "editor";
  totpEnabled: boolean;
}

export interface AdminUsersDb {
  query(text: string, values?: unknown[]): Promise<{ rows: Array<Record<string, unknown>> }>;
}

interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  role: "admin" | "editor";
  password_hash: string;
  totp_enabled: boolean;
  totp_secret_enc: string | null;
  totp_pending_secret_enc: string | null;
  totp_last_step: string | number | null;
  is_active: boolean;
  session_version: number;
}

function asUserRow(row: unknown): AdminUserRow | undefined {
  return row ? (row as AdminUserRow) : undefined;
}

function getDb(db?: AdminUsersDb): AdminUsersDb {
  if (db) return db;
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required for admin user authentication.");
  }
  return getPool();
}

function toPublicUser(row: Pick<AdminUserRow, "id" | "email" | "name" | "role" | "totp_enabled">): PublicAdminUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role === "editor" ? "editor" : "admin",
    totpEnabled: Boolean(row.totp_enabled),
  };
}

export type PasswordLoginResult =
  | {
      status: "totp_required";
      user: PublicAdminUser;
      sessionVersion: number;
    }
  | {
      status: "totp_setup_required";
      user: PublicAdminUser;
      sessionVersion: number;
      secretBase32: string;
      secretFormatted: string;
      otpauthUri: string;
      issuer: string;
    };

export async function verifyAdminPasswordLogin(
  rawEmail: string,
  password: string,
  options: { db?: AdminUsersDb; env?: Record<string, string | undefined> } = {}
): Promise<PasswordLoginResult | null> {
  const email = normalizeAdminEmail(rawEmail);
  const db = getDb(options.db);

  const { rows } = await db.query(
    `SELECT id, email, name, role, password_hash, totp_enabled, totp_secret_enc,
            totp_pending_secret_enc, totp_last_step, is_active, session_version
     FROM admin_users
     WHERE email = $1
     LIMIT 1`,
    [email]
  );

  const row = asUserRow(rows[0]);
  if (!row || !row.is_active) {
    // Keep timing uniform even when the email is unknown or disabled.
    await verifyPassword(password, DUMMY_PASSWORD_HASH);
    return null;
  }

  const ok = await verifyPassword(password, row.password_hash);
  if (!ok) return null;

  const user = toPublicUser(row);
  if (row.totp_enabled) {
    return {
      status: "totp_required",
      user,
      sessionVersion: Number(row.session_version),
    };
  }

  const secretBase32 = generateTotpSecret();
  const secretEnc = encryptTotpSecret(secretBase32, options.env);
  await db.query(
    `UPDATE admin_users
     SET totp_pending_secret_enc = $2
     WHERE id = $1 AND totp_enabled = false`,
    [row.id, secretEnc]
  );

  return {
    status: "totp_setup_required",
    user,
    sessionVersion: Number(row.session_version),
    secretBase32,
    secretFormatted: formatTotpSecretForDisplay(secretBase32),
    otpauthUri: buildOtpAuthUri(row.email, secretBase32, TOTP_ISSUER),
    issuer: TOTP_ISSUER,
  };
}

export type TotpVerifyResult =
  | { ok: true; user: PublicAdminUser; sessionVersion: number }
  | { ok: false; code: "INVALID_CODE" | "CODE_ALREADY_USED" | "INVALID_CHALLENGE" };

export async function verifyAdminTotpChallenge(
  userId: string,
  code: string,
  purpose: "totp_verify" | "totp_setup",
  options: { db?: AdminUsersDb; env?: Record<string, string | undefined>; nowMs?: number } = {}
): Promise<TotpVerifyResult> {
  if (!UUID_PATTERN.test(userId)) {
    return { ok: false, code: "INVALID_CHALLENGE" };
  }
  const db = getDb(options.db);
  const { rows } = await db.query(
    `SELECT id, email, name, role, totp_enabled, totp_secret_enc,
            totp_pending_secret_enc, totp_last_step, is_active, session_version
     FROM admin_users
     WHERE id = $1
     LIMIT 1`,
    [userId]
  );

  const row = asUserRow(rows[0]);
  if (!row || !row.is_active) {
    return { ok: false, code: "INVALID_CHALLENGE" };
  }

  if (purpose === "totp_verify") {
    if (!row.totp_enabled || !row.totp_secret_enc) {
      return { ok: false, code: "INVALID_CHALLENGE" };
    }
    const secret = decryptTotpSecret(row.totp_secret_enc, options.env);
    const matchedStep = verifyTotpCode(secret, code, { nowMs: options.nowMs });
    if (matchedStep === null) {
      return { ok: false, code: "INVALID_CODE" };
    }

    const updated = await db.query(
      `UPDATE admin_users
       SET totp_last_step = $2, last_login_at = now()
       WHERE id = $1
         AND is_active = true
         AND totp_enabled = true
         AND (totp_last_step IS NULL OR totp_last_step < $2)
       RETURNING id, email, name, role, totp_enabled, session_version`,
      [row.id, matchedStep]
    );

    const updatedRow = asUserRow(updated.rows[0]);
    if (!updatedRow) {
      return { ok: false, code: "CODE_ALREADY_USED" };
    }
    return {
      ok: true,
      user: toPublicUser(updatedRow),
      sessionVersion: Number(updatedRow.session_version),
    };
  }

  // First-time 2FA enrollment confirmation
  if (row.totp_enabled || !row.totp_pending_secret_enc) {
    return { ok: false, code: "INVALID_CHALLENGE" };
  }
  const pendingSecret = decryptTotpSecret(row.totp_pending_secret_enc, options.env);
  const matchedStep = verifyTotpCode(pendingSecret, code, { nowMs: options.nowMs });
  if (matchedStep === null) {
    return { ok: false, code: "INVALID_CODE" };
  }

  const updated = await db.query(
    `UPDATE admin_users
     SET totp_enabled = true,
         totp_secret_enc = totp_pending_secret_enc,
         totp_pending_secret_enc = NULL,
         totp_last_step = $2,
         last_login_at = now()
     WHERE id = $1
       AND is_active = true
       AND totp_enabled = false
       AND totp_pending_secret_enc IS NOT NULL
     RETURNING id, email, name, role, totp_enabled, session_version`,
    [row.id, matchedStep]
  );

  const updatedRow = asUserRow(updated.rows[0]);
  if (!updatedRow) {
    return { ok: false, code: "INVALID_CHALLENGE" };
  }
  return {
    ok: true,
    user: toPublicUser(updatedRow),
    sessionVersion: Number(updatedRow.session_version),
  };
}

export async function revokeUserSessionToken(
  jti: string,
  expiresAtMs: number,
  options: { db?: AdminUsersDb } = {}
): Promise<void> {
  if (!JTI_HEX_PATTERN.test(jti)) {
    throw new Error("Invalid session identifier.");
  }
  const db = getDb(options.db);
  const expiresAtIso = new Date(
    Number.isFinite(expiresAtMs) && expiresAtMs > Date.now()
      ? expiresAtMs
      : Date.now() + 24 * 60 * 60 * 1000
  ).toISOString();

  await db.query(
    `INSERT INTO admin_revoked_sessions (jti, expires_at)
     VALUES ($1, $2::timestamptz)
     ON CONFLICT (jti) DO UPDATE SET expires_at = GREATEST(admin_revoked_sessions.expires_at, EXCLUDED.expires_at)`,
    [jti, expiresAtIso]
  );

  if (Math.random() < 0.02) {
    db.query("DELETE FROM admin_revoked_sessions WHERE expires_at < now()").catch((err) =>
      console.error("[admin-users] revoked sessions cleanup failed:", err)
    );
  }
}

export async function isUserSessionTokenRevoked(
  jti: string,
  options: { db?: AdminUsersDb } = {}
): Promise<boolean> {
  if (!JTI_HEX_PATTERN.test(jti)) return true;
  const db = getDb(options.db);
  const { rows } = await db.query(
    `SELECT 1 FROM admin_revoked_sessions
     WHERE jti = $1 AND expires_at > now()
     LIMIT 1`,
    [jti]
  );
  return rows.length > 0;
}

/**
 * Atomically consumes a single-use MFA challenge JTI. Returns false if the JTI
 * was already consumed.
 */
export async function consumeMfaChallengeJti(
  jti: string,
  expiresAtMs: number,
  options: { db?: AdminUsersDb } = {}
): Promise<boolean> {
  if (!JTI_HEX_PATTERN.test(jti)) return false;
  const db = getDb(options.db);
  const expiresAtIso = new Date(
    Number.isFinite(expiresAtMs) && expiresAtMs > Date.now()
      ? expiresAtMs
      : Date.now() + 10 * 60 * 1000
  ).toISOString();

  const { rows } = await db.query(
    `INSERT INTO admin_revoked_sessions (jti, expires_at)
     VALUES ($1, $2::timestamptz)
     ON CONFLICT (jti) DO NOTHING
     RETURNING jti`,
    [jti, expiresAtIso]
  );
  return rows.length > 0;
}

export async function checkAdminUserSession(
  jti: string,
  userId: string,
  sessionVersion: number,
  options: { db?: AdminUsersDb } = {}
): Promise<{ revoked: true } | { revoked: false; user: PublicAdminUser }> {
  if (!JTI_HEX_PATTERN.test(jti) || !UUID_PATTERN.test(userId) || !Number.isInteger(sessionVersion) || sessionVersion < 1) {
    return { revoked: true };
  }
  const db = getDb(options.db);
  const revoked = await isUserSessionTokenRevoked(jti, { db });
  if (revoked) return { revoked: true };

  const { rows } = await db.query(
    `SELECT id, email, name, role, totp_enabled, is_active, session_version
     FROM admin_users
     WHERE id = $1
     LIMIT 1`,
    [userId]
  );

  const row = asUserRow(rows[0]);
  if (!row || !row.is_active || Number(row.session_version) !== sessionVersion) {
    return { revoked: true };
  }
  return { revoked: false, user: toPublicUser(row) };
}

export async function changeAdminUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  options: { db?: AdminUsersDb } = {}
): Promise<
  | { ok: true; user: PublicAdminUser; sessionVersion: number }
  | { ok: false; code: "INVALID_PASSWORD" | "WEAK_PASSWORD" | "NOT_FOUND" }
> {
  if (!UUID_PATTERN.test(userId)) {
    return { ok: false, code: "NOT_FOUND" };
  }
  if (
    typeof newPassword !== "string" ||
    newPassword.length < MIN_ADMIN_PASSWORD_LENGTH ||
    newPassword.length > MAX_ADMIN_PASSWORD_LENGTH
  ) {
    return { ok: false, code: "WEAK_PASSWORD" };
  }

  const db = getDb(options.db);
  const { rows } = await db.query(
    `SELECT id, email, name, role, password_hash, totp_enabled, is_active, session_version
     FROM admin_users
     WHERE id = $1
     LIMIT 1`,
    [userId]
  );
  const row = asUserRow(rows[0]);
  if (!row || !row.is_active) {
    return { ok: false, code: "NOT_FOUND" };
  }

  const valid = await verifyPassword(currentPassword, row.password_hash);
  if (!valid) {
    return { ok: false, code: "INVALID_PASSWORD" };
  }

  const nextHash = await hashPassword(newPassword);
  const updated = await db.query(
    `UPDATE admin_users
     SET password_hash = $2,
         session_version = session_version + 1
     WHERE id = $1 AND is_active = true
     RETURNING id, email, name, role, totp_enabled, session_version`,
    [userId, nextHash]
  );
  const nextRow = asUserRow(updated.rows[0]);
  if (!nextRow) {
    return { ok: false, code: "NOT_FOUND" };
  }
  return {
    ok: true,
    user: toPublicUser(nextRow),
    sessionVersion: Number(nextRow.session_version),
  };
}
