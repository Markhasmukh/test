import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";

/*
 * Cryptographic helpers for email/password admin accounts and RFC 6238 TOTP 2FA.
 * Uses only Node.js built-in `node:crypto` (zero external runtime dependencies):
 * - Password hashing: scrypt (N=16384, r=8, p=1, 16-byte salt, 64-byte derived key)
 * - TOTP: Base32 (RFC 4648) secret, HMAC-SHA1, 6 digits, 30s period, ±1 step skew
 * - TOTP secret encryption at rest: AES-256-GCM with domain-separated key
 */

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_SALT_BYTES = 16;
const SCRYPT_FORMAT = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/;

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const TOTP_PERIOD_SECONDS = 30;
export const TOTP_DIGITS = 6;
export const TOTP_WINDOW_STEPS = 1;
export const TOTP_ISSUER = "Klientyora Studio";

const ENCRYPTION_VERSION = "v1";
const ENCRYPTION_KEY_PREFIX = "klientyora-admin-totp-key-v1:";
const AES_IV_BYTES = 12;

export const MIN_ADMIN_PASSWORD_LENGTH = 10;
export const MAX_ADMIN_PASSWORD_LENGTH = 128;

function scryptAsync(
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number }
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

export function normalizeAdminEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SCRYPT_SALT_BYTES);
  const derived = await scryptAsync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: 64 * 1024 * 1024,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("base64")}$${derived.toString("base64")}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!password || typeof password !== "string" || password.length > MAX_ADMIN_PASSWORD_LENGTH) {
    return false;
  }
  const match = SCRYPT_FORMAT.exec(storedHash);
  if (!match) return false;
  const n = Number(match[1]);
  const r = Number(match[2]);
  const p = Number(match[3]);
  if (
    !Number.isInteger(n) ||
    !Number.isInteger(r) ||
    !Number.isInteger(p) ||
    n < 1024 ||
    n > 131072 ||
    (n & (n - 1)) !== 0 ||
    r < 1 ||
    r > 16 ||
    p < 1 ||
    p > 8
  ) {
    return false;
  }
  const salt = Buffer.from(match[4]!, "base64");
  const expected = Buffer.from(match[5]!, "base64");
  if (salt.length < 8 || expected.length < 16 || expected.length > 128) return false;

  const maxmem = Math.max(64 * 1024 * 1024, 256 * n * r);
  const derived = await scryptAsync(password, salt, expected.length, { N: n, r, p, maxmem });
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

// Precomputed dummy scrypt hash used when an email is not found so login latency stays uniform.
const DUMMY_SALT = Buffer.from("00112233445566778899aabbccddeeff", "hex");
const DUMMY_HASH = Buffer.alloc(SCRYPT_KEYLEN, 0);
export const DUMMY_PASSWORD_HASH = `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${DUMMY_SALT.toString("base64")}$${DUMMY_HASH.toString("base64")}`;

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function base32Decode(encoded: string): Buffer {
  const cleaned = encoded.replace(/[\s=-]+/g, "").toUpperCase();
  if (!cleaned || !/^[A-Z2-7]+$/.test(cleaned)) {
    throw new Error("Invalid Base32 TOTP secret.");
  }
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error("Invalid Base32 character.");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20)); // 160-bit secret per RFC 4226 recommendation
}

export function buildOtpAuthUri(email: string, secretBase32: string, issuer: string = TOTP_ISSUER): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(email)}`;
  const params = new URLSearchParams({
    secret: secretBase32,
    issuer,
    algorithm: "SHA1",
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

export function formatTotpSecretForDisplay(secretBase32: string): string {
  return secretBase32.replace(/(.{4})/g, "$1 ").trim();
}

export function computeTotpCodeForStep(secretBase32: string, step: number): string {
  const key = base32Decode(secretBase32);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = createHmac("sha1", key).update(counter).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const binary =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  const otp = binary % 10 ** TOTP_DIGITS;
  return String(otp).padStart(TOTP_DIGITS, "0");
}

/**
 * Verifies a 6-digit TOTP code against the given Base32 secret within ±1 step.
 * Returns the matched integer time step (for replay protection) or null.
 */
export function verifyTotpCode(
  secretBase32: string,
  candidate: string,
  options: { nowMs?: number; windowSteps?: number } = {}
): number | null {
  const code = candidate.trim();
  if (!/^\d{6}$/.test(code)) return null;
  const nowMs = options.nowMs ?? Date.now();
  const windowSteps = options.windowSteps ?? TOTP_WINDOW_STEPS;
  const currentStep = Math.floor(nowMs / 1000 / TOTP_PERIOD_SECONDS);
  const candidateBuf = Buffer.from(code, "utf8");

  let matchedStep: number | null = null;
  for (let delta = -windowSteps; delta <= windowSteps; delta++) {
    const step = currentStep + delta;
    if (step < 0) continue;
    const expected = computeTotpCodeForStep(secretBase32, step);
    const expectedBuf = Buffer.from(expected, "utf8");
    if (timingSafeEqual(candidateBuf, expectedBuf) && matchedStep === null) {
      matchedStep = step;
    }
  }
  return matchedStep;
}

function getTotpEncryptionKey(env: Record<string, string | undefined> = process.env): Buffer {
  const raw = (
    env.ADMIN_TOTP_ENCRYPTION_KEY ||
    env.ADMIN_SESSION_SECRET ||
    env.ADMIN_API_TOKEN ||
    env.MEDIA_ADMIN_TOKEN ||
    ""
  ).trim();
  if (raw.length < 32) {
    throw new Error(
      "ADMIN_TOTP_ENCRYPTION_KEY (or ADMIN_API_TOKEN / MEDIA_ADMIN_TOKEN, min 32 chars) is required to encrypt 2FA secrets."
    );
  }
  return createHash("sha256").update(`${ENCRYPTION_KEY_PREFIX}${raw}`).digest();
}

export function encryptTotpSecret(
  secretBase32: string,
  env: Record<string, string | undefined> = process.env
): string {
  const key = getTotpEncryptionKey(env);
  const iv = randomBytes(AES_IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(secretBase32, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${ENCRYPTION_VERSION}:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptTotpSecret(
  envelope: string,
  env: Record<string, string | undefined> = process.env
): string {
  const parts = envelope.split(":");
  if (parts.length !== 4 || parts[0] !== ENCRYPTION_VERSION) {
    throw new Error("Invalid encrypted TOTP secret format.");
  }
  const key = getTotpEncryptionKey(env);
  const iv = Buffer.from(parts[1]!, "hex");
  const authTag = Buffer.from(parts[2]!, "hex");
  const ciphertext = Buffer.from(parts[3]!, "hex");
  if (iv.length !== AES_IV_BYTES || authTag.length !== 16 || ciphertext.length === 0) {
    throw new Error("Corrupted encrypted TOTP secret payload.");
  }
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString("utf8");
}
