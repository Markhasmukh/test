# Klientyora Studio — Admin Authentication Architecture

## Model: Single-Tenant Shared Admin Access

Klientyora Studio currently operates as a **single-tenant shared-admin CMS**. There are no per-user accounts, passwords, or tenant/owner IDs in PostgreSQL yet. All authenticated administrators share access to editorial resources and media assets managed by the backend.

If per-user login, RBAC, or multi-tenant media ownership isolation is needed in the future, a dedicated user/session schema migration and authorization layer must be added.

---

## Configuration & Fail-Closed Behavior

- Both `admin/` and `backend/` read the server-only secret `ADMIN_API_TOKEN` (falling back to `MEDIA_ADMIN_TOKEN` when `ADMIN_API_TOKEN` is unset).
- Minimum length is **32 characters**. If unset, whitespace-only, or shorter than 32 characters, authentication **fails closed** with HTTP `503 NOT_CONFIGURED`.
- A short `ADMIN_API_TOKEN` does **not** fall through to `MEDIA_ADMIN_TOKEN`; it fails closed with `503`.
- The raw token is **never** sent to browser JavaScript, stored in `localStorage`/`sessionStorage`, returned in JSON responses, or written into session cookies.

---

## Session Format, Storage & Expiration

- Interactive sign-in (`POST /api/auth/login`) exchanges a valid admin token for a signed session cookie named `klientyora_admin_session`.
- **Cookie attributes:** `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=43200` (**12-hour TTL**), and **`Secure`** unconditionally whenever `NODE_ENV=production` (no loopback bypass) or on HTTPS requests in non-production.
- **Token format:** `<13-digit-expiresAtMs>.<32-hex-jti>.<64-hex-hmac>`
  - Signed with HMAC-SHA256 using a domain-separated key: `SHA-256("klientyora-admin-session-v2:" + configuredAdminToken)`.
  - Verified with `crypto.timingSafeEqual`.
  - Malformed, whitespace-padded, newline-containing, or duplicate `klientyora_admin_session` cookies are rejected with `401`.
- **Login request body limit:** `POST /api/auth/login` rejects payloads larger than `4096` bytes with `413 TOO_LARGE`.

---

## Logout & Server-Side Session Revocation

- `POST /api/auth/logout` clears the browser cookie (`Max-Age=0`) and revokes the session `jti` on the backend (`POST /api/v1/admin/auth/sessions/revoke`).
- Revocation currently reuses the existing PostgreSQL `rate_limits` table (migration `007_rate_limits.sql`) with **zero schema changes**:
  - Key: `SHA-256("admin-session-revoked:" + jti)` (domain-separated; raw `jti` is never stored).
  - Row retention in `rate_limits` is **24 hours**, exceeding the **12-hour** maximum session TTL so a revoked session cannot be replayed before its signature expires.
- Every cookie-authenticated page load (`/admin/**`, `/`) and API call (`/api/media/**`, `/api/admin/**`, `/api/auth/session`) checks revocation against the backend (`POST /api/v1/admin/auth/sessions/check`).
  - Revoked cookies return **`401 UNAUTHORIZED`** across all admin instances immediately.
  - If the revocation store is unreachable, checks **fail closed** with **`503 REVOCATION_UNAVAILABLE`**.
  - On logout, if backend revocation fails, the cookie is still cleared in the browser, but the route returns `503` (`revoked: false`) rather than claiming server-side revocation succeeded.
- Direct browser access to `/api/admin/auth/*` through the generic admin proxy is blocked (`400`).

*Note:* If you later prefer isolating revocation metadata (`revoked_at`, `expires_at`, `reason`, global session epoch) from rate-limit counters, adopt a dedicated `admin_revoked_sessions` migration.

---

## Token Rotation Invalidation

- Because the HMAC signing key is derived from the configured admin token, rotating `ADMIN_API_TOKEN` (or `MEDIA_ADMIN_TOKEN`) immediately invalidates **every** previously issued session cookie without waiting for expiry or clearing the revocation table.
- Programmatic `Authorization: Bearer <token>` callers must update to the new token immediately; no session cookie is used for Bearer calls.

---

## CSRF Protection & Trusted Proxies

- **Bearer-token requests** (`Authorization: Bearer <token>`) are exempt from CSRF checks because browsers do not attach them automatically.
- **Cookie-authenticated mutations** (`POST`, `PUT`, `PATCH`, `DELETE` on `/api/media/**` and `/api/admin/**`) plus `POST /api/auth/login` and `POST /api/auth/logout` **fail closed** unless:
  1. `Sec-Fetch-Site`, when present, is strictly `same-origin` (rejects `cross-site`, `same-site`, and `none`).
  2. Either a valid `Origin` header matches the expected host, **or** (when `Origin` is absent) `Sec-Fetch-Site: same-origin` is present.
  3. Requests missing **both** `Origin` and `Sec-Fetch-Site` are rejected with `403 FORBIDDEN`.
  4. `Origin: null`, non-HTTP(S) schemes, and malformed origins are rejected with `403 FORBIDDEN`.
- **Trusted proxy headers (`TRUSTED_PROXY_HOPS`):**
  - Default is **`0`** (direct mode): `X-Forwarded-For`, `X-Real-IP`, `X-Forwarded-Host`, and `X-Forwarded-Proto` are **completely ignored**.
  - Set `TRUSTED_PROXY_HOPS=N` (`>= 1`) **only** when `N` trusted reverse proxies sit in front of the admin server and strip/overwrite client-supplied forwarding headers.
  - When `N >= 1`, client IP extraction reads the `N`th entry from the **right** of `X-Forwarded-For` and never falls back to the attacker-controlled leftmost entry.

---

## Shared Login Rate Limiting

- Limit: **10 failed sign-in attempts per 15-minute window** per resolved client key (HTTP `429 TOO_MANY_ATTEMPTS`).
- Shared across all admin instances and process restarts via the backend endpoint `POST /api/v1/admin/auth/rate-limit`, storing `SHA-256("admin-login:" + clientKey)` in PostgreSQL `rate_limits` (raw IPs are never stored).
- If the backend rate-limit endpoint is temporarily unreachable, `admin/` falls back to a hard-bounded in-memory map (maximum **1,000 entries**, evicting expired entries first, then oldest inserted entry).
- Successful login clears the failure counter for that client key.
- Open redirects on `/login?next=...` are prevented by enforcing an exact `/admin` path boundary (`/^\/admin(?:[/?#]|$)/`), rejecting external URLs, `//...`, backslashes, control characters, and `/admin/%2f...`.
