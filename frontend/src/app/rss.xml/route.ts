import { getAllArticles } from "@/data/articles";
import { CATEGORY_MAP } from "@/data/categories";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/utils";
import { connection } from "next/server";
import { contentSource } from "@/lib/content-source";
import { backendGet } from "@/lib/backend-api";
import type { ArticleSummary } from "@/lib/backend-api-types";

export const dynamic = "force-dynamic";

function escapeXml(str: string): string {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export async function GET() {
  if (contentSource === "database") await connection();
  const articles = contentSource === "database"
    ? (await backendGet<{ data: ArticleSummary[] }>("/api/v1/rss")).data.map((article) => ({
        ...article,
        publishedAt: article.publishedAt,
        categoryName: article.categoryName,
      }))
    : getAllArticles().map((article) => ({
        ...article,
        categoryName: CATEGORY_MAP[article.categorySlug].name,
      }));

  const itemsXml = articles
    .map((article) => {
      const url = `${SITE_URL}/articles/${article.slug}`;
      return `    <item>
      <title>${escapeXml(article.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${escapeXml(article.subtitle)}</description>
      <category>${escapeXml(article.categoryName)}</category>
      <pubDate>${new Date(article.publishedAt).toUTCString()}</pubDate>
    </item>`;
    })
    .join("\n");

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE_NAME)}</title>
    <link>${SITE_URL}</link>
    <description>${escapeXml(SITE_DESCRIPTION)}</description>
    <language>en-us</language>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;

  return new Response(rss, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
