import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { GoogleTagManager } from "@next/third-parties/google";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { JsonLd } from "@/components/shared/JsonLd";
import { AnalyticsClickListener } from "@/components/analytics/AnalyticsClickListener";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/utils";
import { getAllArticles } from "@/data/articles";
import { ADSENSE_CLIENT } from "@/lib/ads";
import { contentSource } from "@/lib/content-source";
import type { SearchArticleSummary } from "@/components/layout/SearchBar";

const GTM_ID = "GTM-TZH979J9";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#070C1F",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Technology, Innovation, Business.`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: SITE_URL,
    types: {
      "application/rss+xml": `${SITE_URL}/rss.xml`,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME} — Technology, Innovation, Business.`,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: `${SITE_URL}/images/articles/hero-ai-agents.jpg`,
        width: 1280,
        height: 720,
        alt: "Klientyora — Independent Technology Media",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@klientyora",
    title: `${SITE_NAME} — Technology, Innovation, Business.`,
    description: SITE_DESCRIPTION,
    images: [`${SITE_URL}/images/articles/hero-ai-agents.jpg`],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const searchIndex: SearchArticleSummary[] = contentSource === "database" ? [] : getAllArticles().map((article) => ({
    slug: article.slug, title: article.title, excerpt: article.excerpt,
    categorySlug: article.categorySlug, displayDate: article.displayDate,
    readingTime: article.readingTime,
  }));

  return (
    <html lang="en">
      <GoogleTagManager gtmId={GTM_ID} />
      <body className="min-h-screen flex flex-col bg-paper text-ink antialiased selection:bg-crimson selection:text-white">
        <noscript>
          <iframe
            src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        <JsonLd data={organizationJsonLd()} />
        <JsonLd data={websiteJsonLd()} />
        <AnalyticsClickListener />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>
        <Header searchArticles={searchIndex} remoteSearchEnabled={contentSource === "database"} />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <Footer />
        {/* Google AdSense: loads only after NEXT_PUBLIC_ADSENSE_CLIENT is set (see src/lib/ads.ts). */}
        {ADSENSE_CLIENT && (
          <Script
            id="adsense"
            async
            strategy="afterInteractive"
            crossOrigin="anonymous"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
          />
        )}
      </body>
    </html>
  );
}
