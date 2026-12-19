import { normalizeCdnBaseUrl, resolvePublicImageUrl } from "../storage/cdn.ts";
import { normalizePrefix } from "../storage/config.ts";

function mediaCdnConfig() {
  let prefix = "klientyora/";
  try {
    prefix = normalizePrefix(process.env.AWS_S3_PREFIX ?? "klientyora/");
  } catch {
    prefix = "klientyora/";
  }
  return {
    cdnBaseUrl: normalizeCdnBaseUrl(process.env.MEDIA_CDN_URL),
    cdnStripPrefix: process.env.MEDIA_CDN_STRIP_PREFIX === "true",
    prefix,
  };
}

export function resolveDbImageUrl(value: string | null | undefined): string | null {
  return resolvePublicImageUrl(value, mediaCdnConfig());
}
