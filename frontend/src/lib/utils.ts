export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export const SITE_URL = "https://klientyora.com";
export const SITE_NAME = "Klientyora";
export const SITE_TAGLINE = "Technology, Innovation, Business.";
export const SITE_DESCRIPTION =
  "An independent international technology media publication covering artificial intelligence, software engineering, open-source technology, startups, cybersecurity, and digital business.";

/**
 * Shortens text to at most `max` characters, cutting at the last whole word
 * and adding "…". Text already within the limit is returned unchanged.
 */
export function truncateText(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut;
  return base.replace(/[\s.,;:!?\-–—]+$/, "") + "…";
}
