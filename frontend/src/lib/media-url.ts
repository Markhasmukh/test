const MANAGED_MEDIA_KEY_PATTERN =
  /^(?:[A-Za-z0-9._\-/]+\/)?media\/\d{4}\/\d{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:-thumb)?\.(?:jpg|png|webp|avif|gif)$/i;

function normalizeCdnBase(raw: string | undefined): string | null {
  const trimmed = (raw ?? "").trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const isLoopback = ["127.0.0.1", "localhost", "::1"].includes(parsed.hostname);
    if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && isLoopback)) {
      return null;
    }
    if (parsed.search || parsed.hash) return null;
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
  } catch {
    return null;
  }
}

function normalizeS3Prefix(raw: string | undefined): string {
  const trimmed = (raw ?? "klientyora/").trim().replace(/^\/+/, "").replace(/\/+$/, "");
  return trimmed ? `${trimmed}/` : "";
}

/**
 * Resolves a public website image URL using the configured CDN base URL
 * (`MEDIA_CDN_URL` or `NEXT_PUBLIC_MEDIA_CDN_URL`).
 *
 * - Never returns Base64 (`data:`) or `blob:` URIs.
 * - Never returns raw AWS S3 bucket URLs.
 * - Never invents a CDN domain when `MEDIA_CDN_URL` is unset.
 */
export function resolveCdnImageUrl(value: string | null | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return "";
  if (/^https?:\/\/(?:[^/]+\.)?s3(?:[.-][a-z0-9-]+)?\.amazonaws\.com(?:\/|$)/i.test(trimmed)) {
    return "";
  }

  if (MANAGED_MEDIA_KEY_PATTERN.test(trimmed)) {
    const cdnBase = normalizeCdnBase(
      process.env.MEDIA_CDN_URL ?? process.env.NEXT_PUBLIC_MEDIA_CDN_URL
    );
    if (!cdnBase) return "";
    const prefix = normalizeS3Prefix(process.env.AWS_S3_PREFIX);
    const stripPrefix = process.env.MEDIA_CDN_STRIP_PREFIX === "true";
    const key =
      stripPrefix && prefix && trimmed.startsWith(prefix)
        ? trimmed.slice(prefix.length)
        : trimmed;
    return `${cdnBase}/${key.replace(/^\/+/, "")}`;
  }

  return trimmed;
}
