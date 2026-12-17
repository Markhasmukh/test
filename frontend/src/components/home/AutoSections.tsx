"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { cardTitle, Meta, Thumb, type CardArticle } from "@/components/home/sectionParts";
import { cn } from "@/lib/utils";

/** Time each arrangement stays before the Startups mosaic rotates, in ms. */
const ROTATE_MS = 5000;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/* ------------------------------------------------------------------ */
/* Startups: bento mosaic whose posts rotate through the tiles          */
/* ------------------------------------------------------------------ */

const BENTO_SPANS = [
  "md:col-span-2 md:row-span-2",
  "md:col-span-1 md:row-span-1",
  "md:col-span-1 md:row-span-1",
  "md:col-span-2 md:row-span-1",
];

export function RotatingBento({
  accentHex,
  articles,
}: {
  accentHex: string;
  articles: CardArticle[];
}) {
  const [offset, setOffset] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = articles.length;

  // Shift every post one tile along; the timer restarts after each change
  // (including a dot click) and stops while hovered or focused.
  useEffect(() => {
    if (paused || n < 2 || prefersReducedMotion()) return;
    const t = window.setTimeout(() => setOffset((o) => (o + 1) % n), ROTATE_MS);
    return () => window.clearTimeout(t);
  }, [offset, paused, n]);

  const ordered = articles.map((_, i) => articles[(i + offset) % n]);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
      }}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4 md:auto-rows-[220px]">
        {ordered.slice(0, 4).map((a, i) => {
          const big = i === 0;
          return (
            <article
              // New key per slot change, so each tile replays the fade-in.
              key={`${i}-${a.slug}`}
              className={cn(
                "group relative h-[240px] animate-tile-in overflow-hidden rounded-2xl border-2 border-ink shadow-card md:h-auto",
                BENTO_SPANS[i]
              )}
            >
              <Thumb
                article={a}
                sizes={big ? "(max-width:768px) 100vw, 640px" : "(max-width:768px) 100vw, 320px"}
                className="h-full w-full"
              >
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(to top, rgba(10,10,20,0.92), rgba(10,10,20,0.25) 60%, ${accentHex}33)`,
                  }}
                />
                <div className={cn("absolute inset-x-0 bottom-0", big ? "p-6 sm:p-7" : "p-4")}>
                  <span className="inline-flex items-center rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                    {a.subtopic}
                  </span>
                  <h3
                    className={cn(
                      "mt-2 font-extrabold leading-tight !text-white",
                      big ? "text-2xl sm:text-[30px] max-w-[520px]" : "text-[15px]"
                    )}
                  >
                    {cardTitle(a.title)}
                  </h3>
                  <Meta article={a} className="mt-2 text-white/60" />
                </div>
                <span
                  className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-white opacity-0 transition-opacity group-hover:opacity-100"
                  style={{ backgroundColor: accentHex }}
                >
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </Thumb>
            </article>
          );
        })}
      </div>

      {n > 1 && (
        <div className="mt-5 flex justify-center gap-2" role="tablist" aria-label="Choose lead startup story">
          {articles.map((a, i) => {
            const active = i === offset;
            return (
              <button
                key={a.slug}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Show "${a.title}" first`}
                onClick={() => setOffset(i)}
                className={cn(
                  "h-2 cursor-pointer rounded-full border-2 border-ink transition-all",
                  active ? "w-7 bg-ink" : "w-2 bg-transparent hover:bg-ink/40"
                )}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Business: tall cards sliding sideways in an endless loop             */
/* ------------------------------------------------------------------ */

export function AutoScrollRow({
  accentHex,
  articles,
}: {
  accentHex: string;
  articles: CardArticle[];
}) {
  // The list is drawn twice and slid by exactly half its width, so the loop
  // has no visible jump. The copy is hidden from screen readers and keyboard.
  const loop = [...articles, ...articles];
  return (
    <div className="group/row relative -mx-1 overflow-hidden px-1 py-2 motion-reduce:overflow-x-auto">
      <div
        className="flex w-max animate-marquee gap-5 group-hover/row:[animation-play-state:paused] group-focus-within/row:[animation-play-state:paused] motion-reduce:animate-none"
        style={{ animationDuration: `${articles.length * 9}s` }}
      >
        {loop.map((a, i) => {
          const copy = i >= articles.length;
          return (
            <article
              key={`${i}-${a.slug}`}
              aria-hidden={copy || undefined}
              className="group w-[260px] shrink-0 overflow-hidden rounded-2xl border-2 border-ink shadow-card sm:w-[290px]"
            >
              <Thumb
                article={a}
                sizes="290px"
                className="aspect-[3/4]"
                tabIndex={copy ? -1 : undefined}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                <div className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: accentHex }} />
                <div className="absolute inset-x-0 bottom-0 p-5">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: "#FCD34D" }}>
                    {a.subtopic}
                  </span>
                  <h3 className="mt-1.5 text-[18px] font-extrabold leading-snug !text-white">{cardTitle(a.title)}</h3>
                  <Meta article={a} className="mt-3 text-white/60" />
                </div>
              </Thumb>
            </article>
          );
        })}
      </div>
    </div>
  );
}
