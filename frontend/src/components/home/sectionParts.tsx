import Image from "next/image";
import Link from "next/link";
import type { Article } from "@/data/articles";
import { cn, truncateText } from "@/lib/utils";

/** Longest title a homepage card shows, in characters (cut at a word, with "…"). */
export const CARD_TITLE_MAX = 150;

export function cardTitle(title: string): string {
  return truncateText(title, CARD_TITLE_MAX);
}

/* Small building blocks shared by the homepage category sections. */

/** The article fields a homepage card needs (keeps client props small). */
export type CardArticle = Pick<
  Article,
  "slug" | "title" | "excerpt" | "subtopic" | "image" | "imageAlt" | "publishedAt" | "displayDate" | "readingTime"
>;

export function toCardArticle(a: Article): CardArticle {
  return {
    slug: a.slug,
    title: a.title,
    excerpt: a.excerpt,
    subtopic: a.subtopic,
    image: a.image,
    imageAlt: a.imageAlt,
    publishedAt: a.publishedAt,
    displayDate: a.displayDate,
    readingTime: a.readingTime,
  };
}

export function Meta({ article, className }: { article: CardArticle; className?: string }) {
  return (
    <p className={cn("flex items-center gap-2 text-xs text-slate-500", className)}>
      <time dateTime={article.publishedAt}>{article.displayDate}</time>
      <span aria-hidden="true" className="opacity-50">•</span>
      <span>{article.readingTime}</span>
    </p>
  );
}

export function Subtopic({ article, color }: { article: CardArticle; color: string }) {
  return (
    <span
      className="text-[11px] font-bold uppercase tracking-[0.14em]"
      style={{ color }}
    >
      {article.subtopic}
    </span>
  );
}

export function Thumb({
  article,
  sizes,
  className,
  children,
  tabIndex,
}: {
  article: CardArticle;
  sizes: string;
  tabIndex?: number;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Link
      href={`/articles/${article.slug}`}
      tabIndex={tabIndex}
      className={cn("relative block overflow-hidden bg-slate-900", className)}
    >
      <Image
        src={article.image}
        alt={article.imageAlt}
        fill
        sizes={sizes}
        className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
      />
      {children}
    </Link>
  );
}


/* Dotted newspaper grid rules ---------------------------------------- */

/** True when item `i` of `total` sits in the last row of a `cols`-wide grid. */
function inLastRow(i: number, total: number, cols: number) {
  return i >= total - (total % cols || cols);
}

/**
 * Dotted rules for a text grid that is 1 column on phones, 2 on `sm` and
 * `lgCols` on `lg`. `column` goes on the cell (line between columns, none
 * before the first); `bottom` goes on the inner block (line under each item
 * except the last row), so it stops short of the column lines.
 */
export function dottedGridRules(i: number, total: number, lgCols: 3 | 4) {
  const lgFirst = i % lgCols === 0;
  return {
    column: cn(
      "border-dotted border-ink/45 sm:pr-6",
      i % 2 === 0 ? "sm:border-l-0 sm:pl-0" : "sm:border-l sm:pl-6",
      lgFirst ? "lg:border-l-0 lg:pl-0" : "lg:border-l lg:pl-6"
    ),
    bottom: cn(
      "border-dotted border-ink/45",
      i === total - 1 ? "border-b-0" : "border-b",
      inLastRow(i, total, 2) ? "sm:border-b-0" : "sm:border-b",
      inLastRow(i, total, lgCols) ? "lg:border-b-0" : "lg:border-b"
    ),
  };
}
