import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  base32Decode,
  base32Encode,
  buildOtpAuthUri,
  computeTotpCodeForStep,
  decryptTotpSecret,
  encryptTotpSecret,
  generateTotpSecret,
  hashPassword,
  verifyPassword,
  verifyTotpCode,
} from "../../src/admin/crypto.ts";
import {
  changeAdminUserPassword,
  checkAdminUserSession,
  consumeMfaChallengeJti,
  revokeUserSessionToken,
  verifyAdminPasswordLogin,
  verifyAdminTotpChallenge,
  type AdminUsersDb,
} from "../../src/admin/users.ts";

const TEST_ENV = { ADMIN_API_TOKEN: "test-secret-for-admin-users-unit-tests-0123456789" };
const USER_ID = "11111111-2222-4333-8444-555555555555";

interface FakeUserRow {
  id: string;
  email: string;
  name: string;
  role: "admin" | "editor";
  password_hash: string;
  totp_enabled: boolean;
  totp_secret_enc: string | null;
  totp_pending_secret_enc: string | null;
  totp_last_step: number | null;
  is_active: boolean;
  session_version: number;
  last_login_at: string | null;
}

function createFakeAdminUsersDb(initialUser: FakeUserRow): {
  db: AdminUsersDb;
  users: Map<string, FakeUserRow>;
  revoked: Map<string, number>;
} {
  const users = new Map<string, FakeUserRow>([[initialUser.id, { ...initialUser }]]);
  const revoked = new Map<string, number>();

  const db: AdminUsersDb = {
    async query(text: string, values: unknown[] = []) {
      const sql = text.replace(/\s+/g, " ").trim();

      if (sql.startsWith("SELECT id, email, name, role, password_hash") && sql.includes("WHERE email = $1")) {
        const email = String(values[0]);
        const found = [...users.values()].find((u) => u.email === email);
        return { rows: found ? [{ ...found }] : [] };
      }

      if (sql.startsWith("SELECT id, email, name, role, totp_enabled, totp_secret_enc") && sql.includes("WHERE id = $1")) {
        const found = users.get(String(values[0]));
        return { rows: found ? [{ ...found }] : [] };
      }

      if (sql.startsWith("SELECT id, email, name, role, password_hash") && sql.includes("WHERE id = $1")) {
        const found = users.get(String(values[0]));
        return { rows: found ? [{ ...found }] : [] };
      }

      if (sql.startsWith("SELECT id, email, name, role, totp_enabled, is_active, session_version FROM admin_users")) {
        const found = users.get(String(values[0]));
        return { rows: found ? [{ ...found }] : [] };
      }

      if (sql.startsWith("UPDATE admin_users SET totp_pending_secret_enc = $2")) {
        const user = users.get(String(values[0]));
        if (user && !user.totp_enabled) {
          user.totp_pending_secret_enc = String(values[1]);
        }
        return { rows: [] };
      }

      if (sql.startsWith("UPDATE admin_users SET totp_last_step = $2")) {
        const user = users.get(String(values[0]));
        const step = Number(values[1]);
        if (
          user &&
          user.is_active &&
          user.totp_enabled &&
          (user.totp_last_step === null || user.totp_last_step < step)
        ) {
          user.totp_last_step = step;
          user.last_login_at = new Date().toISOString();
          return { rows: [{ ...user }] };
        }
        return { rows: [] };
      }

      if (sql.startsWith("UPDATE admin_users SET totp_enabled = true")) {
        const user = users.get(String(values[0]));
        const step = Number(values[1]);
        if (user && user.is_active && !user.totp_enabled && user.totp_pending_secret_enc) {
          user.totp_enabled = true;
          user.totp_secret_enc = user.totp_pending_secret_enc;
          user.totp_pending_secret_enc = null;
          user.totp_last_step = step;
          user.last_login_at = new Date().toISOString();
          return { rows: [{ ...user }] };
        }
        return { rows: [] };
      }

      if (sql.startsWith("UPDATE admin_users SET password_hash = $2")) {
        const user = users.get(String(values[0]));
        if (user && user.is_active) {
          user.password_hash = String(values[1]);
          user.session_version += 1;
          return { rows: [{ ...user }] };
        }
        return { rows: [] };
      }

      if (sql.startsWith("INSERT INTO admin_revoked_sessions (jti, expires_at) VALUES ($1, $2::timestamptz) ON CONFLICT (jti) DO UPDATE")) {
        const jti = String(values[0]);
        const exp = Date.parse(String(values[1]));
        revoked.set(jti, Math.max(revoked.get(jti) ?? 0, exp));
        return { rows: [] };
      }

      if (sql.startsWith("INSERT INTO admin_revoked_sessions (jti, expires_at) VALUES ($1, $2::timestamptz) ON CONFLICT (jti) DO NOTHING")) {
        const jti = String(values[0]);
        if (revoked.has(jti)) return { rows: [] };
        revoked.set(jti, Date.parse(String(values[1])));
        return { rows: [{ jti }] };
      }

      if (sql.startsWith("SELECT 1 FROM admin_revoked_sessions")) {
        const jti = String(values[0]);
        const exp = revoked.get(jti);
        return { rows: exp && exp > Date.now() ? [{ one: 1 }] : [] };
      }

      if (sql.startsWith("DELETE FROM admin_revoked_sessions")) {
        return { rows: [] };
      }

      throw new Error(`Unexpected SQL in fake admin users DB: ${sql}`);
    },
  };

  return { db, users, revoked };
}

describe("admin crypto: scrypt, Base32, RFC 6238 TOTP, AES-256-GCM", () => {
  it("hashes and verifies passwords with scrypt", async () => {
    const hash = await hashPassword("Str0ng!AdminPass#2026");
    assert.match(hash, /^scrypt\$16384\$8\$1\$/);
    assert.equal(await verifyPassword("Str0ng!AdminPass#2026", hash), true);
    assert.equal(await verifyPassword("wrong-password", hash), false);
    assert.equal(await verifyPassword("anything", "not-a-valid-hash"), false);
  });

  it("matches official RFC 6238 SHA-1 test vectors and handles ±1 step skew", () => {
    const seedBase32 = base32Encode(Buffer.from("12345678901234567890", "ascii"));
    assert.deepEqual(base32Decode(seedBase32), Buffer.from("12345678901234567890", "ascii"));

    // RFC 6238 Appendix B: T=59s -> step 1 -> 94287082 -> last 6 digits 287082
    assert.equal(computeTotpCodeForStep(seedBase32, Math.floor(59 / 30)), "287082");
    // T=1111111109s -> 07081804 -> 081804
    assert.equal(computeTotpCodeForStep(seedBase32, Math.floor(1111111109 / 30)), "081804");

    assert.equal(verifyTotpCode(seedBase32, "287082", { nowMs: 59_000 }), 1);
    assert.equal(verifyTotpCode(seedBase32, "287082", { nowMs: 89_000 }), 1); // +1 step skew
    assert.equal(verifyTotpCode(seedBase32, "287082", { nowMs: 120_000 }), null); // outside ±1 step
    assert.equal(verifyTotpCode(seedBase32, "12345", { nowMs: 59_000 }), null);

    const uri = buildOtpAuthUri("admin@klientyora.com", generateTotpSecret());
    assert.match(uri, /^otpauth:\/\/totp\//);
    assert.match(uri, /digits=6/);
  });

  it("encrypts and decrypts TOTP secrets with AES-256-GCM and rejects tampering", () => {
    const secret = generateTotpSecret();
    const enc = encryptTotpSecret(secret, TEST_ENV);
    assert.equal(enc.includes(secret), false);
    assert.equal(decryptTotpSecret(enc, TEST_ENV), secret);

    const tampered = `${enc.slice(0, -1)}${enc.endsWith("0") ? "1" : "0"}`;
    assert.throws(() => decryptTotpSecret(tampered, TEST_ENV));
    assert.throws(() => decryptTotpSecret(enc, { ADMIN_API_TOKEN: "different-secret-0123456789abcdefghij" }));
  });
});

describe("admin users: email login, 2FA setup/verify/replay protection, sessions, password change", () => {
  it("guides first-time admin through 2FA enrollment, blocks code replay, and tracks session versions", async () => {
    const passwordHash = await hashPassword("InitialPass!2026");
    const { db } = createFakeAdminUsersDb({
      id: USER_ID,
      email: "admin@klientyora.com",
      name: "Lead Admin",
      role: "admin",
      password_hash: passwordHash,
      totp_enabled: false,
      totp_secret_enc: null,
      totp_pending_secret_enc: null,
      totp_last_step: null,
      is_active: true,
      session_version: 1,
      last_login_at: null,
    });

    // Wrong password & unknown email return null.
    assert.equal(await verifyAdminPasswordLogin("admin@klientyora.com", "wrong", { db, env: TEST_ENV }), null);
    assert.equal(await verifyAdminPasswordLogin("nobody@klientyora.com", "InitialPass!2026", { db, env: TEST_ENV }), null);

    // First valid login requires 2FA setup.
    const setupLogin = await verifyAdminPasswordLogin(" Admin@Klientyora.com ", "InitialPass!2026", {
      db,
      env: TEST_ENV,
    });
    assert.ok(setupLogin);
    assert.equal(setupLogin.status, "totp_setup_required");

    const nowMs = 1_700_000_000_000;
    const step = Math.floor(nowMs / 1000 / 30);
    const code = computeTotpCodeForStep(setupLogin.secretBase32, step);

    // Invalid code rejected.
    const badVerify = await verifyAdminTotpChallenge(USER_ID, "000000", "totp_setup", {
      db,
      env: TEST_ENV,
      nowMs,
    });
    assert.equal(badVerify.ok, false);

    // Valid code promotes pending secret and enables 2FA.
    const enabled = await verifyAdminTotpChallenge(USER_ID, code, "totp_setup", {
      db,
      env: TEST_ENV,
      nowMs,
    });
    assert.equal(enabled.ok, true);
    assert.equal(enabled.ok && enabled.user.totpEnabled, true);

    // Next login requires 2FA verification (never exposes setup key again).
    const nextLogin = await verifyAdminPasswordLogin("admin@klientyora.com", "InitialPass!2026", {
      db,
      env: TEST_ENV,
    });
    assert.ok(nextLogin);
    assert.equal(nextLogin.status, "totp_required");

    // Replaying the same 30s code is rejected.
    const replay = await verifyAdminTotpChallenge(USER_ID, code, "totp_verify", {
      db,
      env: TEST_ENV,
      nowMs,
    });
    assert.equal(replay.ok, false);
    assert.equal(!replay.ok && replay.code, "CODE_ALREADY_USED");

    // Next 30s step succeeds.
    const nextCode = computeTotpCodeForStep(setupLogin.secretBase32, step + 1);
    const okVerify = await verifyAdminTotpChallenge(USER_ID, nextCode, "totp_verify", {
      db,
      env: TEST_ENV,
      nowMs: nowMs + 30_000,
    });
    assert.equal(okVerify.ok, true);

    // Session revocation & MFA single-use JTI.
    const jti = "0123456789abcdef0123456789abcdef";
    const mfaJti = "fedcba9876543210fedcba9876543210";
    assert.equal(await consumeMfaChallengeJti(mfaJti, Date.now() + 60_000, { db }), true);
    assert.equal(await consumeMfaChallengeJti(mfaJti, Date.now() + 60_000, { db }), false);

    assert.equal((await checkAdminUserSession(jti, USER_ID, 1, { db })).revoked, false);
    await revokeUserSessionToken(jti, Date.now() + 60_000, { db });
    assert.equal((await checkAdminUserSession(jti, USER_ID, 1, { db })).revoked, true);

    // Password change increments session_version and invalidates previous sessions.
    const badPwChange = await changeAdminUserPassword(USER_ID, "wrong", "NewStrongPass!2027", { db });
    assert.equal(badPwChange.ok, false);

    const pwChange = await changeAdminUserPassword(USER_ID, "InitialPass!2026", "NewStrongPass!2027", { db });
    assert.equal(pwChange.ok, true);
    assert.equal(pwChange.ok && pwChange.sessionVersion, 2);

    const jti2 = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    assert.equal((await checkAdminUserSession(jti2, USER_ID, 1, { db })).revoked, true);
    assert.equal((await checkAdminUserSession(jti2, USER_ID, 2, { db })).revoked, false);
  });
});
