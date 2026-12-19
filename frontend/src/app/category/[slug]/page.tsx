import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Flame, ShieldCheck } from "lucide-react";
import { getAllArticles, getArticlesByCategory } from "@/data/articles";
import { getAuthorById } from "@/data/authors";
import { CATEGORIES, getCategoryBySlug } from "@/data/categories";
import { CategoryHero } from "@/components/category/CategoryHero";
import { CategoryArticleGrid } from "@/components/category/CategoryArticleGrid";
import { DevelopmentFeatureSlider } from "@/components/category/DevelopmentFeatureSlider";
import { StartupsArticleSlider } from "@/components/category/StartupsArticleSlider";
import { NewsletterBanner } from "@/components/newsletter/NewsletterBanner";
import { CategoryBadge } from "@/components/shared/CategoryBadge";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { AdSlot } from "@/components/shared/AdSlot";
import { JsonLd } from "@/components/shared/JsonLd";
import {
  breadcrumbJsonLd,
  buildMetadata,
  collectionPageJsonLd,
} from "@/lib/seo";
import { cn } from "@/lib/utils";
import { contentSource } from "@/lib/content-source";
import { backendGetOptional } from "@/lib/backend-api";
import { toArticlePreview } from "@/lib/backend-content";
import { toArticleCardPreview } from "@/lib/article-preview";
import { AD_SLOTS } from "@/lib/ads";
import type { ArticleSummary, BackendCategory } from "@/lib/backend-api-types";
import { connection } from "next/server";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return CATEGORIES.map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  let category;
  if (contentSource === "database") {
    await connection();
    category = (await backendGetOptional<{ category: BackendCategory; articles: ArticleSummary[]; hasMore: boolean }>(`/api/v1/categories/${encodeURIComponent(slug)}`))?.category;
  } else {
    category = getCategoryBySlug(slug);
  }
  if (!category) return {};

  return buildMetadata({
    title: category.metaTitle,
    description: category.metaDescription,
    path: `/category/${category.slug}`,
    image: category.heroImage,
  });
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const databaseMode = contentSource === "database";
  if (databaseMode) await connection();
  const result = databaseMode
    ? await backendGetOptional<{ category: BackendCategory; articles: ArticleSummary[]; hasMore: boolean }>(`/api/v1/categories/${encodeURIComponent(slug)}`)
    : null;
  const category = result?.category ?? getCategoryBySlug(slug);
  if (!category) notFound();

  const categoryArticles = result
    ? result.articles.map(toArticlePreview)
    : getArticlesByCategory(category.slug);
  const featuredArticle = categoryArticles[0];
  const trendingInCategory = categoryArticles.slice(0, 3);
  const cybersecuritySupportingArticles = databaseMode
    ? categoryArticles.slice(1)
    : getAllArticles().filter((article) => article.categorySlug !== category.slug);
  const digitalBusinessRecommendedArticles = databaseMode
    ? categoryArticles.slice(1)
    : getAllArticles().filter((article) => article.categorySlug !== category.slug);
  const relatedCategories = CATEGORIES.filter((c) => c.slug !== category.slug);

  const featuredAuthor = featuredArticle
    ? databaseMode
      ? { name: featuredArticle.authorName ?? "", avatar: featuredArticle.authorAvatar ?? "" }
      : getAuthorById(featuredArticle.authorId)
    : null;

  return (
    <>
      <JsonLd data={collectionPageJsonLd(category, categoryArticles)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Categories", path: "/categories" },
          { name: category.name, path: `/category/${category.slug}` },
        ])}
      />

      {category.slug !== "software-development" &&
        category.slug !== "open-source" &&
        category.slug !== "cybersecurity" &&
        category.slug !== "digital-business" &&
        category.slug !== "artificial-intelligence" &&
        category.slug !== "startups-saas" && (
        <CategoryHero
          category={category}
          articleCount={categoryArticles.length}
        />
      )}

      {featuredArticle && category.slug === "artificial-intelligence" && (
        <section
          aria-label="Featured Artificial Intelligence stories"
          className="mx-auto max-w-[1280px] px-4 py-4 sm:px-6 lg:px-8"
        >
          <div className="mb-5 border-b border-slate-300 pb-3">
            <Breadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Categories", href: "/categories" },
                { label: category.name },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.8fr)_minmax(0,0.95fr)] lg:gap-5">
            <div className="divide-y divide-slate-300">
              {categoryArticles.slice(1, 3).map((article) => (
                <article key={article.slug} className="group py-4 first:pt-0">
                  <Link
                    href={`/articles/${article.slug}`}
                    aria-label={article.title}
                    className="relative mb-3 block aspect-[16/9] overflow-hidden bg-slate-100"
                  >
                    <Image
                      src={article.image}
                      alt={article.imageAlt}
                      fill
                      sizes="(max-width: 1024px) 100vw, 340px"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </Link>
                  <h2 className="font-serif text-lg font-bold leading-snug text-slate-900 group-hover:text-crimson">
                    <Link href={`/articles/${article.slug}`}>{article.title}</Link>
                  </h2>
                  <p className="mt-2 text-sm leading-snug text-slate-700">
                    {article.excerpt}
                  </p>
                  <p className="mt-3 text-xs text-slate-500">
                    <time dateTime={article.publishedAt}>{article.displayDate}</time>
                    <span aria-hidden="true" className="mx-2 text-slate-300">|</span>
                    {article.subtopic}
                  </p>
                </article>
              ))}
            </div>

            <article className="group min-w-0">
              <Link
                href={`/articles/${featuredArticle.slug}`}
                aria-label={featuredArticle.title}
                className="relative mb-3 block aspect-[16/10] overflow-hidden bg-slate-100 lg:aspect-[1.55/1]"
              >
                <Image
                  src={featuredArticle.image}
                  alt={featuredArticle.imageAlt}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 650px"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </Link>
              <p className={cn("text-xs font-bold uppercase tracking-wide", category.textAccentClass)}>
                Featured · {featuredArticle.subtopic}
              </p>
              <h2 className="mt-2 font-serif text-2xl font-bold leading-tight text-slate-900 group-hover:text-crimson sm:text-3xl">
                <Link href={`/articles/${featuredArticle.slug}`}>{featuredArticle.title}</Link>
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-700 sm:text-base">
                {featuredArticle.excerpt}
              </p>
              <p className="mt-4 text-xs text-slate-500">
                <time dateTime={featuredArticle.publishedAt}>{featuredArticle.displayDate}</time>
                <span aria-hidden="true" className="mx-2 text-slate-300">|</span>
                {featuredArticle.readingTime}
              </p>
            </article>

            <aside aria-label="More Artificial Intelligence stories" className="divide-y divide-slate-300 border-y border-slate-300 lg:border-t-0">
              {categoryArticles.slice(3, 7).map((article) => (
                <article key={article.slug} className="py-4 first:pt-3 lg:first:pt-0">
                  <h2 className="font-serif text-lg font-bold leading-snug text-slate-900 hover:text-crimson">
                    <Link href={`/articles/${article.slug}`}>{article.title}</Link>
                  </h2>
                  <p className="mt-2 text-sm leading-snug text-slate-700">
                    {article.excerpt}
                  </p>
                  <p className="mt-3 text-xs text-slate-500">
                    <time dateTime={article.publishedAt}>{article.displayDate}</time>
                    <span aria-hidden="true" className="mx-2 text-slate-300">|</span>
                    {article.subtopic}
                  </p>
                </article>
              ))}
            </aside>
          </div>
        </section>
      )}

      {featuredArticle && category.slug === "software-development" && (
        <section
          aria-label="Featured Software and Development stories"
          className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6 lg:px-8"
        >
          <div className="mb-5 border-b border-slate-300 pb-3">
            <Breadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Categories", href: "/categories" },
                { label: category.name },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-x-5 gap-y-8 pt-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.8fr)_minmax(0,0.95fr)]">
            <div className="divide-y divide-slate-300">
              {categoryArticles.slice(1, 3).map((article) => (
                <article key={article.slug} className="group py-4 first:pt-0">
                  <Link
                    href={`/articles/${article.slug}`}
                    aria-label={article.title}
                    className="relative mb-3 block aspect-[16/9] overflow-hidden bg-slate-100"
                  >
                    <Image
                      src={article.image}
                      alt={article.imageAlt}
                      fill
                      sizes="(max-width: 1024px) 100vw, 340px"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </Link>
                  <h2 className="font-serif text-lg font-bold leading-snug text-slate-900 group-hover:text-crimson">
                    <Link href={`/articles/${article.slug}`}>{article.title}</Link>
                  </h2>
                  <p className="mt-2 text-sm leading-snug text-slate-700">{article.excerpt}</p>
                  <p className="mt-3 text-xs text-slate-500">
                    <time dateTime={article.publishedAt}>{article.displayDate}</time>
                    <span aria-hidden="true" className="mx-2 text-slate-300">|</span>
                    {article.subtopic}
                  </p>
                </article>
              ))}
            </div>

            <DevelopmentFeatureSlider
              category={category}
              articles={categoryArticles.map(toArticleCardPreview)}
            />

            <aside aria-label="More Software and Development stories" className="divide-y divide-slate-300 border-y border-slate-300 lg:border-t-0">
              {categoryArticles.slice(3, 6).map((article, index) => (
                <article key={article.slug} className="py-4 first:pt-3 lg:first:pt-0">
                  {index === 0 && (
                    <Link
                      href={`/articles/${article.slug}`}
                      aria-label={article.title}
                      className="group relative mb-3 block aspect-[16/9] overflow-hidden bg-slate-100"
                    >
                      <Image
                        src={article.image}
                        alt={article.imageAlt}
                        fill
                        sizes="(max-width: 1024px) 100vw, 340px"
                        className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    </Link>
                  )}
                  <h2 className="font-serif text-lg font-bold leading-snug text-slate-900 hover:text-crimson">
                    <Link href={`/articles/${article.slug}`}>{article.title}</Link>
                  </h2>
                  <p className="mt-2 text-sm leading-snug text-slate-700">{article.excerpt}</p>
                  <p className="mt-3 text-xs text-slate-500">
                    <time dateTime={article.publishedAt}>{article.displayDate}</time>
                    <span aria-hidden="true" className="mx-2 text-slate-300">|</span>
                    {article.subtopic}
                  </p>
                </article>
              ))}
            </aside>

            {categoryArticles.length > 6 && (
              <div className="grid grid-cols-2 gap-5 sm:grid-cols-4 lg:col-span-2">
                {categoryArticles.slice(6, 10).map((article) => (
                  <article key={article.slug} className="group min-w-0">
                    <Link
                      href={`/articles/${article.slug}`}
                      aria-label={article.title}
                      className="relative mb-3 block aspect-[16/9] overflow-hidden bg-slate-100"
                    >
                      <Image
                        src={article.image}
                        alt={article.imageAlt}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 220px"
                        className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    </Link>
                    <h2 className="font-serif text-base font-bold leading-snug text-slate-900 group-hover:text-crimson">
                      <Link href={`/articles/${article.slug}`}>{article.title}</Link>
                    </h2>
                    <p className="mt-2 line-clamp-2 text-sm leading-snug text-slate-700">{article.excerpt}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {featuredArticle && category.slug === "open-source" && (
        <section
          aria-label="Featured Open Source stories"
          className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6 lg:px-8"
        >
          <div className="mb-5 border-b border-slate-300 pb-3">
            <Breadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Categories", href: "/categories" },
                { label: category.name },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
            <aside aria-labelledby="open-source-best-heading" className="bg-[#fbf85b]">
              <div className="bg-[#f6f34a] px-5 py-5">
                <p className="text-sm font-medium text-slate-950">Open Source</p>
                <h1 id="open-source-best-heading" className="mt-1 font-serif text-3xl font-black text-slate-950">
                  Best of
                </h1>
                <p className="mt-2 text-sm leading-snug text-slate-800">
                  Essential stories, tools, and ideas from the open-source world.
                </p>
              </div>
              <ol className="divide-y divide-dotted divide-[#c9c326] px-5">
                {categoryArticles.slice(0, 5).map((article) => (
                  <li key={article.slug} className="py-4">
                    <Link
                      href={`/articles/${article.slug}`}
                      className="font-bold leading-snug text-slate-950 hover:underline"
                    >
                      {article.title}
                    </Link>
                  </li>
                ))}
              </ol>
            </aside>

            <div className="min-w-0">
              <div className="grid grid-cols-1 overflow-hidden bg-[#ff5c55] md:grid-cols-2">
                <Link
                  href={`/articles/${featuredArticle.slug}`}
                  aria-label={featuredArticle.title}
                  className="group relative block aspect-[16/10] overflow-hidden bg-slate-100 md:aspect-auto md:min-h-[330px]"
                >
                  <Image
                    src={featuredArticle.image}
                    alt={featuredArticle.imageAlt}
                    fill
                    priority
                    sizes="(max-width: 768px) 100vw, 55vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </Link>
                <article className="flex flex-col justify-center px-6 py-7 text-slate-950 sm:px-8 lg:px-10">
                  <p className="text-xs font-bold uppercase tracking-[0.12em]">
                    Featured · {featuredArticle.subtopic}
                  </p>
                  <h2 className="mt-3 font-sans text-2xl font-extrabold leading-tight sm:text-3xl">
                    <Link href={`/articles/${featuredArticle.slug}`} className="hover:underline">
                      {featuredArticle.title}
                    </Link>
                  </h2>
                  <p className="mt-4 text-base leading-relaxed">
                    {featuredArticle.excerpt}
                  </p>
                  <p className="mt-4 text-xs font-medium">
                    {featuredAuthor ? `By ${featuredAuthor.name} · ` : ""}
                    <time dateTime={featuredArticle.publishedAt}>{featuredArticle.displayDate}</time>
                  </p>
                </article>
              </div>

              {categoryArticles.length > 1 && (
                <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
                  {categoryArticles.slice(1, 5).map((article) => (
                    <article key={article.slug} className="group min-w-0">
                      <Link
                        href={`/articles/${article.slug}`}
                        aria-label={article.title}
                        className="relative mb-3 block aspect-[16/9] overflow-hidden bg-slate-100"
                      >
                        <Image
                          src={article.image}
                          alt={article.imageAlt}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 280px"
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </Link>
                      <h2 className="font-sans text-base font-bold leading-snug text-slate-950 group-hover:underline">
                        <Link href={`/articles/${article.slug}`}>{article.title}</Link>
                      </h2>
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-700">
                        {article.excerpt}
                      </p>
                      <p className="mt-3 text-xs text-slate-600">
                        <time dateTime={article.publishedAt}>{article.displayDate}</time>
                        <span aria-hidden="true" className="mx-2 text-slate-400">|</span>
                        {article.subtopic}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {featuredArticle && category.slug === "cybersecurity" && (
        <section
          aria-label="Featured Cybersecurity stories"
          className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6 lg:px-8"
        >
          <div className="mb-5 border-b border-slate-300 pb-3">
            <Breadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Categories", href: "/categories" },
                { label: category.name },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 pt-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-5">
            <aside aria-label="More Cybersecurity headlines" className="divide-y divide-dotted divide-slate-300">
              {cybersecuritySupportingArticles.slice(0, 4).map((article) => (
                <article key={article.slug} className="py-4 first:pt-0">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#A3123A]">
                    {article.subtopic}
                  </p>
                  <h2 className="mt-2 font-serif text-lg font-bold leading-snug text-slate-950">
                    <Link href={`/articles/${article.slug}`} className="hover:underline">
                      {article.title}
                    </Link>
                  </h2>
                  <p className="mt-2 text-sm leading-snug text-slate-700">{article.excerpt}</p>
                </article>
              ))}
            </aside>

            <div className="min-w-0">
              <article>
                <p className="text-xs font-bold uppercase tracking-wide text-[#A3123A]">
                  {category.name}
                </p>
                <h1 className="mt-2 font-serif text-2xl font-bold leading-tight text-slate-950 sm:text-3xl">
                  <Link href={`/articles/${featuredArticle.slug}`} className="hover:underline">
                    {featuredArticle.title}
                  </Link>
                </h1>
                <p className="mt-3 text-base leading-relaxed text-slate-800">
                  {featuredArticle.subtitle}
                </p>
                <Link
                  href={`/articles/${featuredArticle.slug}`}
                  aria-label={featuredArticle.title}
                  className="group relative mt-4 block aspect-[16/9] overflow-hidden bg-slate-100"
                >
                  <Image
                    src={featuredArticle.image}
                    alt={featuredArticle.imageAlt}
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 600px"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </Link>
                <p className="mt-3 text-xs text-slate-500">
                  <time dateTime={featuredArticle.publishedAt}>{featuredArticle.displayDate}</time>
                  <span aria-hidden="true" className="mx-2 text-slate-300">|</span>
                  {featuredArticle.subtopic}
                </p>
              </article>

              {cybersecuritySupportingArticles[4] && (
                <article className="mt-5 grid grid-cols-[minmax(0,1fr)_140px] items-start gap-4 border-t border-dotted border-slate-300 pt-4 sm:grid-cols-[minmax(0,1fr)_175px]">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-[#A3123A]">
                      {cybersecuritySupportingArticles[4].categorySlug === category.slug
                        ? cybersecuritySupportingArticles[4].subtopic
                        : cybersecuritySupportingArticles[4].categorySlug.replaceAll("-", " ")}
                    </p>
                    <h2 className="mt-2 font-serif text-lg font-bold leading-snug text-slate-950">
                      <Link href={`/articles/${cybersecuritySupportingArticles[4].slug}`} className="hover:underline">
                        {cybersecuritySupportingArticles[4].title}
                      </Link>
                    </h2>
                    <p className="mt-2 text-sm leading-snug text-slate-700">
                      {cybersecuritySupportingArticles[4].excerpt}
                    </p>
                  </div>
                  <Link
                    href={`/articles/${cybersecuritySupportingArticles[4].slug}`}
                    aria-label={cybersecuritySupportingArticles[4].title}
                    className="group relative block aspect-[4/3] overflow-hidden bg-slate-100"
                  >
                    <Image
                      src={cybersecuritySupportingArticles[4].image}
                      alt={cybersecuritySupportingArticles[4].imageAlt}
                      fill
                      sizes="175px"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </Link>
                </article>
              )}
            </div>

            <aside aria-label="Advertisement and more security coverage">
              <AdSlot
                slot={AD_SLOTS.articleSidebarTop}
                minHeight={300}
                className="mb-5"
                fallback={
                  <div className="flex min-h-[300px] flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-rose-100 px-5 text-center">
                    <p className="mb-5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                      Advertisement
                    </p>
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#A3123A] text-white shadow-lg">
                      <ShieldCheck className="h-9 w-9" aria-hidden="true" />
                    </div>
                    <p className="mt-5 text-lg font-bold text-slate-900">
                      Reach security-minded readers
                    </p>
                    <p className="mt-2 text-sm text-slate-600">
                      Advertising space available
                    </p>
                  </div>
                }
              />
              {cybersecuritySupportingArticles.slice(5, 7).map((article) => (
                <article key={article.slug} className="border-t border-slate-300 py-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#A3123A]">
                    {article.categorySlug === category.slug
                      ? article.subtopic
                      : article.categorySlug.replaceAll("-", " ")}
                  </p>
                  <h2 className="mt-2 font-serif text-lg font-bold leading-snug text-slate-950">
                    <Link href={`/articles/${article.slug}`} className="hover:underline">
                      {article.title}
                    </Link>
                  </h2>
                  <p className="mt-2 text-sm leading-snug text-slate-700">
                    {article.excerpt}
                  </p>
                </article>
              ))}
            </aside>
          </div>
        </section>
      )}

      {featuredArticle && category.slug === "digital-business" && (
        <section
          aria-label="Digital Business technology news"
          className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6 lg:px-8"
        >
          <div className="mb-5 border-b border-slate-300 pb-3">
            <Breadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Categories", href: "/categories" },
                { label: category.name },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(280px,0.95fr)]">
            <div className="min-w-0">
              <h1 className="mb-5 font-serif text-2xl font-bold text-slate-950">
                Technology News
              </h1>

              <article className="grid grid-cols-1 items-center gap-5 border-b border-slate-200 pb-6 sm:grid-cols-[minmax(0,1fr)_minmax(250px,1.05fr)]">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-[#946200]">
                    {featuredArticle.subtopic}
                  </p>
                  <h2 className="mt-2 font-serif text-2xl font-bold leading-tight text-slate-950">
                    <Link href={`/articles/${featuredArticle.slug}`} className="hover:underline">
                      {featuredArticle.title}
                    </Link>
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-slate-700">
                    {featuredArticle.excerpt}
                  </p>
                  <p className="mt-3 text-xs uppercase tracking-wide text-slate-500">
                    {featuredArticle.readingTime}
                    <span aria-hidden="true" className="mx-2">•</span>
                    <time dateTime={featuredArticle.publishedAt}>{featuredArticle.displayDate}</time>
                  </p>
                </div>
                <Link
                  href={`/articles/${featuredArticle.slug}`}
                  aria-label={featuredArticle.title}
                  className="group relative block aspect-[16/9] overflow-hidden rounded-lg bg-slate-100"
                >
                  <Image
                    src={featuredArticle.image}
                    alt={featuredArticle.imageAlt}
                    fill
                    priority
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 430px"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </Link>
              </article>

              <div className="mt-2 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                {categoryArticles.slice(1, 5).map((article) => (
                  <article
                    key={article.slug}
                    className="grid grid-cols-[minmax(0,1fr)_96px] items-start gap-3 border-b border-slate-200 py-4 sm:grid-cols-[minmax(0,1fr)_104px]"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#946200]">
                        {article.subtopic}
                      </p>
                      <h2 className="mt-1.5 line-clamp-3 font-serif text-base font-bold leading-snug text-slate-950">
                        <Link href={`/articles/${article.slug}`} className="hover:underline">
                          {article.title}
                        </Link>
                      </h2>
                      <p className="mt-2 text-[11px] uppercase tracking-wide text-slate-500">
                        {article.readingTime}
                        <span aria-hidden="true" className="mx-1.5">•</span>
                        <time dateTime={article.publishedAt}>{article.displayDate}</time>
                      </p>
                    </div>
                    <Link
                      href={`/articles/${article.slug}`}
                      aria-label={article.title}
                      className="group relative block aspect-square overflow-hidden rounded-lg bg-slate-100"
                    >
                      <Image
                        src={article.image}
                        alt={article.imageAlt}
                        fill
                        sizes="104px"
                        className="object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                    </Link>
                  </article>
                ))}
              </div>
            </div>

            <aside aria-label="Advertisement and recommended stories" className="space-y-5">
              <AdSlot
                slot={AD_SLOTS.articleSidebarTop}
                minHeight={280}
                fallback={
                  <div className="flex min-h-[280px] items-center justify-center bg-slate-100">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                      Advertisement
                    </p>
                  </div>
                }
              />
              {digitalBusinessRecommendedArticles[0] && (
                <section className="rounded-lg border border-slate-200 p-4">
                  <h2 className="mb-3 font-serif text-xl font-bold uppercase text-slate-950">
                    Recommended for You
                  </h2>
                  <article className="group">
                    <Link
                      href={`/articles/${digitalBusinessRecommendedArticles[0].slug}`}
                      aria-label={digitalBusinessRecommendedArticles[0].title}
                      className="relative mb-3 block aspect-[16/10] overflow-hidden rounded-lg bg-slate-100"
                    >
                      <Image
                        src={digitalBusinessRecommendedArticles[0].image}
                        alt={digitalBusinessRecommendedArticles[0].imageAlt}
                        fill
                        sizes="(max-width: 1024px) 100vw, 340px"
                        className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </Link>
                    <p className="text-xs font-bold uppercase tracking-wide text-[#946200]">
                      {digitalBusinessRecommendedArticles[0].categorySlug === category.slug
                        ? digitalBusinessRecommendedArticles[0].subtopic
                        : CATEGORIES.find((item) => item.slug === digitalBusinessRecommendedArticles[0].categorySlug)?.name}
                    </p>
                    <h3 className="mt-2 font-serif text-lg font-bold leading-snug text-slate-950 group-hover:underline">
                      <Link href={`/articles/${digitalBusinessRecommendedArticles[0].slug}`}>
                        {digitalBusinessRecommendedArticles[0].title}
                      </Link>
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-700">
                      {digitalBusinessRecommendedArticles[0].excerpt}
                    </p>
                  </article>
                </section>
              )}
            </aside>
          </div>
        </section>
      )}

      {featuredArticle && category.slug === "startups-saas" && (
        <section
          aria-label="Startups and SaaS featured stories"
          className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6 lg:px-8"
        >
          <div className="mb-5 border-b border-slate-300 pb-3">
            <Breadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Categories", href: "/categories" },
                { label: category.name },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2.1fr)_minmax(280px,0.9fr)]">
            <article className="grid grid-cols-1 gap-5 rounded-lg bg-[#fae8dc] p-4 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] sm:p-5">
              <div className="flex flex-col items-start">
                <p className="text-xs font-bold uppercase tracking-wide text-[#9a3412]">
                  {featuredArticle.subtopic}
                </p>
                <h1 className="mt-2 font-serif text-2xl font-bold leading-tight text-slate-950">
                  <Link href={`/articles/${featuredArticle.slug}`} className="hover:underline">
                    {featuredArticle.title}
                  </Link>
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-slate-700">
                  {featuredArticle.excerpt}
                </p>
                <p className="mt-3 text-xs italic text-slate-700">
                  {featuredArticle.readingTime}
                </p>
              </div>
              <Link
                href={`/articles/${featuredArticle.slug}`}
                aria-label={featuredArticle.title}
                className="group relative block aspect-[16/10] overflow-hidden bg-slate-100 sm:aspect-auto sm:min-h-[240px]"
              >
                <Image
                  src={featuredArticle.image}
                  alt={featuredArticle.imageAlt}
                  fill
                  priority
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 60vw, 600px"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </Link>
            </article>

            <aside aria-label="Advertisement" className="lg:pt-1">
              <AdSlot
                slot={AD_SLOTS.articleSidebarTop}
                minHeight={280}
                fallback={
                  <div className="flex min-h-[280px] items-center justify-center border border-slate-300 bg-white">
                    <p className="text-xs text-slate-500">Advertisement</p>
                  </div>
                }
              />
            </aside>
          </div>

          <StartupsArticleSlider
            articles={categoryArticles.slice(1, 11).map(toArticleCardPreview)}
          />
        </section>
      )}

      {/* Featured Story Spotlight + Trending in other categories */}
      {featuredArticle &&
        category.slug !== "artificial-intelligence" &&
        category.slug !== "software-development" &&
        category.slug !== "open-source" &&
        category.slug !== "cybersecurity" &&
        category.slug !== "digital-business" &&
        category.slug !== "startups-saas" && (
        <section
          aria-label="Featured story and trending articles in category"
          className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-4"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Featured Article Card */}
            <article className="lg:col-span-8 group overflow-hidden rounded-3xl border-2 border-ink bg-white shadow-card grid grid-cols-1 md:grid-cols-12">
              <Link
                href={`/articles/${featuredArticle.slug}`}
                className="md:col-span-6 relative min-h-[240px] overflow-hidden bg-slate-900 block"
              >
                <Image
                  src={featuredArticle.image}
                  alt={featuredArticle.imageAlt}
                  fill
                  sizes="(max-width: 768px) 100vw, 440px"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute top-4 left-4 z-10">
                  <CategoryBadge categorySlug={category.slug} />
                </div>
              </Link>

              <div className="md:col-span-6 p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <span
                    className={cn(
                      "text-[11px] font-bold uppercase tracking-wider",
                      category.textAccentClass
                    )}
                  >
                    Featured Briefing · {featuredArticle.subtopic}
                  </span>
                  <h2 className="mt-2 text-xl sm:text-2xl font-extrabold leading-snug text-slate-900 group-hover:text-crimson transition-colors">
                    <Link href={`/articles/${featuredArticle.slug}`}>
                      {featuredArticle.title}
                    </Link>
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {featuredArticle.subtitle}
                  </p>
                </div>

                {featuredAuthor && (
                  <div className="mt-6 pt-4 border-t border-ink/40 flex items-center justify-between text-xs text-slate-500">
                    <div className="flex items-center gap-2.5">
                      <div className="relative h-7 w-7 overflow-hidden rounded-full shrink-0">
                        <Image
                          src={featuredAuthor.avatar}
                          alt={featuredAuthor.name}
                          fill
                          sizes="28px"
                          className="object-cover"
                        />
                      </div>
                      <span className="font-semibold text-slate-800">
                        {featuredAuthor.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <time dateTime={featuredArticle.publishedAt}>
                        {featuredArticle.displayDate}
                      </time>
                      <span aria-hidden="true">•</span>
                      <span>{featuredArticle.readingTime}</span>
                    </div>
                  </div>
                )}
              </div>
            </article>

            {/* Trending Stories in Category */}
            <aside
              aria-labelledby="category-trending-heading"
              className="lg:col-span-4 rounded-3xl border-2 border-ink bg-white p-6 shadow-card flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2.5 pb-4">
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full",
                      category.numberBadgeClass
                    )}
                  >
                    <Flame className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h2
                    id="category-trending-heading"
                    className="text-base font-extrabold text-slate-900"
                  >
                    Trending in {category.shortName}
                  </h2>
                </div>

                <ol className="divide-y divide-ink/40">
                  {trendingInCategory.map((item, idx) => (
                    <li key={item.slug} className="py-3.5 first:pt-1 last:pb-1">
                      <Link
                        href={`/articles/${item.slug}`}
                        className="group flex items-start gap-3"
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold",
                            category.numberBadgeClass
                          )}
                        >
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <div>
                          <h3 className="text-sm font-bold leading-snug text-slate-900 group-hover:text-crimson transition-colors">
                            {item.title}
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            {item.subtopic} • {item.readingTime}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            </aside>
          </div>
        </section>
      )}

      {/* 5 & 7 & 9: Latest Articles + Topic Filters + Load More Pagination */}
      <CategoryArticleGrid
        key={category.slug}
        category={category}
        articles={categoryArticles.map(toArticleCardPreview)}
        serverPaginated={databaseMode}
        initialHasMore={result?.hasMore ?? false}
      />

      {/* Related Categories Cross-Navigation */}
      <section
        aria-label="Explore other Klientyora verticals"
        className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6"
      >
        <div className="rounded-3xl border-2 border-ink bg-white p-6 sm:p-8">
          <div className="flex items-center justify-between gap-4 mb-5">
            <h2 className="text-lg font-extrabold text-slate-900">
              Explore More Verticals
            </h2>
            <Link
              href="/categories"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-crimson hover:underline"
            >
              <span>All Categories</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {relatedCategories.map((rel) => (
              <Link
                key={rel.slug}
                href={`/category/${rel.slug}`}
                data-analytics-event="category_click"
                data-analytics-category-slug={rel.slug}
                data-analytics-category-name={rel.name}
                data-analytics-link-location="related_verticals"
                className={cn(
                  "rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-sm",
                  rel.softCardBgClass,
                  rel.softCardBorderClass
                )}
              >
                <p className="text-sm font-bold text-slate-900">{rel.name}</p>
                <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                  {rel.tagline}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 10: Newsletter Subscription */}
      <NewsletterBanner id={`newsletter-${category.slug}`} />
    </>
  );
}
