"use client";

import Image from "next/image";
import { Fragment, useEffect } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Monitor,
  Smartphone,
  X,
} from "lucide-react";
import { useState } from "react";
import type { AdminArticle, AdminAuthor, AdminCategory, ArticleBlock } from "@/types/admin";
import { editorialSerif } from "@/lib/fonts";
import { cn, formatDisplayDate } from "@/lib/utils";

/** Renders simple **bold**, *italic*, `code`, and [label](url) inline markers safely. */
function renderInlineText(text: string): React.ReactNode {
  const parts = text.split(
    /(\[[^\]]+\]\((?:https?:\/\/|\/)[^)\s]+\)|\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g
  );
  return parts.map((part, idx) => {
    const linkMatch = part.match(
      /^\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]+)\)$/
    );
    if (linkMatch) {
      const [, label, url] = linkMatch;
      return (
        <a
          key={idx}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#1D4ED8] underline decoration-1 underline-offset-2 hover:text-[#1E3A8A]"
        >
          {label}
        </a>
      );
    }
    if (part.startsWith("***") && part.endsWith("***") && part.length > 6) {
      return (
        <strong key={idx} className="font-bold italic text-slate-950">
          {part.slice(3, -3)}
        </strong>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-slate-950">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-black/5 px-1.5 py-0.5 font-mono text-[0.9em] text-slate-900"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function PreviewCodeBlock({
  language,
  filename,
  code,
}: {
  language: string;
  filename?: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="my-6 overflow-hidden border border-slate-800 bg-[#0B1120] text-slate-100 shadow-lg">
      <div className="flex items-center justify-between border-b border-slate-800 bg-[#0F172A] px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          <span className="bg-white/10 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-blue-300">
            {language || "text"}
          </span>
          {filename && <span className="font-mono text-slate-400">{filename}</span>}
        </div>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            } catch {
              setCopied(false);
            }
          }}
          className="inline-flex items-center gap-1.5 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/20 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderBlock(block: ArticleBlock, accentHex: string) {
  switch (block.type) {
    case "h2":
      return (
        <h2
          key={block.id}
          className="pt-4 text-2xl font-extrabold tracking-tight text-slate-950"
        >
          {block.text}
        </h2>
      );
    case "h3":
      return (
        <h3
          key={block.id}
          className="pt-2 text-lg font-bold tracking-tight text-slate-900"
        >
          {block.text}
        </h3>
      );
    case "paragraph":
      return (
        <p
          key={block.id}
          className="text-[16px] sm:text-[17px] leading-[1.75] text-slate-700"
        >
          {renderInlineText(block.text)}
        </p>
      );
    case "blockquote":
      return (
        <blockquote
          key={block.id}
          className="my-5 border-l-4 border-public-ink bg-white/80 px-5 py-4"
        >
          <p
            className={cn(
              editorialSerif.className,
              "text-[18px] italic leading-relaxed text-public-ink"
            )}
          >
            &ldquo;{renderInlineText(block.quote)}&rdquo;
          </p>
          {block.attribution && (
            <footer className="mt-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              — {block.attribution}
            </footer>
          )}
        </blockquote>
      );
    case "unorderedList":
      return (
        <ul
          key={block.id}
          className="my-3 space-y-2 pl-5 list-disc marker:text-slate-400 text-[15px] sm:text-[16px] leading-relaxed text-slate-700"
        >
          {block.items.map((item, idx) => (
            <li key={idx}>{renderInlineText(item)}</li>
          ))}
        </ul>
      );
    case "orderedList":
      return (
        <ol
          key={block.id}
          className="my-3 space-y-2 pl-5 list-decimal marker:font-semibold marker:text-slate-500 text-[15px] sm:text-[16px] leading-relaxed text-slate-700"
        >
          {block.items.map((item, idx) => (
            <li key={idx}>{renderInlineText(item)}</li>
          ))}
        </ol>
      );
    case "image":
      return (
        <figure key={block.id} className="my-6">
          <div className="relative aspect-[16/9] w-full overflow-hidden border-2 border-public-ink bg-slate-900">
            {block.src && (
              <Image
                src={block.src}
                alt={block.alt || "Article inline image"}
                fill
                sizes="820px"
                className="object-cover"
              />
            )}
          </div>
          {(block.caption || block.alt) && (
            <figcaption className="mt-2 text-[13px] text-slate-600">
              {block.caption || block.alt}
            </figcaption>
          )}
        </figure>
      );
    case "codeBlock":
      return (
        <PreviewCodeBlock
          key={block.id}
          language={block.language}
          filename={block.filename}
          code={block.code}
        />
      );
    case "table":
      return (
        <div
          key={block.id}
          className="my-6 overflow-x-auto border-2 border-public-ink shadow-[0_6px_14px_-8px_rgba(20,20,26,0.35)]"
        >
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-slate-900 text-white">
                {block.headers.map((header, idx) => (
                  <th
                    key={idx}
                    className="px-4 py-3 text-xs font-semibold uppercase tracking-wider"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-public-ink/30 bg-white">
              {block.rows.map((row, rIdx) => (
                <tr key={rIdx}>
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
      );
    case "callout":
      return (
        <aside
          key={block.id}
          className="my-6 border-l-4 bg-white p-5 text-sm leading-relaxed text-slate-700 shadow-sm"
          style={{ borderColor: accentHex }}
        >
          <p className="font-bold text-slate-900">{block.title}</p>
          <p className="mt-1.5">{renderInlineText(block.body)}</p>
        </aside>
      );
    case "expertCommentary":
      return (
        <blockquote
          key={block.id}
          className="my-6 border-l-4 bg-white px-5 py-4 shadow-xs"
          style={{ borderColor: accentHex }}
        >
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
            Expert Commentary
          </p>
          <p className={cn(editorialSerif.className, "mt-1.5 text-[17.5px] italic leading-relaxed text-public-ink")}>
            &ldquo;{block.quote}&rdquo;
          </p>
          <footer className="mt-2 text-xs font-semibold text-slate-600">
            — {block.expertName || "Attributed Expert"}
            {block.expertRole ? `, ${block.expertRole}` : ""}
            {block.affiliation ? ` (${block.affiliation})` : ""}
          </footer>
        </blockquote>
      );
    case "caseStudy":
      return (
        <aside
          key={block.id}
          className="my-6 border border-public-ink bg-white p-5 text-sm leading-relaxed text-slate-700 shadow-sm"
        >
          <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500">
            Case Study / Field Example
          </p>
          <p className="mt-1 text-base font-bold text-slate-950">{block.title}</p>
          <p className="mt-1.5">{block.context}</p>
          {block.outcome && (
            <p className="mt-2 font-semibold text-slate-900">
              Outcome: {block.outcome}
              {block.metrics ? ` · ${block.metrics}` : ""}
            </p>
          )}
        </aside>
      );
    case "alsoRead":
      return (
        <p
          key={block.id}
          className={cn(
            editorialSerif.className,
            "my-8 border-y border-public-ink/20 py-3.5 text-[17px] font-bold leading-snug text-public-ink"
          )}
        >
          <span className="text-[#B91C1C]">ALSO READ</span>
          <span className="mx-1.5 text-public-ink/60" aria-hidden="true">
            |
          </span>
          <span>
            {block.mode === "manual" && block.articleTitle
              ? block.articleTitle
              : "Auto-matched related story (live on website)"}
          </span>
        </p>
      );
  }
}

export function ArticlePreviewCanvas({
  article,
  category,
  author,
  mobilePreview = false,
}: {
  article: AdminArticle;
  category?: AdminCategory;
  author?: AdminAuthor;
  mobilePreview?: boolean;
}) {
  const accentHex = category?.accentHex ?? "#315BFF";

  return (
    <div
      className={cn(
        "bg-public-paper text-public-ink",
        mobilePreview ? "px-4 py-5" : "px-4 sm:px-8 py-8"
      )}
    >
      <article className="mx-auto max-w-[820px]">
        {/* Public-style Breadcrumb */}
        <p className="mb-4 text-xs font-medium text-slate-600">
          Home <span className="mx-1.5">/</span>
          <span className="font-semibold text-public-ink">
            {category?.name ?? article.categorySlug}
          </span>
          <span className="mx-1.5">/</span>
          <span className="text-slate-500">{article.title || "Untitled Article"}</span>
        </p>

        {/* Article Header */}
        <header className="border-b border-public-ink/30 pb-6">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className="inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide text-white shadow-sm"
              style={{ backgroundColor: accentHex }}
            >
              {category?.name ?? article.categorySlug}
            </span>
            {article.subtopic && (
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {article.subtopic}
              </span>
            )}
          </div>
          <h1
            className={cn(
              editorialSerif.className,
              "mt-4 font-bold leading-[1.14] tracking-[-0.015em] text-public-ink",
              mobilePreview ? "text-[26px]" : "text-[30px] sm:text-[42px]"
            )}
          >
            {article.title || "Untitled Article Headline"}
          </h1>
          {article.subtitle && (
            <p
              className={cn(
                editorialSerif.className,
                "mt-4 leading-[1.55] text-slate-600",
                mobilePreview ? "text-[16px]" : "text-[18px] sm:text-[20px]"
              )}
            >
              {article.subtitle}
            </p>
          )}
        </header>

        {/* Byline */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 text-[14px] text-public-ink">
          <div>
            <p>
              By:{" "}
              <span className="font-bold underline decoration-1 underline-offset-[3px]">
                {author?.name ?? "Klientyora Staff"}
              </span>
              {author?.role && (
                <span className="text-slate-500"> · {author.role}</span>
              )}
            </p>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-[13px]">
              <span className="font-bold">{article.readingMinutes} min read</span>
              <span className="text-slate-600">
                {formatDisplayDate(article.publishedAt)}
              </span>
            </p>
          </div>
        </div>

        {/* Featured Image */}
        {article.featuredImage && (
          <figure className="mt-5">
            <div className="relative aspect-[16/9] w-full overflow-hidden border-2 border-public-ink bg-slate-900">
              <Image
                src={article.featuredImage}
                alt={article.featuredImageAlt || article.title}
                fill
                sizes="820px"
                className="object-cover"
              />
            </div>
            {(article.featuredImageCaption || article.featuredImageAlt) && (
              <figcaption className="mt-2 text-[13px] text-slate-600">
                {article.featuredImageCaption || article.featuredImageAlt}
              </figcaption>
            )}
          </figure>
        )}

        {/* Direct Answer Summary */}
        {article.directAnswerSummary && article.directAnswerSummary.trim() && (
          <section className="my-6 border-l-4 border-[#3D5251] bg-white px-5 py-4 shadow-xs">
            <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#3D5251]">
              Direct Summary
            </p>
            <p className="mt-1.5 text-[15px] leading-relaxed text-slate-800">
              {article.directAnswerSummary}
            </p>
          </section>
        )}

        {/* Key Takeaways */}
        {article.keyTakeaways.filter((k) => k.trim()).length > 0 && (
          <section className="my-8 border border-public-ink bg-white p-6">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4" style={{ color: accentHex }} />
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                Key Takeaways
              </h2>
            </div>
            <ul className="mt-3.5 space-y-2.5">
              {article.keyTakeaways
                .filter((k) => k.trim())
                .map((point, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-800"
                  >
                    <CheckCircle2
                      className="mt-1 h-4 w-4 shrink-0"
                      style={{ color: accentHex }}
                    />
                    <span>{point}</span>
                  </li>
                ))}
            </ul>
          </section>
        )}

        {/* Body Blocks */}
        <div className="mt-6 space-y-4">
          {article.blocks.map((block) => renderBlock(block, accentHex))}
        </div>

        {/* FAQs */}
        {article.faqs.filter((f) => f.question.trim()).length > 0 && (
          <section className="mt-10 border-2 border-public-ink bg-white/80 p-6">
            <h2 className="text-xl font-extrabold text-slate-950">
              Frequently Asked Questions
            </h2>
            <dl className="mt-4 divide-y divide-public-ink/30">
              {article.faqs
                .filter((f) => f.question.trim())
                .map((faq) => (
                  <div key={faq.id} className="py-4 first:pt-1 last:pb-0">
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

        {/* Sources */}
        {article.sources.filter((s) => s.title.trim()).length > 0 && (
          <section className="mt-10 border-t border-public-ink/40 pt-7">
            <h2 className="text-base font-extrabold uppercase tracking-wider text-slate-900">
              Sources &amp; References
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {article.sources
                .filter((s) => s.title.trim())
                .map((src) => (
                  <li key={src.id}>
                    <span className="inline-flex items-center gap-1.5 text-slate-700">
                      <span className="font-semibold">{src.title}</span>
                      {src.publisher && (
                        <span className="text-slate-500">— {src.publisher}</span>
                      )}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </li>
                ))}
            </ul>
          </section>
        )}

        {/* Author Box */}
        {author && (
          <section
            className={cn(
              "mt-10 border-2 border-public-ink bg-slate-50 p-6 flex items-start gap-5",
              mobilePreview ? "flex-col" : "flex-col sm:flex-row"
            )}
          >
            <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-full ring-2 ring-white shadow-sm shrink-0 bg-slate-200 text-xl font-bold text-slate-600">
              {author.avatar ? (
                <Image
                  src={author.avatar}
                  alt={author.name}
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              ) : (
                author.name.slice(0, 1).toUpperCase()
              )}
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Written By
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <span className="text-lg font-extrabold text-slate-900">
                  {author.name}
                </span>
                <span className="text-xs text-slate-500">
                  · {author.role} · {author.location}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {author.bio}
              </p>
            </div>
          </section>
        )}
      </article>
    </div>
  );
}

export function ArticlePreviewModal({
  open,
  onClose,
  article,
  category,
  author,
}: {
  open: boolean;
  onClose: () => void;
  article: AdminArticle | null;
  category?: AdminCategory;
  author?: AdminAuthor;
}) {
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !article) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-navy/65 p-3 sm:p-6 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Klientyora Public Article Preview"
    >
      <div
        className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-border bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Preview Top Chrome */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-navy px-4 py-3 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <span className="rounded bg-cobalt px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              Public Preview
            </span>
            <span className="truncate font-mono text-[12px] text-slate-300">
              klientyora.com/articles/{article.slug || "draft-slug"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg bg-white/10 p-0.5">
              <button
                type="button"
                onClick={() => setViewport("desktop")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                  viewport === "desktop"
                    ? "bg-white text-navy"
                    : "text-slate-300 hover:text-white"
                )}
              >
                <Monitor className="h-3.5 w-3.5" />
                Desktop
              </button>
              <button
                type="button"
                onClick={() => setViewport("mobile")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                  viewport === "mobile"
                    ? "bg-white text-navy"
                    : "text-slate-300 hover:text-white"
                )}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Mobile
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close article preview"
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Klientyora Paper Preview */}
        <div className="flex-1 overflow-y-auto bg-slate-200/70 p-0 sm:p-5 admin-scrollbar">
          <div
            className={cn(
              "mx-auto overflow-hidden border border-public-ink/20 bg-public-paper shadow-xl transition-[max-width] duration-200",
              viewport === "mobile" ? "max-w-[390px]" : "max-w-[960px]"
            )}
          >
            {/* Simulated Public Masthead */}
            <div className="flex items-center justify-between border-b-2 border-public-ink bg-public-paper px-5 py-3">
              <Image
                src="/images/klientyora-logo.png"
                alt="Klientyora"
                width={126}
                height={27}
                className="h-[22px] w-auto object-contain"
              />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Editorial Preview Mode
              </span>
            </div>
            <ArticlePreviewCanvas
              article={article}
              category={category}
              author={author}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
