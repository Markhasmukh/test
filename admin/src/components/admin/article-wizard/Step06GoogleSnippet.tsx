"use client";

import { useState } from "react";
import { Globe, Monitor, RotateCcw, Smartphone, Sparkles } from "lucide-react";
import { cn, formatDisplayDate, slugify, truncateText } from "@/lib/utils";
import type { ArticleDraftState } from "./wizardTypes";
import { WizardField } from "./WizardField";
import { wizardInputClass, wizardTextareaClass } from "./sharedStyles";

interface Step06Props {
  draft: ArticleDraftState;
  canonicalManuallyEdited: boolean;
  onUpdate: (patch: Partial<ArticleDraftState>) => void;
  onSetSlugManuallyEdited: (edited: boolean) => void;
  onSetCanonicalManuallyEdited: (edited: boolean) => void;
}

export function Step06GoogleSnippet({
  draft,
  canonicalManuallyEdited,
  onUpdate,
  onSetSlugManuallyEdited,
  onSetCanonicalManuallyEdited,
}: Step06Props) {
  const [serpViewport, setSerpViewport] = useState<"desktop" | "mobile">("desktop");

  const effectiveTitle =
    draft.seo.seoTitle.trim() || draft.title.trim() || "Untitled Article | Klientyora";
  const effectiveDescription =
    draft.seo.metaDescription.trim() ||
    draft.subtitle.trim() ||
    draft.excerpt.trim() ||
    "Enter a meta description to preview how this article appears in Google Search results.";
  const effectiveSlug = draft.slug || slugify(draft.title) || "article-slug";
  const defaultCanonical = `https://klientyora.com/articles/${effectiveSlug}`;
  const effectiveCanonical = draft.seo.canonicalUrl.trim() || defaultCanonical;

  const titleLen = draft.seo.seoTitle.trim().length;
  const descLen = draft.seo.metaDescription.trim().length;

  function handleSlugChange(raw: string) {
    onSetSlugManuallyEdited(true);
    const nextSlug = slugify(raw);
    const nextCanonical = canonicalManuallyEdited
      ? draft.seo.canonicalUrl
      : nextSlug
        ? `https://klientyora.com/articles/${nextSlug}`
        : "";
    onUpdate({
      slug: nextSlug,
      seo: {
        ...draft.seo,
        canonicalUrl: nextCanonical,
      },
    });
  }

  function syncCanonicalToSlug() {
    onSetCanonicalManuallyEdited(false);
    onUpdate({
      seo: {
        ...draft.seo,
        canonicalUrl: defaultCanonical,
      },
    });
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      {/* Left: Form Controls */}
      <div className="space-y-6 min-w-0">
        <section className="space-y-4">
          <h3 className="text-[15.5px] font-bold text-[#111C1B]">
            Search Result Metadata
          </h3>

          <WizardField
            label="SEO Title"
            htmlFor="wiz-seo-title"
            required
            rightLabel={
              <div className="flex items-center gap-3">
                {draft.title.trim() && draft.seo.seoTitle !== draft.title && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate({
                        seo: {
                          ...draft.seo,
                          seoTitle: `${draft.title.trim()} | Klientyora`,
                        },
                      })
                    }
                    className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#111C1B] hover:text-[#3D5251] hover:underline cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#B7821B]" />
                    Use H1
                  </button>
                )}
                <span
                  className={cn(
                    "text-[12.5px] font-bold tabular-nums",
                    titleLen === 0
                      ? "text-[#374847]"
                      : titleLen <= 65
                        ? "text-[#1E7A50]"
                        : "text-[#B91C1C]"
                  )}
                >
                  {titleLen} / 60 chars
                </span>
              </div>
            }
          >
            <input
              id="wiz-seo-title"
              type="text"
              value={draft.seo.seoTitle}
              onChange={(e) =>
                onUpdate({ seo: { ...draft.seo, seoTitle: e.target.value } })
              }
              placeholder={
                draft.title ? `${draft.title} | Klientyora` : "Enter SEO title..."
              }
              className={wizardInputClass}
            />
          </WizardField>

          <WizardField
            label="Meta Description"
            htmlFor="wiz-meta-desc"
            required
            rightLabel={
              <div className="flex items-center gap-3">
                {(draft.subtitle.trim() || draft.excerpt.trim()) && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate({
                        seo: {
                          ...draft.seo,
                          metaDescription: (
                            draft.excerpt || draft.subtitle
                          ).trim(),
                        },
                      })
                    }
                    className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#111C1B] hover:text-[#3D5251] hover:underline cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#B7821B]" />
                    Use Description
                  </button>
                )}
                <span
                  className={cn(
                    "text-[12.5px] font-bold tabular-nums",
                    descLen === 0
                      ? "text-[#374847]"
                      : descLen >= 70 && descLen <= 165
                        ? "text-[#1E7A50]"
                        : "text-[#9A6708]"
                  )}
                >
                  {descLen} / 160 chars
                </span>
              </div>
            }
          >
            <textarea
              id="wiz-meta-desc"
              rows={3}
              value={draft.seo.metaDescription}
              onChange={(e) =>
                onUpdate({
                  seo: { ...draft.seo, metaDescription: e.target.value },
                })
              }
              placeholder="Write a concise description for Google searchers..."
              className={wizardTextareaClass}
            />
          </WizardField>
        </section>

        <section className="border-t border-[#CBD8D6] pt-6 space-y-4">
          <h3 className="text-[15.5px] font-bold text-[#111C1B]">
            URL Slug &amp; Canonical URL
          </h3>

          <WizardField
            label="URL Slug (Linked to Step 02)"
            htmlFor="wiz-seo-slug"
            required
          >
            <div className="flex items-center overflow-hidden rounded-[10px] border border-[#A9BDBB] bg-white focus-within:border-[#3D5251] focus-within:ring-2 focus-within:ring-[#3D5251]/20">
              <span className="hidden sm:inline-flex h-10.5 items-center border-r border-[#CBD8D6] bg-[#F1F5F5] px-3.5 font-mono text-[13px] font-medium text-[#374847] shrink-0">
                /articles/
              </span>
              <input
                id="wiz-seo-slug"
                type="text"
                value={draft.slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                placeholder="article-url-slug"
                className="h-10.5 min-w-0 flex-1 bg-transparent px-3.5 font-mono text-[13.5px] font-semibold text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
              />
            </div>
          </WizardField>

          <WizardField
            label="Canonical URL"
            htmlFor="wiz-canonical-url"
            required
            rightLabel={
              draft.seo.canonicalUrl !== defaultCanonical && (
                <button
                  type="button"
                  onClick={syncCanonicalToSlug}
                  className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#111C1B] hover:text-[#3D5251] hover:underline cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Sync with slug
                </button>
              )
            }
          >
            <input
              id="wiz-canonical-url"
              type="url"
              value={draft.seo.canonicalUrl}
              onChange={(e) => {
                onSetCanonicalManuallyEdited(true);
                onUpdate({
                  seo: { ...draft.seo, canonicalUrl: e.target.value },
                });
              }}
              placeholder={defaultCanonical}
              className={cn(wizardInputClass, "font-mono text-[13px]")}
            />
          </WizardField>
        </section>
      </div>

      {/* Right: Live Google Search Snippet Preview */}
      <div className="min-w-0 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold uppercase tracking-wider text-[#111C1B]">
            Live Google Search Preview
          </h3>
          <div className="inline-flex rounded-[8px] border border-[#A9BDBB] bg-[#F1F5F5] p-0.5">
            <button
              type="button"
              onClick={() => setSerpViewport("desktop")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[12px] font-semibold cursor-pointer transition-colors",
                serpViewport === "desktop"
                  ? "bg-white text-[#111C1B] shadow-xs"
                  : "text-[#374847] hover:text-[#111C1B]"
              )}
            >
              <Monitor className="h-3.5 w-3.5" />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setSerpViewport("mobile")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[12px] font-semibold cursor-pointer transition-colors",
                serpViewport === "mobile"
                  ? "bg-white text-[#111C1B] shadow-xs"
                  : "text-[#374847] hover:text-[#111C1B]"
              )}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Mobile
            </button>
          </div>
        </div>

        <div className="rounded-[12px] border border-[#C2D2D0] bg-[#F1F5F5] p-4">
          <div
            className={cn(
              "rounded-[10px] border border-[#D4DCDF] bg-white p-4 shadow-xs transition-all",
              serpViewport === "mobile" ? "max-w-[360px] mx-auto" : "w-full"
            )}
          >
            {/* Google SERP Site Header */}
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#C2D2D0] bg-[#3D5251] text-[11px] font-black text-white">
                K<span className="text-[#D49E35]">.</span>
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-[#202124] leading-tight">
                  Klientyora
                </p>
                <p className="flex items-center gap-1 text-[12px] text-[#3C4043] min-w-0">
                  <Globe className="h-3 w-3 shrink-0 text-[#5F6368]" />
                  <span className="truncate">
                    {effectiveCanonical.replace(/^https?:\/\//, "").replace(/\//g, " › ")}
                  </span>
                </p>
              </div>
            </div>

            {/* SERP Title */}
            <h4 className="mt-2.5 text-[18px] font-normal leading-[1.3] text-[#1A0DAB] break-words">
              {truncateText(effectiveTitle, serpViewport === "mobile" ? 55 : 64)}
            </h4>

            {/* SERP Description */}
            <p className="mt-1 text-[13.5px] leading-[1.55] text-[#3C4043] break-words">
              <span className="text-[#5F6368]">
                {formatDisplayDate(draft.publishedAt)} —{" "}
              </span>
              {truncateText(
                effectiveDescription,
                serpViewport === "mobile" ? 135 : 160
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
