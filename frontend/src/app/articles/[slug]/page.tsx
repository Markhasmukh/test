import type { Metadata } from "next";
import { Fragment } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
} from "lucide-react";
import {
  ARTICLES,
  getAllArticles,
  getArticleBySlug,
  getRelatedArticles,
} from "@/data/articles";
import { getAuthorById } from "@/data/authors";
import { CATEGORY_MAP } from "@/data/categories";
import { CodeBlock } from "@/components/article/CodeBlock";
import { SocialShareButtons } from "@/components/article/SocialShareButtons";
import {
  ArticleReadingTools,
  type NarrationPiece,
} from "@/components/article/ArticleReadingTools";
import { ArticleAnalyticsTracker } from "@/components/analytics/ArticleAnalyticsTracker";
import { NewsletterBanner } from "@/components/newsletter/NewsletterBanner";
import { ArticleCard } from "@/components/shared/ArticleCard";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { CategoryBadge } from "@/components/shared/CategoryBadge";
import { JsonLd } from "@/components/shared/JsonLd";
import {
  articleJsonLd,
  breadcrumbJsonLd,
  buildMetadata,
  faqJsonLd,
} from "@/lib/seo";
import { SITE_URL, cn } from "@/lib/utils";
import { bodySerif, headlineSerif, headlineSerifItalic } from "@/lib/fonts";
import { AD_SLOTS } from "@/lib/ads";
import { AdSlot } from "@/components/shared/AdSlot";
import { TimeAgo } from "@/components/shared/TimeAgo";
import { getLiveBlogs, lastUpdatedAt } from "@/data/liveBlogs";
import type { Article } from "@/data/articles";
import type { Author } from "@/data/authors";
import { connection } from "next/server";
import { contentSource } from "@/lib/content-source";
import { backendGetOptional } from "@/lib/backend-api";
import { toArticleDetail, toArticlePreview } from "@/lib/backend-content";
import type { ArticleDetail, ArticleSummary, BackendAuthor, BackendCategory } from "@/lib/backend-api-types";

/** Pause lengths (ms) that give the narration a natural reading rhythm. */
const PAUSE = { sentence: 220, paragraph: 520, heading: 750 } as const;

/** Rewrites symbols and shorthand that speech engines read awkwardly. */
function speakable(text: string): string {
  return text
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .replace(/\s&\s/g, " and ")
    .replace(/\bvs\.?(?=\s)/gi, "versus")
    .replace(/\be\.g\.,?/gi, "for example,")
    .replace(/\bi\.e\.,?/gi, "that is,")
    .replace(/~\s?/g, "about ")
    .replace(/(\d)\s?[–-]\s?(\d)/g, "$1 to $2")
    .replace(/https?:\/\//g, "")
    .trim();
}

/**
 * Turns the article into spoken pieces, one sentence each, with a pause
 * after every sentence and longer pauses after paragraphs and headings.
 */
function buildNarration(article: Article): NarrationPiece[] {
  const pieces: NarrationPiece[] = [];
  const heading = (text: string) => {
    const t = speakable(text);
    if (t) pieces.push({ text: /[.!?:]$/.test(t) ? t : `${t}.`, pauseMs: PAUSE.heading });
  };
  const paragraph = (text: string) => {
    // Break only after . ! or ? followed by a space and a capital/number, so
    // "llama.cpp" or "3.1" never split a sentence.
    const clean = speakable(text)
      .split(/(?<=[.!?]["')\]]?)\s+(?=["'(]?[A-Z0-9])/)
      .map((x) => x.trim())
      .filter(Boolean);
    clean.forEach((sentence, i) =>
      pieces.push({
        text: sentence,
        pauseMs: i === clean.length - 1 ? PAUSE.paragraph : PAUSE.sentence,
      })
    );
  };

  heading(article.title);
  paragraph(article.subtitle);
  if (article.keyTakeaways.length > 0) {
    heading("Key takeaways");
    article.keyTakeaways.forEach(paragraph);
  }
  for (const section of article.sections) {
    heading(section.heading);
    section.paragraphs.forEach(paragraph);
    section.bullets?.forEach(paragraph);
    if (section.callout) {
      heading(section.callout.title);
      paragraph(section.callout.body);
    }
  }
  return pieces;
}

/* ---- Fillers shown in ad spaces until AdSense is approved ---- */

function SidebarLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="border-b border-dotted border-ink/60 pb-2 text-[17px] font-extrabold uppercase tracking-[0.02em] text-ink">
      {children}
    </h2>
  );
}

/** Top sidebar filler: one story with its picture. */
function EditorsPick({
  article,
  sourceArticleId,
  sourceArticleSlug,
}: {
  article: Article;
  sourceArticleId: string;
  sourceArticleSlug: string;
}) {
  return (
    <section aria-label="Editor's Pick">
      <SidebarLabel>Editor&apos;s Pick</SidebarLabel>
      <Link
        href={`/articles/${article.slug}`}
        data-analytics-event="related_article_click"
        data-analytics-source-article-id={sourceArticleId}
        data-analytics-source-article-slug={sourceArticleSlug}
        data-analytics-target-slug={article.slug}
        data-analytics-target-category-slug={article.categorySlug}
        data-analytics-target-type="article"
        data-analytics-link-location="editors_pick"
        data-analytics-position="1"
        className="group mt-3 block"
      >
        <div className="relative aspect-[16/9] overflow-hidden border-2 border-ink bg-slate-900">
          <Image src={article.image} alt={article.imageAlt} fill sizes="336px" className="object-cover" />
        </div>
        <span
          className={cn(
            headlineSerif.className,
            "mt-2.5 block text-[18px] font-bold leading-[1.3] text-ink group-hover:underline"
          )}
        >
          {article.title}
        </span>
        <span className="mt-1 block text-[12px] text-slate-500">
          {article.displayDate} · {article.readingTime}
        </span>
      </Link>
    </section>
  );
}

/** Tall sidebar filler: three stories with small pictures. */
function MoreToRead({
  articles,
  sourceArticleId,
  sourceArticleSlug,
}: {
  articles: Article[];
  sourceArticleId: string;
  sourceArticleSlug: string;
}) {
  return (
    <section aria-label="More to Read">
      <SidebarLabel>More to Read</SidebarLabel>
      <ol>
        {articles.map((a, i) => (
          <li key={a.slug} className={cn("py-3.5", i < articles.length - 1 && "border-b border-dotted border-ink/40")}>
            <Link
              href={`/articles/${a.slug}`}
              data-analytics-event="related_article_click"
              data-analytics-source-article-id={sourceArticleId}
              data-analytics-source-article-slug={sourceArticleSlug}
              data-analytics-target-slug={a.slug}
              data-analytics-target-category-slug={a.categorySlug}
              data-analytics-target-type="article"
              data-analytics-link-location="more_to_read"
              data-analytics-position={String(i + 1)}
              className="group flex items-start gap-3"
            >
              <div className="relative aspect-[4/3] w-24 shrink-0 overflow-hidden border-2 border-ink bg-slate-900">
                <Image src={a.image} alt={a.imageAlt} fill sizes="96px" className="object-cover" />
              </div>
              <span
                className={cn(
                  headlineSerif.className,
                  "text-[15px] font-bold leading-[1.3] text-ink group-hover:underline"
                )}
              >
                {a.title}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Bottom sidebar filler: newsletter invitation. */
function NewsletterBox() {
  return (
    <section aria-label="Newsletter" className="border-2 border-ink bg-white p-5 shadow-card">
      <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-crimson">Newsletter</p>
      <p className={cn(headlineSerif.className, "mt-1.5 text-[20px] font-bold leading-[1.25] text-ink")}>
        Get the best of Klientyora in your inbox
      </p>
      <p className="mt-2 text-[13px] leading-relaxed text-slate-600">
        Weekly analysis on AI, development, open source, startups and security. No spam.
      </p>
      <Link
        href="/newsletter"
        className="mt-4 inline-flex h-10 items-center bg-vermilion px-4 text-[14px] font-semibold text-white transition-colors hover:bg-vermilion-dark"
      >
        Subscribe free
      </Link>
    </section>
  );
}

/** "ALSO READ | headline" line between sections, newspaper style. */
function AlsoRead({
  article,
  slug,
  title,
  sourceArticleId,
  sourceArticleSlug,
  position,
}: {
  article?: Article;
  slug?: string;
  title?: string;
  sourceArticleId: string;
  sourceArticleSlug: string;
  position: number;
}) {
  const resolvedTitle = title ?? article?.title ?? "";
  const rawSlug = slug ?? article?.slug ?? "";
  if (!resolvedTitle || !rawSlug) return null;
  const href = rawSlug.startsWith("/") ? rawSlug : `/articles/${rawSlug}`;
  const targetSlug = rawSlug.replace(/^\/articles\//, "").replace(/^\//, "");

  return (
    <p
      className={cn(
        headlineSerif.className,
        "my-8 border-y border-ink/20 py-3.5 text-[17px] font-bold leading-snug text-ink print:hidden"
      )}
    >
      <span className="text-crimson">ALSO READ</span>
      <span className="mx-1.5 text-ink/60" aria-hidden="true">|</span>
      <Link
        href={href}
        data-analytics-event="related_article_click"
        data-analytics-source-article-id={sourceArticleId}
        data-analytics-source-article-slug={sourceArticleSlug}
        data-analytics-target-slug={targetSlug}
        data-analytics-target-category-slug={article?.categorySlug}
        data-analytics-target-type="article"
        data-analytics-link-location="also_read"
        data-analytics-position={String(position)}
        className="decoration-1 underline-offset-[3px] hover:underline"
      >
        {resolvedTitle}
      </Link>
    </p>
  );
}

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return contentSource === "database" ? [] : ARTICLES.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  if (contentSource === "database") {
    await connection();
    const result = await backendGetOptional<{ article: ArticleDetail }>(`/api/v1/articles/${encodeURIComponent(slug)}`);
    const article = result?.article;
    if (!article) return {};
    return buildMetadata({
      title: article.seoTitle ?? article.title,
      description: article.seoDescription ?? article.subtitle,
      path: `/articles/${article.slug}`,
      canonicalUrl: article.canonicalUrl ?? undefined,
      image: article.ogImage ?? article.image ?? undefined,
      type: "article", publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt, authors: [article.authorName],
    });
  }
  const article = getArticleBySlug(slug);
  if (!article) return {};

  const author = getAuthorById(article.authorId);

  return buildMetadata({
    title: article.title,
    description: article.subtitle,
    path: `/articles/${article.slug}`,
    image: article.image,
    type: "article",
    publishedTime: article.publishedAt,
    modifiedTime: article.updatedAt ?? article.publishedAt,
    authors: [author.name],
  });
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const databaseMode = contentSource === "database";
  if (databaseMode) await connection();
  const data = databaseMode
    ? await backendGetOptional<{
        article: ArticleDetail;
        category: BackendCategory | null;
        author: BackendAuthor | null;
        related: ArticleSummary[];
        liveBlogs: Array<{ slug: string; title: string; summary: string; categorySlug: string; status: "live" | "ended"; startedAt: string; image: string | null; imageAlt: string | null; lastUpdatedAt: string | null }>;
        latest: ArticleSummary[];
      }>(`/api/v1/articles/${encodeURIComponent(slug)}`)
    : null;
  const detail = data?.article ?? null;
  const article = databaseMode ? (detail ? toArticleDetail(detail) : undefined) : getArticleBySlug(slug);
  if (!article) notFound();

  const databaseCategory = data?.category ?? null;
  const databaseAuthor = data?.author ?? null;
  const databaseRelated = data?.related ?? null;
  const databaseLiveBlogs = data?.liveBlogs ?? null;
  const databaseLatest = data?.latest ?? null;
  if (databaseMode && (!databaseCategory || !databaseAuthor)) notFound();
  const category = databaseCategory ?? CATEGORY_MAP[article.categorySlug];
  const staticAuthor = getAuthorById(article.authorId);
  const author: Author & { slug?: string } = databaseAuthor ? {
    id: databaseAuthor.id, slug: databaseAuthor.slug, name: databaseAuthor.name,
    role: databaseAuthor.role, avatar: databaseAuthor.avatar ?? "",
    bio: databaseAuthor.biography, expertise: databaseAuthor.expertise,
    location: databaseAuthor.location ?? "",
    twitter: databaseAuthor.socialLinks.twitter,
    linkedin: databaseAuthor.socialLinks.linkedin,
  } : staticAuthor;
  const authorHref = databaseMode ? `/authors/${databaseAuthor!.slug}` : `/about#${author.id}`;
  const resolvedArticleId = detail?.id ?? article.slug;
  const resolvedAuthorSlug = databaseAuthor?.slug ?? author.id;
  const resolvedCategoryId = databaseCategory?.id;
  const relatedPool = databaseMode
    ? (databaseRelated ?? []).map(toArticlePreview)
    : getRelatedArticles(article, 40);
  const relatedArticles = relatedPool.slice(0, 3);
  const canonicalUrl = detail?.canonicalUrl ?? `${SITE_URL}/articles/${article.slug}`;

  // Sidebar picks: different from the 3 "Related Reading" cards below.
  const youMayLike = relatedPool.slice(3, 8);
  // "ALSO READ" links between sections: further related stories, none of
  // which repeat the Related Reading cards or the You May Like sidebar.
  const alsoRead = relatedPool.slice(8, 16);
  // Sidebar "Live Blog": the 5 most recently updated live blogs.
  const liveBlogs = databaseMode
    ? (databaseLiveBlogs ?? []).map((blog) => ({ ...blog, lastUpdated: blog.lastUpdatedAt ?? blog.startedAt }))
    : getLiveBlogs().slice(0, 5).map((blog) => ({ ...blog, lastUpdated: lastUpdatedAt(blog) }));
  // Sidebar "Latest News": the 5 newest posts other than this one.
  const latestNews = databaseMode
    ? (databaseLatest ?? []).map(toArticlePreview)
    : getAllArticles().filter((a) => a.slug !== article.slug).slice(0, 5);
  // Until AdSense is approved, ad spaces show our own stories instead.
  // Picked from further down the related list, skipping anything already
  // shown on this page (Related Reading, You May Like, ALSO READ, Latest News).
  const shownSlugs = new Set(
    [...relatedPool.slice(0, 16), ...latestNews].map((a) => a.slug)
  );
  const fillerPool = relatedPool.filter((a) => !shownSlugs.has(a.slug));
  const editorsPick = fillerPool[0];
  const moreToRead = fillerPool.slice(1, 4);

  return (
    <>
      <JsonLd data={articleJsonLd(article, category, author)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: category.name, path: `/category/${category.slug}` },
          { name: article.title, path: `/articles/${article.slug}` },
        ])}
      />
      {article.faqs && article.faqs.length > 0 && (
        <JsonLd data={faqJsonLd(article.faqs)} />
      )}

      <ArticleAnalyticsTracker
        key={article.slug}
        articleId={resolvedArticleId}
        articleSlug={article.slug}
        articleTitle={article.title}
        categorySlug={article.categorySlug}
        categoryId={resolvedCategoryId}
        subtopic={article.subtopic}
        authorId={author.id}
        authorSlug={resolvedAuthorSlug}
        tags={article.tags}
        readingMinutes={article.readingMinutes}
        publishedDate={article.publishedAt}
        contentElementId="article-content-body"
        endSentinelId="article-content-end"
      />
      <article className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-7 pb-10">
        {/* 1. Breadcrumbs */}
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: category.name, href: `/category/${category.slug}` },
            { label: article.title },
          ]}
        />

        {/* Header: category, serif headline, standfirst, rule */}
        <header className="border-b border-ink/30 pb-6">
          <div className="flex flex-wrap items-center gap-3">
            <CategoryBadge categorySlug={article.categorySlug} clickable />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {article.subtopic}
            </span>
          </div>
          <h1
            className={cn(
              headlineSerif.className,
              "mt-4 max-w-[1100px] text-[32px] font-bold leading-[1.12] tracking-[-0.015em] text-ink sm:text-[42px] lg:text-[50px]"
            )}
          >
            {article.title}
          </h1>
          <p
            className={cn(
              bodySerif.className,
              "mt-4 max-w-[1100px] text-[18px] leading-[1.55] text-slate-600 sm:text-[21px]"
            )}
          >
            {article.subtitle}
          </p>
        </header>

        {/* Main column + right sidebar (ads, You May Like) */}
        <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_336px] xl:gap-12">
          <div className="min-w-0 max-w-[820px]">
            {/* Byline, date, reading time, share */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="text-[14px] text-ink">
                <p>
                  By:{" "}
                  <Link
                    href={authorHref}
                    data-analytics-event="author_click"
                    data-analytics-author-id={author.id}
                    data-analytics-author-slug={resolvedAuthorSlug}
                    data-analytics-author-name={author.name}
                    data-analytics-article-id={resolvedArticleId}
                    data-analytics-article-slug={article.slug}
                    data-analytics-link-location="article_byline"
                    className="font-bold underline decoration-1 underline-offset-[3px] hover:text-crimson"
                  >
                    {author.name}
                  </Link>
                  <span className="text-slate-500"> · {author.role}</span>
                </p>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                  <span className="font-bold">{article.readingTime}</span>
                  <time dateTime={article.publishedAt} className="text-slate-600">
                    {article.displayDate}
                  </time>
                  {article.updatedAt && article.updatedAt !== article.publishedAt && (
                    <span className="text-slate-600">
                      Updated <time dateTime={article.updatedAt}>{article.updatedAt}</time>
                    </span>
                  )}
                </p>
              </div>
              <SocialShareButtons
                articleId={resolvedArticleId}
                articleSlug={article.slug}
                categorySlug={article.categorySlug}
                title={article.title}
                url={canonicalUrl}
              />
            </div>

            {/* Featured image: sized to the reading column */}
            <figure className="mt-5">
              <div className="relative aspect-[16/9] w-full overflow-hidden border-2 border-ink bg-slate-900">
                <Image
                  src={article.image}
                  alt={article.imageAlt}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 820px"
                  className="object-cover"
                />
              </div>
              <figcaption className="mt-2 text-[13px] text-slate-600">
                {article.imageAlt}
              </figcaption>
            </figure>

            <div id="article-content-body" className="mt-7">
            {/* Reading tools: Google preferred source, share, print, bookmark, AI narration */}
            <ArticleReadingTools
              articleId={resolvedArticleId}
              slug={article.slug}
              categorySlug={article.categorySlug}
              title={article.title}
              url={canonicalUrl}
              domain={new URL(SITE_URL).hostname}
              narration={buildNarration(article)}
            />

            {/* 16. Key Takeaways */}
            {article.keyTakeaways.length > 0 && (
              <section
                id="key-takeaways"
                aria-labelledby="key-takeaways-heading"
                className={cn(
                  "mb-9 border p-6",
                  category.softCardBgClass,
                  category.softCardBorderClass
                )}
              >
                <div className="flex items-center gap-2">
                  <BookOpen
                    className={cn("h-4 w-4", category.iconColorClass)}
                    aria-hidden="true"
                  />
                  <h2
                    id="key-takeaways-heading"
                    className="text-sm font-extrabold uppercase tracking-wider text-slate-900"
                  >
                    Key Takeaways
                  </h2>
                </div>
                <ul className="mt-3.5 space-y-2.5">
                  {article.keyTakeaways.map((point, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-800"
                    >
                      <CheckCircle2
                        className={cn("h-4 w-4 shrink-0 mt-1", category.iconColorClass)}
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* In-content ad position */}
            <AdSlot slot={AD_SLOTS.articleInContent} minHeight={250} className="mb-9" />

            {/* 12, 13, 14, 15. Main Article Sections */}
            <div className="space-y-9">
              {(() => {
                const hasManualAlsoRead = article.sections.some((sec) =>
                  Boolean(sec.alsoRead)
                );
                let autoCursor = 0;
                let alsoReadPosition = 0;

                return article.sections.map((section, sIdx) => {
                  let alsoReadNode: React.ReactNode = null;
                  if (hasManualAlsoRead) {
                    if (section.alsoRead) {
                      if (
                        section.alsoRead.mode === "manual" &&
                        section.alsoRead.slug &&
                        section.alsoRead.title
                      ) {
                        alsoReadPosition += 1;
                        alsoReadNode = (
                          <AlsoRead
                            slug={section.alsoRead.slug}
                            title={section.alsoRead.title}
                            sourceArticleId={resolvedArticleId}
                            sourceArticleSlug={article.slug}
                            position={alsoReadPosition}
                          />
                        );
                      } else {
                        const autoPick = alsoRead[autoCursor++];
                        if (autoPick) {
                          alsoReadPosition += 1;
                          alsoReadNode = (
                            <AlsoRead
                              article={autoPick}
                              sourceArticleId={resolvedArticleId}
                              sourceArticleSlug={article.slug}
                              position={alsoReadPosition}
                            />
                          );
                        }
                      }
                    }
                  } else if (
                    sIdx % 2 === 1 &&
                    sIdx < article.sections.length - 1 &&
                    alsoRead[(sIdx - 1) / 2]
                  ) {
                    alsoReadPosition += 1;
                    alsoReadNode = (
                      <AlsoRead
                        article={alsoRead[(sIdx - 1) / 2]}
                        sourceArticleId={resolvedArticleId}
                        sourceArticleSlug={article.slug}
                        position={alsoReadPosition}
                      />
                    );
                  }

                  return (
                    <Fragment key={section.id}>
                      <section
                        id={section.id}
                        aria-labelledby={
                          section.heading.trim()
                            ? `${section.id}-heading`
                            : undefined
                        }
                        className="scroll-mt-24"
                      >
                        {section.heading.trim() && (
                          <h2
                            id={`${section.id}-heading`}
                            className="text-2xl font-extrabold tracking-tight text-slate-950"
                          >
                            {section.heading}
                          </h2>
                        )}

                  <div className="mt-4 space-y-4 text-[16px] sm:text-[17px] leading-[1.75] text-slate-700">
                    {section.paragraphs.map((paragraph, pIdx) => (
                      <p key={pIdx}>{paragraph}</p>
                    ))}
                  </div>

                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="mt-4 space-y-2.5 pl-5 list-disc marker:text-slate-400 text-[15px] sm:text-[16px] leading-relaxed text-slate-700">
                      {section.bullets.map((bullet, bIdx) => (
                        <li key={bIdx}>{bullet}</li>
                      ))}
                    </ul>
                  )}

                  {section.callout && (
                    <aside className="my-6 border-l-4 bg-slate-50 p-5 text-sm leading-relaxed text-slate-700"
                      style={{ borderColor: category.accentHex }}
                    >
                      <p className="font-bold text-slate-900">
                        {section.callout.title}
                      </p>
                      <p className="mt-1.5">{section.callout.body}</p>
                    </aside>
                  )}

                  {section.codeBlock && (
                    <CodeBlock
                      language={section.codeBlock.language}
                      filename={section.codeBlock.filename}
                      code={section.codeBlock.code}
                      articleId={resolvedArticleId}
                      articleSlug={article.slug}
                      categorySlug={article.categorySlug}
                    />
                  )}

                  {section.table && (
                    <div
                      className="table-scroll my-6 max-h-[480px] overflow-auto border-2 border-ink shadow-card"
                      role="region"
                      aria-label="Data table"
                      tabIndex={0}
                    >
                      <table className="w-full text-left text-sm border-collapse">
                        <thead className="sticky top-0 z-10">
                          <tr className="bg-slate-900 text-white">
                            {section.table.headers.map((header) => (
                              <th
                                key={header}
                                className="px-4 py-3 font-semibold text-xs uppercase tracking-wider"
                              >
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-ink/40 bg-white">
                          {section.table.rows.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className="hover:bg-white transition-colors"
                            >
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={cn(
                                    "px-4 py-3 text-slate-700",
                                    cIdx === 0 && "font-semibold text-slate-900"
                                  )}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {alsoReadNode}
                </Fragment>
                  );
                });
              })()}
            </div>

            {/* Optional Useful FAQs (only rendered when defined for AEO value) */}
            {article.faqs && article.faqs.length > 0 && (
              <section
                id="frequently-asked-questions"
                aria-labelledby="faq-heading"
                className="mt-10 scroll-mt-24 border-2 border-ink bg-slate-50/60 p-6"
              >
                <h2
                  id="faq-heading"
                  className="text-xl font-extrabold text-slate-950"
                >
                  Frequently Asked Questions
                </h2>
                <dl className="mt-4 divide-y divide-ink/40">
                  {article.faqs.map((faq, idx) => (
                    <div key={idx} className="py-4 first:pt-1 last:pb-0">
                      <dt className="text-base font-bold text-slate-900">
                        {faq.question}
                      </dt>
                      <dd className="mt-1.5 text-sm leading-relaxed text-slate-700">
                        {faq.answer}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {/* 17. Sources & References */}
            <section
              id="sources-and-references"
              aria-labelledby="sources-heading"
              className="mt-10 scroll-mt-24 border-t border-ink/40 pt-7"
            >
              <h2
                id="sources-heading"
                className="text-base font-extrabold uppercase tracking-wider text-slate-900"
              >
                Sources &amp; References
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                {article.sources.map((src) => (
                  <li key={src.url}>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-slate-700 hover:text-crimson transition-colors"
                    >
                      <span className="font-semibold">{src.title}</span>
                      <span className="text-slate-400">— {src.publisher}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>

            {/* 18. Author Biography */}
            <section
              aria-label="About the author"
              className="mt-10 border-2 border-ink bg-slate-50 p-6 flex flex-col sm:flex-row items-start gap-5"
            >
              <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-full ring-2 ring-white shadow-sm shrink-0 bg-slate-200 text-xl font-bold text-slate-600">
                {author.avatar ? <Image src={author.avatar} alt={author.name} fill sizes="64px" className="object-cover" /> : author.name.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Written By
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <Link
                    href={authorHref}
                    data-analytics-event="author_click"
                    data-analytics-author-id={author.id}
                    data-analytics-author-slug={resolvedAuthorSlug}
                    data-analytics-author-name={author.name}
                    data-analytics-article-id={resolvedArticleId}
                    data-analytics-article-slug={article.slug}
                    data-analytics-link-location="article_bio"
                    className="text-lg font-extrabold text-slate-900 hover:text-crimson"
                  >
                    {author.name}
                  </Link>
                  <span className="text-xs text-slate-500">
                    · {author.role} · {author.location}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {author.bio}
                </p>
              </div>
            </section>
            <div id="article-content-end" aria-hidden="true" />
            </div>
          </div>

          {/* Right sidebar: ad, You May Like, sticky ad */}
          <aside className="print:hidden" aria-label="More from Klientyora">
            <AdSlot
              slot={AD_SLOTS.articleSidebarTop}
              minHeight={250}
              fallback={
                editorsPick && (
                  <EditorsPick
                    article={editorsPick}
                    sourceArticleId={resolvedArticleId}
                    sourceArticleSlug={article.slug}
                  />
                )
              }
            />

            <section aria-labelledby="you-may-like-heading" className="mt-8">
              <h2
                id="you-may-like-heading"
                className="border-b border-dotted border-ink/60 pb-2 text-[17px] font-extrabold uppercase tracking-[0.02em] text-ink"
              >
                You May Like
              </h2>
              <ol>
                {youMayLike.map((item, i) => (
                  <li
                    key={item.slug}
                    className={cn("py-4", i < youMayLike.length - 1 && "border-b border-dotted border-ink/40")}
                  >
                    <Link
                      href={`/articles/${item.slug}`}
                      data-analytics-event="related_article_click"
                      data-analytics-source-article-id={resolvedArticleId}
                      data-analytics-source-article-slug={article.slug}
                      data-analytics-target-slug={item.slug}
                      data-analytics-target-category-slug={item.categorySlug}
                      data-analytics-target-type="article"
                      data-analytics-link-location="you_may_like"
                      data-analytics-position={String(i + 1)}
                      className="group block"
                    >
                      {i === 0 && (
                        <div className="relative mb-3 aspect-[16/9] overflow-hidden border-2 border-ink bg-slate-900">
                          <Image
                            src={item.image}
                            alt={item.imageAlt}
                            fill
                            sizes="336px"
                            className="object-cover"
                          />
                        </div>
                      )}
                      <span
                        className={cn(
                          headlineSerif.className,
                          "block text-[17px] font-bold leading-[1.3] text-ink group-hover:underline"
                        )}
                      >
                        {item.title}
                      </span>
                      <span className="mt-1 block text-[12px] text-slate-500">
                        {item.displayDate} · {item.readingTime}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>

            <AdSlot
              slot={AD_SLOTS.articleSidebarSticky}
              minHeight={600}
              className="mt-8"
              fallback={
                moreToRead.length > 0 && (
                  <MoreToRead
                    articles={moreToRead}
                    sourceArticleId={resolvedArticleId}
                    sourceArticleSlug={article.slug}
                  />
                )
              }
            />

            {/* Latest News: 5 newest posts */}
            <section aria-labelledby="sidebar-latest-heading" className="mt-8">
              <h2
                id="sidebar-latest-heading"
                className="border-b-2 border-dotted border-ink/70 pb-2 text-[17px] font-extrabold uppercase tracking-[0.02em] text-ink"
              >
                {latestNews[0]?.displayDate.replace(/,\s*\d{4}$/, "")}: Latest News
              </h2>
              <ol>
                {latestNews.map((item, i) => (
                  <li
                    key={item.slug}
                    className={cn("py-3.5", i < latestNews.length - 1 && "border-b border-dotted border-ink/40")}
                  >
                    <Link
                      href={`/articles/${item.slug}`}
                      data-analytics-event="related_article_click"
                      data-analytics-source-article-id={resolvedArticleId}
                      data-analytics-source-article-slug={article.slug}
                      data-analytics-target-slug={item.slug}
                      data-analytics-target-category-slug={item.categorySlug}
                      data-analytics-target-type="article"
                      data-analytics-link-location="sidebar_latest"
                      data-analytics-position={String(i + 1)}
                      className="group flex items-start gap-3"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          headlineSerifItalic.className,
                          "w-12 shrink-0 text-[38px] font-bold leading-[0.9] text-ink"
                        )}
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span
                        className={cn(
                          bodySerif.className,
                          "text-[17px] leading-[1.3] text-ink group-hover:underline"
                        )}
                      >
                        {item.title}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>

            {/* Live Blog: most recently updated live blogs */}
            {liveBlogs.length > 0 && (
              <section aria-labelledby="sidebar-live-heading" className="mt-8">
                <h2
                  id="sidebar-live-heading"
                  className="flex items-center gap-2 border-b-2 border-dotted border-ink/70 pb-2 text-[17px] font-extrabold uppercase tracking-[0.02em] text-ink"
                >
                  <span className="relative flex h-5 w-5 items-center justify-center" aria-hidden="true">
                    <span className="absolute h-5 w-5 animate-ping rounded-full bg-[#D0021B]/25 motion-reduce:animate-none" />
                    <span className="relative h-2.5 w-2.5 rounded-full bg-[#D0021B]" />
                  </span>
                  Live Blog
                </h2>
                <ol className="relative ml-[5px] border-l border-dotted border-ink/50">
                  {liveBlogs.map((blog, i) => (
                    <li key={blog.slug} className="relative pl-5">
                      <span
                        aria-hidden="true"
                        className="absolute -left-[5px] top-[22px] h-2.5 w-2.5 rounded-full bg-[#D0021B]"
                      />
                      <Link
                        href={`/live/${blog.slug}`}
                        data-analytics-event="related_article_click"
                        data-analytics-source-article-id={resolvedArticleId}
                        data-analytics-source-article-slug={article.slug}
                        data-analytics-target-slug={blog.slug}
                        data-analytics-target-category-slug={blog.categorySlug}
                        data-analytics-target-type="live_blog"
                        data-analytics-link-location="sidebar_live_blog"
                        data-analytics-position={String(i + 1)}
                        className={cn(
                          "group block py-3.5",
                          i < liveBlogs.length - 1 && "border-b border-dotted border-ink/40"
                        )}
                      >
                        <span
                          className={cn(
                            bodySerif.className,
                            "block text-[17px] leading-[1.3] text-ink group-hover:underline"
                          )}
                        >
                          {blog.title}
                        </span>
                        <TimeAgo
                          iso={blog.lastUpdated}
                          className="mt-1 block text-[13px] text-slate-500"
                        />
                      </Link>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Bottom ad: the last item, so it can stay in view without covering anything */}
            <div className="mt-8 lg:sticky lg:top-24">
              <AdSlot
                slot={AD_SLOTS.articleSidebarBottom}
                minHeight={250}
                fallback={<NewsletterBox />}
              />
            </div>
          </aside>
        </div>
      </article>

      {/* 19. Related Articles */}
      <section
        aria-labelledby="related-articles-heading"
        className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8 border-t border-ink/40"
      >
        <h2
          id="related-articles-heading"
          className="text-2xl font-extrabold tracking-tight text-slate-900 mb-6"
        >
          Related Reading
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {relatedArticles.map((rel, i) => (
            <ArticleCard
              key={rel.slug}
              article={rel}
              tracking={{
                event: "related_article_click",
                linkLocation: "related_reading",
                sourceArticleId: resolvedArticleId,
                sourceArticleSlug: article.slug,
                resultPosition: i + 1,
              }}
            />
          ))}
        </div>
      </section>

      {/* 20. Newsletter Subscription */}
      <NewsletterBanner id={`newsletter-article-${article.slug}`} />
    </>
  );
}
