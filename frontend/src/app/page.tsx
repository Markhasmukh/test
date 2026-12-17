import type { Metadata } from "next";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { CategoryStrip } from "@/components/home/CategoryStrip";
import { LatestArticlesSection } from "@/components/home/LatestArticlesSection";
import { CategorySections } from "@/components/home/CategorySections";
import { MostRecentSection, StoriesYouMayLikeSection } from "@/components/home/MoreStoriesSections";
import { ExploreInDepthSection } from "@/components/home/ExploreInDepthSection";
import { NewsletterBanner } from "@/components/newsletter/NewsletterBanner";
import {
  getAllArticles,
  getHeroArticles,
  getHomepageLatestArticles,
  getTrendingArticles,
} from "@/data/articles";
import { buildMetadata } from "@/lib/seo";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/utils";
import { connection } from "next/server";
import { contentSource } from "@/lib/content-source";
import { backendGet } from "@/lib/backend-api";
import { toArticlePreview } from "@/lib/backend-content";
import type { ArticleSummary } from "@/lib/backend-api-types";

export const metadata: Metadata = buildMetadata({
  title: `${SITE_NAME} — Technology, Innovation, Business.`,
  description: SITE_DESCRIPTION,
  path: "/",
});

export default async function HomePage() {
  if (contentSource === "database") {
    await connection();
    const home = await backendGet<{
      featured: ArticleSummary[];
      trending: ArticleSummary[];
      latest: ArticleSummary[];
      categories: Record<string, ArticleSummary[]>;
    }>("/api/v1/home");
    const featured = home.featured.map(toArticlePreview);
    const trending = home.trending.map(toArticlePreview);
    const latestDefault = home.latest.slice(0, 16).map(toArticlePreview);
    const allArticles = [...home.featured, ...home.latest]
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .map(toArticlePreview);
    const articleGroups = Object.fromEntries(
      Object.entries(home.categories).map(([slug, items]) => [slug, items.map(toArticlePreview)])
    );
    return (
      <>
        <HeroCarousel heroArticles={featured} trendingArticles={trending} moreArticles={allArticles} />
        <CategoryStrip />
        <LatestArticlesSection defaultArticles={latestDefault} allArticles={allArticles} />
        <CategorySections from={0} to={3} articleGroups={articleGroups} />
        <ExploreInDepthSection />
        <CategorySections from={3} to={6} articleGroups={articleGroups} />
        <StoriesYouMayLikeSection articles={allArticles} />
        <MostRecentSection articles={allArticles} />
        <NewsletterBanner id="newsletter" />
      </>
    );
  }
  const heroArticles = getHeroArticles();
  const trendingArticles = getTrendingArticles();
  const latestDefault = getHomepageLatestArticles(16);
  const allArticles = getAllArticles();

  return (
    <>
      <HeroCarousel
        heroArticles={heroArticles}
        trendingArticles={trendingArticles}
        moreArticles={allArticles}
      />
      <CategoryStrip />
      <LatestArticlesSection
        defaultArticles={latestDefault}
        allArticles={allArticles}
      />
      <CategorySections from={0} to={3} />
      <ExploreInDepthSection />
      <CategorySections from={3} to={6} />
      <StoriesYouMayLikeSection />
      <MostRecentSection />
      <NewsletterBanner id="newsletter" />
    </>
  );
}
