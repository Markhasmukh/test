import { randomBytes, scrypt as scryptCb } from "node:crypto";
import readline from "node:readline";
import pg from "pg";

const { Client } = pg;

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_SALT_BYTES = 16;
const MIN_PASSWORD_LENGTH = 10;
const MAX_PASSWORD_LENGTH = 128;

function scryptAsync(password, salt) {
  return new Promise((resolve, reject) => {
    scryptCb(
      password,
      salt,
      SCRYPT_KEYLEN,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: 64 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key))
    );
  });
}

async function hashPassword(password) {
  const salt = randomBytes(SCRYPT_SALT_BYTES);
  const derived = await scryptAsync(password, salt);
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("base64")}$${derived.toString("base64")}`;
}

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const flags = {};
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (!arg.startsWith("--")) continue;
    const eqIdx = arg.indexOf("=");
    if (eqIdx !== -1) {
      flags[arg.slice(2, eqIdx)] = arg.slice(eqIdx + 1);
    } else if (i + 1 < rest.length && !rest[i + 1].startsWith("--")) {
      flags[arg.slice(2)] = rest[++i];
    } else {
      flags[arg.slice(2)] = "true";
    }
  }
  return { command, flags };
}

function promptPassword(label) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error("Pass --password or set ADMIN_PASSWORD in non-interactive shells."));
      return;
    }
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
    const stdout = rl.output;
    const origWrite = rl._writeToOutput;
    rl._writeToOutput = function (str) {
      if (str.includes("\n") || str.includes("\r")) {
        stdout.write("\n");
      } else {
        stdout.write("*");
      }
    };
    process.stdout.write(`${label}: `);
    rl.question("", (answer) => {
      rl._writeToOutput = origWrite;
      rl.close();
      resolve(answer);
    });
  });
}

function normalizeEmail(raw) {
  const email = String(raw ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error("Provide a valid --email address.");
  }
  return email;
}

async function resolvePassword(flags, label = "Password") {
  const pw = flags.password ?? process.env.ADMIN_PASSWORD ?? (await promptPassword(label));
  if (typeof pw !== "string" || pw.length < MIN_PASSWORD_LENGTH || pw.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`);
  }
  return pw;
}

function printUsage() {
  console.log(`Usage:
  npm run admin:user -- create --email admin@example.com [--name "Admin"] [--role admin|editor] [--password ...]
  npm run admin:user -- set-password --email admin@example.com [--password ...]
  npm run admin:user -- reset-2fa --email admin@example.com
  npm run admin:user -- enable --email admin@example.com
  npm run admin:user -- disable --email admin@example.com
  npm run admin:user -- list
  npm run admin:user -- hash-password [--password ...]

Notes:
  - Passwords are stored exclusively as scrypt hashes in admin_users.password_hash.
  - Omit --password in an interactive terminal to be prompted without echoing.
  - You can also provide ADMIN_PASSWORD via environment variable.
  - After reset-2fa, the admin will set up a fresh 6-digit authenticator code on next login.`);
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
  if (!command || command === "help" || command === "--help") {
    printUsage();
    return;
  }

  if (command === "hash-password") {
    const pw = await resolvePassword(flags, "Password to hash");
    console.log(await hashPassword(pw));
    return;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Set DATABASE_URL (e.g. in backend/.env.local) before running admin:user.");
  }

  const client = new Client({
    connectionString,
    application_name: "klientyora-admin-user-cli",
    ssl: process.env.DB_SSL_MODE === "require" ? { rejectUnauthorized: true } : undefined,
  });

  await client.connect();
  try {
    if (command === "list") {
      const { rows } = await client.query(
        `SELECT email, name, role, totp_enabled, is_active, session_version, last_login_at, created_at
         FROM admin_users
         ORDER BY created_at ASC`
      );
      if (rows.length === 0) {
        console.log("No admin users found.");
        return;
      }
      console.table(rows);
      return;
    }

    const email = normalizeEmail(flags.email);

    if (command === "create") {
      const name = String(flags.name ?? "Admin").trim().slice(0, 160) || "Admin";
      const role = flags.role === "editor" ? "editor" : "admin";
      const password = await resolvePassword(flags, `Password for ${email}`);
      const passwordHash = await hashPassword(password);

      const { rows } = await client.query(
        `INSERT INTO admin_users (email, name, role, password_hash)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (email) DO NOTHING
         RETURNING id, email, name, role, totp_enabled, is_active`,
        [email, name, role, passwordHash]
      );
      if (rows.length === 0) {
        throw new Error(`Admin user ${email} already exists. Use set-password or reset-2fa instead.`);
      }
      console.log(`Created ${role} account for ${rows[0].email} (2FA enrollment will happen on first sign-in).`);
      return;
    }

    if (command === "set-password") {
      const password = await resolvePassword(flags, `New password for ${email}`);
      const passwordHash = await hashPassword(password);
      const { rows } = await client.query(
        `UPDATE admin_users
         SET password_hash = $2,
             session_version = session_version + 1
         WHERE email = $1
         RETURNING email, session_version`,
        [email, passwordHash]
      );
      if (rows.length === 0) throw new Error(`Admin user ${email} not found.`);
      console.log(`Updated password hash for ${rows[0].email} (all existing sessions invalidated).`);
      return;
    }

    if (command === "reset-2fa") {
      const { rows } = await client.query(
        `UPDATE admin_users
         SET totp_enabled = false,
             totp_secret_enc = NULL,
             totp_pending_secret_enc = NULL,
             totp_last_step = NULL,
             session_version = session_version + 1
         WHERE email = $1
         RETURNING email`,
        [email]
      );
      if (rows.length === 0) throw new Error(`Admin user ${email} not found.`);
      console.log(`Reset 2FA for ${rows[0].email}. They will enroll a new 6-digit authenticator code on next sign-in.`);
      return;
    }

    if (command === "disable" || command === "enable") {
      const isActive = command === "enable";
      const { rows } = await client.query(
        `UPDATE admin_users
         SET is_active = $2,
             session_version = CASE WHEN $2 THEN session_version ELSE session_version + 1 END
         WHERE email = $1
         RETURNING email, is_active`,
        [email, isActive]
      );
      if (rows.length === 0) throw new Error(`Admin user ${email} not found.`);
      console.log(`${isActive ? "Enabled" : "Disabled"} ${rows[0].email}.`);
      return;
    }

    throw new Error(`Unknown command: ${command}`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(`[admin-user] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
