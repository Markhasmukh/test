-- Per-user admin accounts with scrypt password hashes, encrypted TOTP 2FA secrets,
-- session versioning, and exact-expiry session revocation tracking.

CREATE TABLE IF NOT EXISTS admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254),
  name text NOT NULL DEFAULT 'Admin' CHECK (char_length(name) BETWEEN 1 AND 160),
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'editor')),
  password_hash text NOT NULL CHECK (char_length(password_hash) >= 20),
  totp_enabled boolean NOT NULL DEFAULT false,
  totp_secret_enc text,
  totp_pending_secret_enc text,
  totp_last_step bigint,
  is_active boolean NOT NULL DEFAULT true,
  session_version integer NOT NULL DEFAULT 1 CHECK (session_version >= 1),
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT admin_users_email_lowercase_check CHECK (email = lower(email)),
  CONSTRAINT admin_users_totp_enabled_requires_secret CHECK (
    NOT totp_enabled OR totp_secret_enc IS NOT NULL
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS admin_users_email_unique_idx
  ON admin_users (email);

DROP TRIGGER IF EXISTS admin_users_set_updated_at ON admin_users;
CREATE TRIGGER admin_users_set_updated_at
  BEFORE UPDATE ON admin_users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS admin_revoked_sessions (
  jti text PRIMARY KEY CHECK (jti ~ '^[0-9a-f]{32}$'),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_revoked_sessions_expires_idx
  ON admin_revoked_sessions (expires_at);
