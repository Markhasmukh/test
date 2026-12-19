import Link from "next/link";
import type { Article } from "@/data/articles";
import { getArticlesByCategory } from "@/data/articles";
import { getAuthorById } from "@/data/authors";
import { EmptySection } from "@/components/shared/EmptySection";
import { CATEGORY_MAP, type CategoryDefinition, type CategorySlug } from "@/data/categories";
import { RuledHeading } from "@/components/shared/RuledHeading";
import { cardTitle, Meta, Subtopic, Thumb, toCardArticle } from "@/components/home/sectionParts";
import { AutoScrollRow, RotatingBento } from "@/components/home/AutoSections";
import { cn } from "@/lib/utils";
import { headlineSerif } from "@/lib/fonts";

/* ------------------------------------------------------------------ */
/* Shared bits                                                          */
/* ------------------------------------------------------------------ */

const WRAP = "mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8";

interface LayoutProps {
  category: CategoryDefinition;
  articles: Article[];
}

/* ------------------------------------------------------------------ */
/* 1. AI: big overlay feature + compact list                            */
/* ------------------------------------------------------------------ */

function FeatureListLayout({ category, articles }: LayoutProps) {
  const [lead, ...rest] = articles;
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <article className="group relative overflow-hidden rounded-2xl border-2 border-ink shadow-card lg:col-span-7">
        <Thumb article={lead} sizes="(max-width:1024px) 100vw, 700px" className="aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[400px]">
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
            <span
              className="inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white"
              style={{ backgroundColor: category.accentHex }}
            >
              {lead.subtopic}
            </span>
            <h3 className="mt-3 max-w-[560px] text-2xl sm:text-[28px] font-extrabold leading-tight !text-white">
              {cardTitle(lead.title)}
            </h3>
            <Meta article={lead} className="mt-4 text-white/60" />
          </div>
        </Thumb>
      </article>

      <div className="flex flex-col divide-y-[1.5px] divide-ink/70 lg:col-span-5">
        {rest.map((a) => (
          <article key={a.slug} className="group flex gap-4 py-4 first:pt-0 last:pb-0">
            <Thumb article={a} sizes="160px" className="aspect-[4/3] w-[140px] shrink-0 rounded-xl border-2 border-ink" />
            <div className="min-w-0">
              <Subtopic article={a} color={category.accentHex} />
              <h3 className="mt-1 text-[16px] font-extrabold leading-snug text-slate-950 transition-colors group-hover:text-crimson">
                <Link href={`/articles/${a.slug}`}>{cardTitle(a.title)}</Link>
              </h3>
              <Meta article={a} className="mt-2" />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Development: lead story left, 2x2 grid right, dotted dividers     */
/* ------------------------------------------------------------------ */

function DevSmallStory({ article, last }: { article: Article; last: boolean }) {
  return (
    <article
      className={cn(
        "group border-dotted border-ink/45",
        last ? "pt-5" : "border-b pb-5"
      )}
    >
      <Thumb
        article={article}
        sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 300px"
        className="aspect-[16/9] rounded-lg border-2 border-ink"
      />
      <h3
        className={cn(
          headlineSerif.className,
          "mt-3 text-[19px] font-bold leading-[1.3] text-ink"
        )}
      >
        <Link
          href={`/articles/${article.slug}`}
          className="decoration-1 underline-offset-[3px] hover:underline"
        >
          {cardTitle(article.title)}
        </Link>
      </h3>
    </article>
  );
}

function DevLeadLayout({ articles }: LayoutProps) {
  const [lead, ...rest] = articles;
  // Reading order is row by row: top row = rest[0], rest[1]; bottom = rest[2], rest[3].
  const columns = [
    [rest[0], rest[2]].filter(Boolean),
    [rest[1], rest[3]].filter(Boolean),
  ];
  return (
    <div className="grid grid-cols-1 gap-y-6 sm:grid-cols-2 lg:grid-cols-[1.25fr_1fr_1fr]">
      <article className="group sm:col-span-2 lg:col-span-1 lg:pr-7">
        <Thumb
          article={lead}
          sizes="(max-width:1024px) 100vw, 520px"
          className="aspect-[16/10] rounded-lg border-2 border-ink"
        />
        <h3
          className={cn(
            headlineSerif.className,
            "mt-4 text-[26px] font-bold leading-[1.25] text-ink sm:text-[30px]"
          )}
        >
          <Link
            href={`/articles/${lead.slug}`}
            className="decoration-2 underline-offset-4 hover:underline"
          >
            {cardTitle(lead.title)}
          </Link>
        </h3>
        <Meta article={lead} className="mt-3" />
      </article>

      {columns.map((col, c) => (
        <div
          key={c}
          className={cn(
            "border-dotted border-ink/45 lg:border-l lg:px-6",
            // phone: line between the two stacked columns; tablet: 2 columns
            c === 0 && "border-b pb-5 sm:border-b-0 sm:pb-0 sm:pr-6",
            c === 1 && "sm:border-l sm:pl-6 lg:pr-0"
          )}
        >
          {col.map((a, i) => (
            <DevSmallStory key={a.slug} article={a} last={i === col.length - 1} />
          ))}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Open Source: numbered magazine 2x2                                */
/* ------------------------------------------------------------------ */

function NumberedLayout({ category, articles }: LayoutProps) {
  return (
    <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2">
      {articles.map((a, i) => (
        <article key={a.slug} className="group flex items-start gap-5 border-t-2 pt-5" style={{ borderColor: category.accentHex }}>
          <span
            className="shrink-0 text-[54px] font-black leading-[0.85] tracking-tighter"
            style={{ color: category.accentHex, opacity: 0.22 }}
            aria-hidden="true"
          >
            {String(i + 1).padStart(2, "0")}
          </span>
          <div className="min-w-0 flex-1">
            <Subtopic article={a} color={category.accentHex} />
            <h3 className="mt-1 text-[18px] font-extrabold leading-snug text-slate-950 transition-colors group-hover:text-crimson">
              <Link href={`/articles/${a.slug}`}>{cardTitle(a.title)}</Link>
            </h3>
            <Meta article={a} className="mt-2.5" />
          </div>
          <Thumb article={a} sizes="130px" className="hidden aspect-square w-[110px] shrink-0 rounded-xl border-2 border-ink sm:block" />
        </article>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Startups: bento mosaic, posts rotate (see AutoSections)                                            */
/* ------------------------------------------------------------------ */

function BentoLayout({ category, articles }: LayoutProps) {
  return <RotatingBento accentHex={category.accentHex} articles={articles.map(toCardArticle)} />;
}

/* ------------------------------------------------------------------ */
/* 5. Security: newspaper columns around a centre feature               */
/* ------------------------------------------------------------------ */

function NewspaperLayout({ category, articles }: LayoutProps) {
  const [lead, a2, a3, a4] = articles;
  const side = (a: Article | undefined) =>
    a && (
      <article key={a.slug} className="group py-4 first:pt-0">
        <Subtopic article={a} color={category.accentHex} />
        <h3 className="mt-1 text-[17px] font-extrabold leading-snug text-slate-950">
          <Link href={`/articles/${a.slug}`} className="decoration-2 underline-offset-4 hover:underline">{cardTitle(a.title)}</Link>
        </h3>
        <Meta article={a} className="mt-2" />
      </article>
    );
  const author = getAuthorById(lead.authorId);
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-0">
      <div className="divide-y-[1.5px] divide-ink/70 lg:col-span-3 lg:pr-6">{side(a2)}</div>
      <article className="group order-first lg:order-none lg:col-span-6 lg:border-x-2 lg:border-ink lg:px-6">
        <Thumb article={lead} sizes="(max-width:1024px) 100vw, 600px" className="aspect-[16/9] rounded-lg border-2 border-ink" />
        <div className="mt-4">
          <Subtopic article={lead} color={category.accentHex} />
          <h3 className="mt-1 text-2xl font-extrabold leading-tight text-slate-950">
            <Link href={`/articles/${lead.slug}`} className="decoration-2 underline-offset-4 hover:underline">
              {cardTitle(lead.title)}
            </Link>
          </h3>
          <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>
              By <span className="font-semibold text-slate-800">{lead.authorName ?? author.name}</span>
            </span>
            <span aria-hidden="true" className="opacity-50">•</span>
            <time dateTime={lead.publishedAt}>{lead.displayDate}</time>
            <span aria-hidden="true" className="opacity-50">•</span>
            <span>{lead.readingTime}</span>
          </p>
        </div>
      </article>
      <div className="divide-y-[1.5px] divide-ink/70 lg:col-span-3 lg:pl-6">
        {side(a3)}
        {side(a4)}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Business: auto-scrolling tall cards (see AutoSections)                             */
/* ------------------------------------------------------------------ */

function PortraitLayout({ category, articles }: LayoutProps) {
  return <AutoScrollRow accentHex={category.accentHex} articles={articles.map(toCardArticle)} />;
}

/* ------------------------------------------------------------------ */
/* Section wrapper                                                      */
/* ------------------------------------------------------------------ */

const SECTIONS: Array<{
  slug: CategorySlug;
  title: string;
  Layout: (p: LayoutProps) => React.ReactNode;
  dark?: boolean;
  tint?: string;
  /** How many articles the section shows (default 4). */
  count?: number;
}> = [
  { slug: "artificial-intelligence", title: "Artificial Intelligence", Layout: FeatureListLayout },
  { slug: "software-development", title: "Development", Layout: DevLeadLayout, count: 5 },
  { slug: "open-source", title: "Open Source", Layout: NumberedLayout },
  { slug: "startups-saas", title: "Startups & SaaS", Layout: BentoLayout, tint: "#FFFFFF" },
  { slug: "cybersecurity", title: "Cybersecurity", Layout: NewspaperLayout },
  { slug: "digital-business", title: "Business", Layout: PortraitLayout, tint: "#FFFFFF" },
];

/** Renders the category sections; `from`/`to` pick a slice so other blocks can sit between them. */
export function CategorySections({ from = 0, to = SECTIONS.length, articleGroups }: { from?: number; to?: number; articleGroups?: Record<string, Article[]> }) {
  return (
    <>
      {SECTIONS.slice(from, to).map(({ slug, title, Layout, dark, tint, count = 4 }) => {
        const category = CATEGORY_MAP[slug];
        // With database content, a category with no articles stays empty: never mix in demo files.
        const articles = (articleGroups ? articleGroups[slug] ?? [] : getArticlesByCategory(slug)).slice(0, count);
        const headingId = `section-${slug}-heading`;

        const inner = (
          <>
            <RuledHeading
              id={headingId}
              title={title}
              color={dark ? "#F2C46D" : category.accentHex}
              href={`/category/${slug}`}
              hrefLabel={`More ${category.shortName}`}
              dark={dark}
              analyticsCategorySlug={category.slug}
              analyticsCategoryName={category.name}
              analyticsLinkLocation="home_section_more"
            />
            {articles.length > 0 ? (
              <Layout category={category} articles={articles} />
            ) : (
              <EmptySection dark={dark} message={`No ${category.shortName} articles yet. New stories will appear here.`} />
            )}
          </>
        );

        if (dark || tint) {
          return (
            <section key={slug} aria-labelledby={headingId} className={WRAP}>
              <div
                className={cn(
                  "rounded-3xl border-2 border-ink px-5 py-8 shadow-card sm:px-8 sm:py-10",
                  dark && "bg-ink"
                )}
                style={tint ? { backgroundColor: tint } : undefined}
              >
                {inner}
              </div>
            </section>
          );
        }

        return (
          <section key={slug} aria-labelledby={headingId} className={WRAP}>
            {inner}
          </section>
        );
      })}
    </>
  );
}
