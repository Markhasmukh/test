"use client";

import { AuthorAvatar } from "@/components/admin/AuthorAvatar";
import type { AdminAuthor, AdminCategory, CategorySlug } from "@/types/admin";
import type { ArticleDraftState } from "./wizardTypes";
import { WizardField } from "./WizardField";
import { wizardSelectClass } from "./sharedStyles";

interface Step01Props {
  draft: ArticleDraftState;
  categories: AdminCategory[];
  authors: AdminAuthor[];
  errors: Record<string, string>;
  onUpdate: (patch: Partial<ArticleDraftState>) => void;
}

export function Step01SelectCategory({
  draft,
  categories,
  authors,
  errors,
  onUpdate,
}: Step01Props) {
  const selectedCategory = categories.find(
    (c) => c.slug === draft.categorySlug
  );
  const availableSubtopics = selectedCategory?.subtopics ?? [];
  const selectedAuthor = authors.find((a) => a.id === draft.authorId);

  function handleCategoryChange(nextSlug: CategorySlug | "") {
    if (!nextSlug) {
      onUpdate({ categorySlug: "", subtopic: "" });
      return;
    }
    const nextCat = categories.find((c) => c.slug === nextSlug);
    const keepSubtopic =
      nextCat && nextCat.subtopics.includes(draft.subtopic)
        ? draft.subtopic
        : "";
    onUpdate({
      categorySlug: nextSlug,
      subtopic: keepSubtopic,
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {/* 1. Category (Mandatory) */}
        <WizardField
          label="Category"
          htmlFor="wiz-category"
          required
          error={errors.categorySlug}
        >
          <select
            id="wiz-category"
            value={draft.categorySlug}
            onChange={(e) =>
              handleCategoryChange(e.target.value as CategorySlug | "")
            }
            className={wizardSelectClass}
          >
            <option value="">Select a category...</option>
            {categories.map((cat) => (
              <option key={cat.slug} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>
        </WizardField>

        {/* 2. Topic / Subtopic (Dependent & Mandatory) */}
        <WizardField
          label="Topic / Subtopic"
          htmlFor="wiz-subtopic"
          required
          error={errors.subtopic}
        >
          <select
            id="wiz-subtopic"
            value={draft.subtopic}
            disabled={!selectedCategory}
            onChange={(e) => onUpdate({ subtopic: e.target.value })}
            className={wizardSelectClass}
          >
            <option value="">
              {selectedCategory
                ? "Select a topic / subtopic..."
                : "Select a category first..."}
            </option>
            {availableSubtopics.map((topic) => (
              <option key={topic} value={topic}>
                {topic}
              </option>
            ))}
          </select>
        </WizardField>

        {/* 3. Author / Writer (Mandatory) */}
        <WizardField
          label="Author / Writer"
          htmlFor="wiz-author"
          required
          error={errors.authorId}
          className="md:col-span-2 xl:col-span-1"
        >
          <select
            id="wiz-author"
            value={draft.authorId}
            onChange={(e) => onUpdate({ authorId: e.target.value })}
            className={wizardSelectClass}
          >
            <option value="">Select an author / writer...</option>
            {authors.map((author) => (
              <option key={author.id} value={author.id}>
                {author.name} — {author.role}
              </option>
            ))}
          </select>
        </WizardField>
      </div>

      {/* Clean inline selection summary when any item is chosen */}
      {(selectedCategory || selectedAuthor) && (
        <div className="border-t border-[#CBD8D6] pt-5 grid grid-cols-1 gap-4 md:grid-cols-2 text-[13px]">
          {selectedCategory && (
            <div className="rounded-[10px] border border-[#C2D2D0] bg-[#F8FAFA] px-4 py-3">
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: selectedCategory.accentHex }}
                />
                <span className="font-bold text-[#111C1B]">
                  {selectedCategory.name}
                </span>
                {draft.subtopic && (
                  <span className="font-semibold text-[#374847]">
                    · {draft.subtopic}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[#374847] leading-snug">
                {selectedCategory.tagline}
              </p>
            </div>
          )}

          {selectedAuthor && (
            <div className="flex items-center gap-3 rounded-[10px] border border-[#C2D2D0] bg-[#F8FAFA] px-4 py-3">
              <AuthorAvatar
                name={selectedAuthor.name}
                avatar={selectedAuthor.avatar}
                size="sm"
              />
              <div className="min-w-0">
                <p className="font-bold text-[#111C1B] truncate">
                  {selectedAuthor.name}
                </p>
                <p className="text-[#374847] truncate">
                  {selectedAuthor.role}
                  {selectedAuthor.location ? ` · ${selectedAuthor.location}` : ""}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
