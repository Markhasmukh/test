import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArticleCard } from "@/components/shared/ArticleCard";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { contentSource } from "@/lib/content-source";
import { backendGetOptional } from "@/lib/backend-api";
import { toArticlePreview } from "@/lib/backend-content";
import { resolveCdnImageUrl } from "@/lib/media-url";
import type { ArticleSummary, BackendAuthor } from "@/lib/backend-api-types";
import { buildMetadata } from "@/lib/seo";

interface AuthorPageProps {
  params: Promise<{ slug: string }>;
}

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: AuthorPageProps): Promise<Metadata> {
  if (contentSource !== "database") return { robots: { index: false, follow: true } };
  await connection();
  const { slug } = await params;
  const result = await backendGetOptional<{ author: BackendAuthor; articles: ArticleSummary[] }>(`/api/v1/authors/${encodeURIComponent(slug)}`);
  const author = result?.author;
  if (!author) return { robots: { index: false, follow: true } };
  return buildMetadata({
    title: author.seoTitle ?? `${author.name}, ${author.role}`,
    description: author.seoDescription ?? author.biography,
    path: `/authors/${author.slug}`,
    image: author.avatar ?? undefined,
  });
}

export default async function AuthorProfilePage({ params }: AuthorPageProps) {
  if (contentSource !== "database") notFound();
  await connection();
  const { slug } = await params;
  const result = await backendGetOptional<{ author: BackendAuthor; articles: ArticleSummary[] }>(`/api/v1/authors/${encodeURIComponent(slug)}`);
  const author = result?.author;
  if (!author) notFound();
  const articles = (result?.articles ?? []).map(toArticlePreview);

  const authorAvatarUrl = resolveCdnImageUrl(author.avatar);

  return (
    <section className="mx-auto max-w-[1280px] px-4 pb-14 pt-7 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Authors" }, { label: author.name }]} />
      <header className="mt-5 flex flex-col gap-5 border-b-2 border-ink pb-7 sm:flex-row sm:items-center">
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-ink bg-slate-100 text-3xl font-bold text-slate-500">
          {authorAvatarUrl ? <Image src={authorAvatarUrl} alt={author.name} fill sizes="96px" className="object-cover" priority /> : author.name.slice(0, 1).toUpperCase()}
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-crimson">Klientyora Author</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">{author.name}</h1>
          <p className="mt-1 text-sm font-semibold text-slate-600">{author.role}{author.location ? ` · ${author.location}` : ""}</p>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-700">{author.biography}</p>
          {author.expertise.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Areas of expertise">
              {author.expertise.map((item) => <li key={item} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">{item}</li>)}
            </ul>
          )}
          <nav className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-crimson" aria-label="Author social profiles">
            {Object.entries(author.socialLinks).map(([network, url]) => (
              <a
                key={network}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                data-analytics-event="social_click"
                data-analytics-social-network={network.toLowerCase()}
                data-analytics-link-location="author_profile"
                data-analytics-author-id={author.id}
                data-analytics-author-slug={author.slug}
                data-analytics-link-url={url}
                className="capitalize hover:underline"
              >
                {network}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <div className="mt-8">
        <h2 className="mb-5 text-2xl font-extrabold text-slate-900">Articles by {author.name}</h2>
        {articles.length ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((article) => <ArticleCard key={article.slug} article={article} />)}
          </div>
        ) : (
          <p className="rounded-2xl border-2 border-ink bg-slate-50 p-8 text-sm text-slate-600">No published articles yet.</p>
        )}
      </div>
    </section>
  );
}
