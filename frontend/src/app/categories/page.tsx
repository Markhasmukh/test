import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CATEGORIES } from "@/data/categories";
import { getArticlesByCategory } from "@/data/articles";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { NewsletterBanner } from "@/components/newsletter/NewsletterBanner";
import { buildMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { connection } from "next/server";
import { contentSource } from "@/lib/content-source";
import { backendGet } from "@/lib/backend-api";
import type { BackendCategory } from "@/lib/backend-api-types";

export const metadata: Metadata = buildMetadata({
  title: "All Technology Categories",
  description:
    "Browse all six Klientyora editorial verticals: Artificial Intelligence, Software & Development, Open Source, Startups & SaaS, Cybersecurity, and Digital Business.",
  path: "/categories",
});

export default async function CategoriesDirectoryPage() {
  let categories: Array<{ category: (typeof CATEGORIES)[number]; count: number }>;
  if (contentSource === "database") {
    await connection();
    const result = await backendGet<{ data: Array<BackendCategory & { articleCount: number }> }>("/api/v1/categories");
    categories = result.data.map(({ articleCount, ...category }) => ({ category, count: articleCount }));
  } else {
    categories = CATEGORIES.map((category) => ({
      category, count: getArticlesByCategory(category.slug).length,
    }));
  }
  return (
    <>
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-8 pb-6">
        <Breadcrumbs
          items={[{ label: "Home", href: "/" }, { label: "All Categories" }]}
        />
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-crimson">
            EDITORIAL DIRECTORY
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Six Perspectives on the Technology of Tomorrow
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Explore Klientyora&apos;s six core coverage verticals—from autonomous
            AI systems and backend engineering to self-hosted open source, SaaS
            economics, cybersecurity, and digital growth.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map(({ category, count }) => {
            return (
              <Link
                key={category.slug}
                href={`/category/${category.slug}`}
                data-analytics-event="category_click"
                data-analytics-category-slug={category.slug}
                data-analytics-category-name={category.name}
                data-analytics-link-location="categories_grid"
                className={cn(
                  "group overflow-hidden rounded-3xl border bg-white shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lg flex flex-col",
                  category.softCardBorderClass
                )}
              >
                <div className="relative h-48 w-full overflow-hidden bg-[#070B1E]">
                  <Image
                    src={category.heroImage}
                    alt={category.name}
                    fill
                    sizes="(max-width: 768px) 100vw, 400px"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent"
                  />
                  <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                        {count} Published Articles
                      </span>
                      <h2 className="text-xl font-extrabold text-white">
                        {category.name}
                      </h2>
                    </div>
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-sm group-hover:bg-white group-hover:text-slate-900 transition-colors">
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <p className="text-sm leading-relaxed text-slate-600">
                    {category.description}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {category.subtopics.slice(0, 3).map((topic) => (
                      <span
                        key={topic}
                        className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <NewsletterBanner id="newsletter-categories" />
    </>
  );
}
