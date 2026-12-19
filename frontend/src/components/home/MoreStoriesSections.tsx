import Link from "next/link";
import type { Article } from "@/data/articles";
import { getAllArticles } from "@/data/articles";
import { getAuthorById } from "@/data/authors";
import { EmptySection } from "@/components/shared/EmptySection";
import { CATEGORIES, CATEGORY_MAP } from "@/data/categories";
import { RuledHeading } from "@/components/shared/RuledHeading";
import { cardTitle, dottedGridRules, Meta, Thumb } from "@/components/home/sectionParts";
import { bodySerif, headlineSerif } from "@/lib/fonts";
import { cn } from "@/lib/utils";

const WRAP = "mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8";

/**
 * Picks stories by taking turns through the categories, oldest first inside
 * each one, so the mix covers every topic and surfaces older pieces.
 */
function pickStoriesYouMayLike(limit: number): Article[] {
  const byCategory = CATEGORIES.map((c) =>
    getAllArticles()
      .filter((a) => a.categorySlug === c.slug)
      .reverse()
  );
  const picks: Article[] = [];
  for (let round = 0; picks.length < limit; round++) {
    let added = false;
    for (const list of byCategory) {
      if (list[round] && picks.length < limit) {
        picks.push(list[round]);
        added = true;
      }
    }
    if (!added) break;
  }
  return picks;
}

/* ------------------------------------------------------------------ */
/* Stories You May Like: 10 list rows (date | author, headline,         */
/* description | picture), dotted line between rows                     */
/* ------------------------------------------------------------------ */

export function StoriesYouMayLikeSection({ articles }: { articles?: Article[] } = {}) {
  const stories = articles?.slice(0, 10) ?? pickStoriesYouMayLike(10);
  if (stories.length === 0) {
    return (
      <section aria-labelledby="stories-you-may-like-heading" className={WRAP}>
        <RuledHeading id="stories-you-may-like-heading" title="Stories You May Like" />
        <EmptySection message="No stories yet. Recommendations will appear here." />
      </section>
    );
  }

  return (
    <section aria-labelledby="stories-you-may-like-heading" className={WRAP}>
      <RuledHeading id="stories-you-may-like-heading" title="Stories You May Like" />
      <ol>
        {stories.map((a, i) => {
          const author = getAuthorById(a.authorId);
          return (
            <li
              key={a.slug}
              className={i < stories.length - 1 ? "border-b border-dotted border-ink/50" : undefined}
            >
              <article className="group grid grid-cols-1 gap-x-8 gap-y-3 py-7 md:grid-cols-[110px_minmax(0,1fr)_minmax(0,320px)] lg:grid-cols-[130px_minmax(0,1fr)_380px]">
                {/* Date column: desktop/tablet only (phones show it beside the author) */}
                <time
                  dateTime={a.publishedAt}
                  className="hidden text-[12px] font-medium uppercase tracking-wide text-slate-500 md:block md:pt-0.5"
                >
                  {a.displayDate}
                </time>

                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-x-2 text-[13px] font-bold uppercase tracking-[0.04em] text-ink">
                    <time
                      dateTime={a.publishedAt}
                      className="text-[12px] font-medium tracking-wide text-slate-500 md:hidden"
                    >
                      {a.displayDate}
                    </time>
                    <span aria-hidden="true" className="text-slate-400 md:hidden">·</span>
                    <span>{a.authorName ?? author.name}</span>
                  </p>
                  <h3
                    className={cn(
                      headlineSerif.className,
                      "mt-2.5 text-[24px] font-bold leading-[1.25] tracking-[-0.01em] text-ink sm:text-[30px]"
                    )}
                  >
                    <Link
                      href={`/articles/${a.slug}`}
                      className="decoration-2 underline-offset-4 hover:underline"
                    >
                      {cardTitle(a.title)}
                    </Link>
                  </h3>
                  <p className={cn(bodySerif.className, "mt-3 text-[17px] leading-[1.6] text-slate-800")}>
                    {a.excerpt}
                  </p>
                </div>

                <Thumb
                  article={a}
                  sizes="(max-width:768px) 100vw, 380px"
                  className="order-first aspect-[16/9] rounded-lg border-2 border-ink md:order-none md:self-start"
                />
              </article>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Most Recent: newspaper front page. Newest post leads, the next 10     */
/* fill the Latest News sidebar, every older post fills the 3-col grid.  */
/* ------------------------------------------------------------------ */

/** How many posts the Latest News sidebar lists. */
const SIDEBAR_COUNT = 10;

function CategoryLabel({ article }: { article: Article }) {
  const cat = CATEGORY_MAP[article.categorySlug];
  return (
    <Link
      href={`/category/${cat.slug}`}
      className="text-[12px] font-bold uppercase tracking-[0.1em] text-crimson hover:underline"
    >
      {cat.shortName}
    </Link>
  );
}

function SerifHeadline({
  article,
  className,
}: {
  article: Article;
  className: string;
}) {
  return (
    <h3 className={cn(headlineSerif.className, "font-bold text-ink", className)}>
      <Link
        href={`/articles/${article.slug}`}
        className="decoration-1 underline-offset-[3px] hover:underline"
      >
        {cardTitle(article.title)}
      </Link>
    </h3>
  );
}

export function MostRecentSection({ articles }: { articles?: Article[] } = {}) {
  const posts = articles ?? getAllArticles();
  if (posts.length === 0) {
    return (
      <section aria-labelledby="most-recent-heading" className={WRAP}>
        <RuledHeading id="most-recent-heading" title="Most Recent" />
        <EmptySection message="No recent articles yet. New stories will appear here." />
      </section>
    );
  }

  const [lead, ...rest] = posts;
  const sidebar = rest.slice(0, SIDEBAR_COUNT);
  const grid = rest.slice(SIDEBAR_COUNT);

  return (
    <section aria-labelledby="most-recent-heading" className={WRAP}>
      <RuledHeading id="most-recent-heading" title="Most Recent" />

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-0">
        {/* Main column: lead story + headline grid */}
        <div className="min-w-0 lg:pr-8">
          <article className="grid grid-cols-1 gap-5 border-b border-dotted border-ink/45 pb-7 md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] md:gap-8">
            <div>
              <CategoryLabel article={lead} />
              <SerifHeadline
                article={lead}
                className="mt-2.5 text-[28px] leading-[1.22] sm:text-[34px]"
              />
              <Meta article={lead} className="mt-3" />
            </div>
            <Thumb
              article={lead}
              sizes="(max-width:768px) 100vw, 480px"
              className="order-first aspect-[16/9] rounded-lg border-2 border-ink md:order-none"
            />
          </article>

          {grid.length > 0 && (
            <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
              {grid.map((a, i) => {
                const rules = dottedGridRules(i, grid.length, 3);
                return (
                  <li key={a.slug} className={rules.column}>
                    <article className={cn("h-full py-6", rules.bottom)}>
                      <CategoryLabel article={a} />
                      <SerifHeadline
                        article={a}
                        className="mt-2 text-[19px] leading-[1.32]"
                      />
                    </article>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Sidebar: Latest News list */}
        <aside
          aria-labelledby="latest-news-heading"
          className="border-dotted border-ink/45 lg:border-l lg:pl-8"
        >
          <div className="lg:sticky lg:top-24">
            <h3
              id="latest-news-heading"
              className="border-b-2 border-ink pb-3 text-[22px] font-extrabold uppercase tracking-tight text-ink"
            >
              Latest News
            </h3>
            <ol>
              {sidebar.map((a, i) => (
                <li
                  key={a.slug}
                  className={cn("py-4", i < sidebar.length - 1 && "border-b border-ink/20")}
                >
                  <p className="flex items-center gap-2.5">
                    <time
                      dateTime={a.publishedAt}
                      className="text-[12px] font-medium uppercase tracking-wide text-slate-600"
                    >
                      {a.displayDate}
                    </time>
                    <CategoryLabel article={a} />
                  </p>
                  <SerifHeadline article={a} className="mt-1.5 text-[18px] leading-[1.35]" />
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </section>
  );
}
