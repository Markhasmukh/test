import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { getArticleBySlug } from "@/data/articles";
import { CATEGORY_MAP } from "@/data/categories";
import {
  LIVE_BLOGS,
  getLiveBlogBySlug as getStaticLiveBlogBySlug,
  lastUpdatedAt,
  sortedUpdates,
  type LiveBlog,
  type LiveUpdate,
} from "@/data/liveBlogs";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { CategoryBadge } from "@/components/shared/CategoryBadge";
import { JsonLd } from "@/components/shared/JsonLd";
import { LiveBadge } from "@/components/shared/LiveBadge";
import { TimeAgo } from "@/components/shared/TimeAgo";
import { formatIST } from "@/lib/time";
import { buildMetadata, breadcrumbJsonLd, liveBlogJsonLd } from "@/lib/seo";
import { bodySerif, headlineSerif } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { connection } from "next/server";
import { contentSource } from "@/lib/content-source";
import { backendGetOptional } from "@/lib/backend-api";
import { resolveCdnImageUrl } from "@/lib/media-url";

interface LivePageProps {
  params: Promise<{ slug: string }>;
}

export const dynamic = "force-dynamic";

export async function generateStaticParams() {
  return contentSource === "database" ? [] : LIVE_BLOGS.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: LivePageProps): Promise<Metadata> {
  const { slug } = await params;
  if (contentSource === "database") await connection();
  const blog = contentSource === "database"
    ? await backendGetOptional<LiveBlog & { categorySlug: string; updates: Array<LiveUpdate & { articleTitle?: string }> }>(`/api/v1/live-blogs/${encodeURIComponent(slug)}`)
    : getStaticLiveBlogBySlug(slug);
  if (!blog) return {};
  const modifiedTime = contentSource === "database"
    ? (blog.updates[0]?.time ?? blog.startedAt)
    : lastUpdatedAt(blog);
  return buildMetadata({
    title: blog.title,
    description: blog.summary,
    path: `/live/${blog.slug}`,
    image: blog.image,
    type: "article",
    publishedTime: blog.startedAt,
    modifiedTime,
  });
}

export default async function LiveBlogPage({ params }: LivePageProps) {
  const { slug } = await params;
  const databaseMode = contentSource === "database";
  if (databaseMode) await connection();
  const blog = databaseMode
    ? await backendGetOptional<LiveBlog & { categorySlug: string; updates: Array<LiveUpdate & { articleTitle?: string }> }>(`/api/v1/live-blogs/${encodeURIComponent(slug)}`)
    : getStaticLiveBlogBySlug(slug);
  if (!blog) notFound();

  const category = CATEGORY_MAP[blog.categorySlug];
  const updates = databaseMode
    ? [...blog.updates].sort((a, b) => b.time.localeCompare(a.time))
    : sortedUpdates(blog);
  const updatedAt = databaseMode ? (updates[0]?.time ?? blog.startedAt) : lastUpdatedAt(blog);

  const resolvedBlogImage = resolveCdnImageUrl(blog.image);

  return (
    <>
      <JsonLd data={liveBlogJsonLd(blog)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: category.name, path: `/category/${category.slug}` },
          { name: blog.title, path: `/live/${blog.slug}` },
        ])}
      />

      <article className="mx-auto max-w-[900px] px-4 pb-14 pt-7 sm:px-6 lg:px-8">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: category.name, href: `/category/${category.slug}` },
            { label: "Live" },
          ]}
        />

        <header className="border-b border-ink/30 pb-6">
          <div className="flex flex-wrap items-center gap-3">
            {blog.status === "live" ? (
              <LiveBadge />
            ) : (
              <span className="rounded-full border-2 border-ink px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-ink">
                Ended
              </span>
            )}
            <CategoryBadge
              categorySlug={blog.categorySlug}
              clickable
              linkLocation="live_blog_badge"
            />
          </div>
          <h1
            className={cn(
              headlineSerif.className,
              "mt-4 text-[30px] font-bold leading-[1.15] tracking-[-0.015em] text-ink sm:text-[40px]"
            )}
          >
            {blog.title}
          </h1>
          <p className={cn(bodySerif.className, "mt-3 text-[18px] leading-[1.55] text-slate-600")}>
            {blog.summary}
          </p>
          <p className="mt-4 text-[13px] text-slate-600">
            Last updated: <span className="font-semibold text-ink">{formatIST(updatedAt)}</span>
            <span className="mx-2 text-slate-400">·</span>
            {updates.length} update{updates.length === 1 ? "" : "s"}
          </p>
        </header>

        {resolvedBlogImage && (
          <div className="relative mt-6 aspect-[16/9] w-full overflow-hidden rounded-lg border-2 border-ink bg-slate-900">
            <Image src={resolvedBlogImage} alt={blog.imageAlt} fill priority sizes="(max-width: 900px) 100vw, 900px" className="object-cover" />
          </div>
        )}

        {/* Timeline of updates, newest first */}
        <ol className="relative mt-10 border-l-2 border-dotted border-ink/40 pl-6 sm:pl-8">
          {updates.map((u, idx) => {
            const linked = databaseMode
              ? (u.articleSlug && "articleTitle" in u && typeof u.articleTitle === "string" ? { slug: u.articleSlug, title: u.articleTitle } : undefined)
              : (u.articleSlug ? getArticleBySlug(u.articleSlug) : undefined);
            return (
              <li key={u.id} id={u.id} className="relative scroll-mt-24 pb-9 last:pb-0">
                <span
                  aria-hidden="true"
                  className="absolute -left-[33px] top-1 h-3.5 w-3.5 rounded-full border-2 border-paper bg-[#D0021B] sm:-left-[41px]"
                />
                <p className="text-[13px] font-semibold text-[#D0021B]">
                  <TimeAgo iso={u.time} />
                  <span className="ml-2 font-normal text-slate-500">{formatIST(u.time)}</span>
                </p>
                {u.title && (
                  <h2 className={cn(headlineSerif.className, "mt-1.5 text-[22px] font-bold leading-[1.3] text-ink")}>
                    {u.title}
                  </h2>
                )}
                <div className={cn(bodySerif.className, "mt-2 space-y-3 text-[17px] leading-[1.7] text-slate-800")}>
                  {u.body.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
                {linked && (
                  <Link
                    href={`/articles/${linked.slug}`}
                    data-analytics-event="related_article_click"
                    data-analytics-source-article-slug={blog.slug}
                    data-analytics-target-slug={linked.slug}
                    data-analytics-target-type="article"
                    data-analytics-link-location="live_blog_linked_article"
                    data-analytics-position={String(idx + 1)}
                    className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-bold text-ink underline decoration-1 underline-offset-[3px] hover:text-crimson"
                  >
                    Read: {linked.title}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </article>
    </>
  );
}
