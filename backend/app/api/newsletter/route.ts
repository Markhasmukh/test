import { NextResponse } from "next/server";
import { isRateLimited } from "@/rate-limit";

/*
 * POST /api/newsletter  { email, source }
 * Response shape (the frontend form relies on it):
 *   { ok: boolean, configured?: boolean, message: string }
 *
 * Delivery goes to NEWSLETTER_WEBHOOK_URL if set, otherwise to Resend
 * (RESEND_API_KEY + RESEND_AUDIENCE_ID). With neither set it answers 503
 * and never pretends the email was saved.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;
const SOURCE_PATTERN = /^[a-z0-9_-]{1,40}$/;
const UPSTREAM_TIMEOUT_MS = 8000;

/*
 * Rate limit: 5 sign-up attempts per IP per 10 minutes, shared across all
 * backend instances through the database (see src/rate-limit.ts).
 */
const RATE_LIMIT = { bucket: "newsletter", limit: 5, windowMs: 10 * 60 * 1000 };

/*
 * Which X-Forwarded-For entry to trust. Every proxy APPENDS the address it
 * received the request from, so the entries on the right were added by our own
 * infrastructure, while the leftmost ones can be typed in by anyone to dodge
 * the limit.
 * TRUSTED_PROXY_HOPS = how many of our own proxies sit in front of this
 * backend. Default 1: only the frontend's /api rewrite. Use 2 if a load
 * balancer or nginx also sits in front of the frontend, and so on.
 */
const TRUSTED_PROXY_HOPS = Math.max(1, Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? "1", 10) || 1);

function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const chain = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
    // With N trusted hops, the real client is the Nth entry from the right.
    const ip = chain[chain.length - TRUSTED_PROXY_HOPS] ?? chain[0];
    return ip || null;
  }
  return request.headers.get("x-real-ip");
}

function reply(status: number, body: { ok: boolean; configured?: boolean; message: string }) {
  // Subscriber requests must never be cached.
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

const SUBSCRIBED = "Subscribed! Look out for the next Klientyora weekly edition.";

export async function POST(request: Request) {
  if (await isRateLimited(clientIp(request), RATE_LIMIT)) {
    return reply(429, { ok: false, message: "Too many attempts. Please try again in a few minutes." });
  }

  let body: { email?: unknown; source?: unknown } = {};
  try {
    body = (await request.json()) as { email?: unknown; source?: unknown };
  } catch {
    return reply(400, { ok: false, message: "Invalid JSON payload." });
  }

  // Normalise so "Name@Example.com " and "name@example.com" are one subscriber.
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const rawSource = typeof body.source === "string" ? body.source.trim().toLowerCase() : "";
  const source = SOURCE_PATTERN.test(rawSource) ? rawSource : "website";

  if (!email || email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    return reply(400, { ok: false, message: "Please provide a valid email address." });
  }

  const webhookUrl = process.env.NEWSLETTER_WEBHOOK_URL;
  const resendKey = process.env.RESEND_API_KEY;
  const resendAudienceId = process.env.RESEND_AUDIENCE_ID;

  if (webhookUrl) {
    try {
      const upstream = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source, subscribedAt: new Date().toISOString() }),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
      if (!upstream.ok) {
        console.error(`[newsletter] webhook answered ${upstream.status}`);
        return reply(502, { ok: false, configured: true, message: "We couldn't complete your sign-up. Please try again later." });
      }
      return reply(200, { ok: true, configured: true, message: SUBSCRIBED });
    } catch (error) {
      console.error("[newsletter] webhook unreachable:", error);
      return reply(502, { ok: false, configured: true, message: "We couldn't complete your sign-up. Please try again later." });
    }
  }

  if (resendKey && resendAudienceId) {
    try {
      const upstream = await fetch(
        `https://api.resend.com/audiences/${encodeURIComponent(resendAudienceId)}/contacts`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email, unsubscribed: false }),
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        }
      );
      // 409 = this email is already on the list: treat signing up twice as success.
      if (upstream.ok || upstream.status === 409) {
        return reply(200, { ok: true, configured: true, message: SUBSCRIBED });
      }
      console.error(`[newsletter] Resend answered ${upstream.status}`);
      return reply(502, { ok: false, configured: true, message: "We couldn't complete your sign-up. Please try again later." });
    } catch (error) {
      console.error("[newsletter] Resend unreachable:", error);
      return reply(502, { ok: false, configured: true, message: "We couldn't complete your sign-up. Please try again later." });
    }
  }

  // Honest unconfigured state: never pretend an email was subscribed.
  // The setup hint goes to the server log, not to readers.
  console.warn("[newsletter] No provider configured: set RESEND_API_KEY + RESEND_AUDIENCE_ID or NEWSLETTER_WEBHOOK_URL.");
  return reply(503, { ok: false, configured: false, message: "Newsletter sign-ups are opening soon. Please check back shortly." });
}
