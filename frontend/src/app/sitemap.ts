import type { MetadataRoute } from "next";
import { getAllArticles } from "@/data/articles";
import { CATEGORIES, type CategorySlug } from "@/data/categories";
import { SITE_URL } from "@/lib/utils";
import { connection } from "next/server";
import { contentSource } from "@/lib/content-source";
import { backendGet } from "@/lib/backend-api";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  let categorySlugs = CATEGORIES.map((category) => category.slug);
  let articleEntries = getAllArticles().map((article) => ({
    slug: article.slug,
    updatedAt: article.updatedAt ?? article.publishedAt,
  }));
  if (contentSource === "database") {
    await connection();
    const result = await backendGet<{ categories: Array<{ slug: string }>; articles: Array<{ slug: string; updatedAt: string }> }>("/api/v1/sitemap");
    categorySlugs = result.categories.map((category) => category.slug as CategorySlug);
    articleEntries = result.articles;
  }

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/categories`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/newsletter`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/write-for-us`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/advertising`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/privacy-policy`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/terms`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/cookie-policy`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  const categoryRoutes: MetadataRoute.Sitemap = categorySlugs.map((slug) => ({
    url: `${SITE_URL}/category/${slug}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.9,
  }));

  const articleRoutes: MetadataRoute.Sitemap = articleEntries.map((article) => ({
    url: `${SITE_URL}/articles/${article.slug}`,
    lastModified: new Date(article.updatedAt),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticRoutes, ...categoryRoutes, ...articleRoutes];
}
