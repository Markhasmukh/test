/**
 * Google AdSense settings. Leave these empty until the site is approved.
 * After approval, add them to `.env.local` (and your hosting provider):
 *
 *   NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-XXXXXXXXXXXXXXXX
 *   NEXT_PUBLIC_AD_SLOT_ARTICLE_SIDEBAR_TOP=1234567890
 *   NEXT_PUBLIC_AD_SLOT_ARTICLE_SIDEBAR_STICKY=1234567890
 *   NEXT_PUBLIC_AD_SLOT_ARTICLE_IN_CONTENT=1234567890
 *   NEXT_PUBLIC_AD_SLOT_ARTICLE_SIDEBAR_BOTTOM=1234567890
 *
 * The slot numbers come from AdSense > Ads > By ad unit (one display ad unit each).
 */
export const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "";

export const AD_SLOTS = {
  articleSidebarTop: process.env.NEXT_PUBLIC_AD_SLOT_ARTICLE_SIDEBAR_TOP ?? "",
  articleSidebarSticky: process.env.NEXT_PUBLIC_AD_SLOT_ARTICLE_SIDEBAR_STICKY ?? "",
  articleInContent: process.env.NEXT_PUBLIC_AD_SLOT_ARTICLE_IN_CONTENT ?? "",
  articleSidebarBottom: process.env.NEXT_PUBLIC_AD_SLOT_ARTICLE_SIDEBAR_BOTTOM ?? "",
} as const;
