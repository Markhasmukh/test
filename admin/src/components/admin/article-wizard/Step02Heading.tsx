"use client";

import { RotateCcw } from "lucide-react";
import { slugify } from "@/lib/utils";
import type { ArticleDraftState } from "./wizardTypes";
import { WizardField } from "./WizardField";
import { wizardInputClass, wizardTextareaClass } from "./sharedStyles";

interface Step02Props {
  draft: ArticleDraftState;
  slugManuallyEdited: boolean;
  canonicalManuallyEdited: boolean;
  errors: Record<string, string>;
  onUpdate: (patch: Partial<ArticleDraftState>) => void;
  onSetSlugManuallyEdited: (edited: boolean) => void;
}

export function Step02Heading({
  draft,
  slugManuallyEdited,
  canonicalManuallyEdited,
  errors,
  onUpdate,
  onSetSlugManuallyEdited,
}: Step02Props) {
  const titleLen = draft.title.trim().length;
  const descLen = draft.subtitle.trim().length;

  function handleTitleChange(title: string) {
    const nextSlug = slugManuallyEdited ? draft.slug : slugify(title);
    const nextCanonical = canonicalManuallyEdited
      ? draft.seo.canonicalUrl
      : nextSlug
        ? `https://klientyora.com/articles/${nextSlug}`
        : "";

    onUpdate({
      title,
      slug: nextSlug,
      seo: {
        ...draft.seo,
        canonicalUrl: nextCanonical,
      },
    });
  }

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

  function resetSlugFromTitle() {
    onSetSlugManuallyEdited(false);
    const nextSlug = slugify(draft.title);
    onUpdate({
      slug: nextSlug,
      seo: {
        ...draft.seo,
        canonicalUrl: canonicalManuallyEdited
          ? draft.seo.canonicalUrl
          : nextSlug
            ? `https://klientyora.com/articles/${nextSlug}`
            : "",
      },
    });
  }

  return (
    <div className="space-y-6">
      <section className="space-y-5">
        <h3 className="text-[15.5px] font-bold text-[#111C1B]">
          Primary Headline &amp; URL Path
        </h3>

        {/* Article Title (H1) */}
        <WizardField
          label="Article Title (H1)"
          htmlFor="wiz-title"
          required
          error={errors.title}
          rightLabel={
            <span className="text-[12.5px] font-semibold text-[#374847] tabular-nums">
              {titleLen} chars
            </span>
          }
        >
          <input
            id="wiz-title"
            type="text"
            value={draft.title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="e.g. Why AI Agents Are Becoming the New Software Interface"
            className={wizardInputClass}
          />
        </WizardField>

        {/* URL Slug (auto-generated but editable) */}
        <WizardField
          label="URL Slug"
          htmlFor="wiz-slug"
          required
          error={errors.slug}
          rightLabel={
            slugManuallyEdited && draft.title.trim() ? (
              <button
                type="button"
                onClick={resetSlugFromTitle}
                className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#111C1B] hover:text-[#3D5251] hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Regenerate from Title
              </button>
            ) : (
              <span className="text-[12.5px] font-semibold text-[#374847]">
                {slugManuallyEdited ? "Custom slug" : "Auto-generated from H1"}
              </span>
            )
          }
        >
          <div className="flex items-center overflow-hidden rounded-[10px] border border-[#A9BDBB] bg-white focus-within:border-[#3D5251] focus-within:ring-2 focus-within:ring-[#3D5251]/20">
            <span className="hidden sm:inline-flex h-10.5 items-center border-r border-[#CBD8D6] bg-[#F1F5F5] px-3.5 font-mono text-[13px] font-medium text-[#374847] shrink-0">
              klientyora.com/articles/
            </span>
            <input
              id="wiz-slug"
              type="text"
              value={draft.slug}
              onChange={(e) => handleSlugChange(e.target.value)}
              placeholder="article-url-slug"
              className="h-10.5 min-w-0 flex-1 bg-transparent px-3.5 font-mono text-[13.5px] font-semibold text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
            />
          </div>
        </WizardField>
      </section>

      {/* Description & Alternate Title */}
      <section className="border-t border-[#CBD8D6] pt-6 space-y-5">
        <h3 className="text-[15.5px] font-bold text-[#111C1B]">
          Article Description &amp; Alternate Heading
        </h3>

        <WizardField
          label="Article Description"
          htmlFor="wiz-description"
          required
          error={errors.subtitle}
          rightLabel={
            <span className="text-[12.5px] font-semibold text-[#374847] tabular-nums">
              {descLen} chars
            </span>
          }
        >
          <textarea
            id="wiz-description"
            rows={3}
            value={draft.subtitle}
            onChange={(e) => onUpdate({ subtitle: e.target.value })}
            placeholder="Summarize the core story context and why it matters to readers..."
            className={wizardTextareaClass}
          />
        </WizardField>

        <WizardField
          label="Additional Heading / Alternate Title"
          htmlFor="wiz-alt-heading"
        >
          <input
            id="wiz-alt-heading"
            type="text"
            value={draft.editorialBrief.workingHeadline}
            onChange={(e) =>
              onUpdate({
                editorialBrief: {
                  ...draft.editorialBrief,
                  workingHeadline: e.target.value,
                },
              })
            }
            placeholder="Optional alternate or shorter headline for feeds & cross-promotions..."
            className={wizardInputClass}
          />
        </WizardField>
      </section>
    </div>
  );
}
