"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Tag, Trash2, X } from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { cn, slugify } from "@/lib/utils";
import type { ArticleFaq } from "@/types/admin";
import type { ArticleDraftState } from "./wizardTypes";
import { WizardField } from "./WizardField";
import {
  wizardInputClass,
  wizardSecondaryButtonClass,
  wizardTextareaClass,
} from "./sharedStyles";

interface Step07Props {
  draft: ArticleDraftState;
  onUpdate: (patch: Partial<ArticleDraftState>) => void;
}

export function Step07TagsInfo({ draft, onUpdate }: Step07Props) {
  const { tags: allTags, createTag } = useAdminStore();
  const { showToast } = useToast();
  const [customTagInput, setCustomTagInput] = useState("");
  const [tagFilter, setTagFilter] = useState("");

  function toggleTagSlug(slug: string) {
    const exists = draft.tags.includes(slug);
    onUpdate({
      tags: exists
        ? draft.tags.filter((t) => t !== slug)
        : [...draft.tags, slug],
    });
  }

  async function handleAddCustomTag() {
    const name = customTagInput.trim();
    if (!name) return;
    const slug = slugify(name);
    if (!slug) return;
    const existing = allTags.find(
      (t) => t.slug === slug || t.name.toLowerCase() === name.toLowerCase()
    );
    try {
      const targetSlug = existing
        ? existing.slug
        : (
            await createTag({
              name,
              slug,
              description: `Editorial tag for ${name}.`,
            })
          ).slug;

      if (!draft.tags.includes(targetSlug)) {
        onUpdate({ tags: [...draft.tags, targetSlug] });
      }
      setCustomTagInput("");
    } catch (error) {
      showToast({
        title: "Could not create tag",
        description: error instanceof Error ? error.message : "Request failed.",
        variant: "error",
      });
    }
  }

  function updateTakeaway(index: number, value: string) {
    const next = [...draft.keyTakeaways];
    next[index] = value;
    onUpdate({ keyTakeaways: next });
  }

  function moveTakeaway(index: number, dir: "up" | "down") {
    const nextIdx = dir === "up" ? index - 1 : index + 1;
    if (nextIdx < 0 || nextIdx >= draft.keyTakeaways.length) return;
    const copy = [...draft.keyTakeaways];
    const [item] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, item);
    onUpdate({ keyTakeaways: copy });
  }

  function addFaq() {
    const item: ArticleFaq = {
      id: `faq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`,
      question: "",
      answer: "",
    };
    onUpdate({ faqs: [...draft.faqs, item] });
  }

  function updateFaq(id: string, patch: Partial<ArticleFaq>) {
    onUpdate({
      faqs: draft.faqs.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    });
  }

  function moveFaq(index: number, dir: "up" | "down") {
    const nextIdx = dir === "up" ? index - 1 : index + 1;
    if (nextIdx < 0 || nextIdx >= draft.faqs.length) return;
    const copy = [...draft.faqs];
    const [item] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, item);
    onUpdate({ faqs: copy });
  }

  const visibleCatalogTags = allTags.filter((t) => {
    if (!tagFilter.trim()) return true;
    const q = tagFilter.toLowerCase();
    return t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {/* 1. Article Tags */}
      <section className="space-y-3.5">
        <h3 className="text-[15.5px] font-bold text-[#111C1B]">
          Article Tags ({draft.tags.length} selected)
        </h3>

        {/* Selected Tags */}
        {draft.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {draft.tags.map((slug) => {
              const meta = allTags.find((t) => t.slug === slug);
              return (
                <span
                  key={slug}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#3D5251] px-3 py-1 text-[12.5px] font-semibold text-white"
                >
                  <Tag className="h-3.5 w-3.5 text-[#F4D078]" />
                  <span>{meta?.name ?? slug}</span>
                  <button
                    type="button"
                    onClick={() => toggleTagSlug(slug)}
                    aria-label={`Remove tag ${meta?.name ?? slug}`}
                    className="rounded-full p-0.5 hover:bg-white/20 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              );
            })}
          </div>
        )}

        {/* Filter & Create Custom Tag */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="search"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            placeholder="Filter existing tags..."
            aria-label="Filter existing tags"
            className={wizardInputClass}
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={customTagInput}
              onChange={(e) => setCustomTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddCustomTag();
                }
              }}
              placeholder="Or type a new tag name..."
              aria-label="New tag name"
              className={wizardInputClass}
            />
            <button
              type="button"
              onClick={handleAddCustomTag}
              className={wizardSecondaryButtonClass}
            >
              <Plus className="h-4 w-4 text-[#B7821B]" />
              Add
            </button>
          </div>
        </div>

        {/* Selectable Catalog Tags */}
        <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-[10px] border border-[#C2D2D0] bg-[#F8FAFA] p-3 admin-scrollbar">
          {visibleCatalogTags.map((tag) => {
            const active = draft.tags.includes(tag.slug);
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => toggleTagSlug(tag.slug)}
                title={tag.description}
                className={cn(
                  "rounded-full border px-3 py-1 text-[12.5px] font-semibold transition-colors cursor-pointer",
                  active
                    ? "border-[#3D5251] bg-[#3D5251] text-white"
                    : "border-[#A9BDBB] bg-white text-[#111C1B] hover:border-[#3D5251] hover:bg-[#EDF3F2]"
                )}
              >
                {tag.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Primary & Secondary Keywords */}
      <section className="border-t border-[#CBD8D6] pt-6 space-y-4">
        <h3 className="text-[15.5px] font-bold text-[#111C1B]">
          Target Keywords
        </h3>

        <WizardField
          label="Primary Keyword"
          htmlFor="wiz-primary-kw"
        >
          <input
            id="wiz-primary-kw"
            type="text"
            value={draft.editorialBrief.primaryKeyword}
            onChange={(e) =>
              onUpdate({
                editorialBrief: {
                  ...draft.editorialBrief,
                  primaryKeyword: e.target.value,
                },
              })
            }
            placeholder="e.g. ai agents software interface"
            className={wizardInputClass}
          />
        </WizardField>

        <SecondaryKeywordsInput
          values={draft.editorialBrief.secondaryKeywords}
          onChange={(secondaryKeywords) =>
            onUpdate({
              editorialBrief: { ...draft.editorialBrief, secondaryKeywords },
            })
          }
        />
      </section>

      {/* 3. Key Takeaways */}
      <section className="border-t border-[#CBD8D6] pt-6 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[15.5px] font-bold text-[#111C1B]">
            Key Takeaways
          </h3>
          <button
            type="button"
            onClick={() =>
              onUpdate({ keyTakeaways: [...draft.keyTakeaways, ""] })
            }
            className={wizardSecondaryButtonClass}
          >
            <Plus className="h-4 w-4 text-[#B7821B]" />
            Add Takeaway
          </button>
        </div>

        <div className="space-y-2.5">
          {draft.keyTakeaways.map((point, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="w-6 text-center text-[13px] font-bold text-[#111C1B] tabular-nums">
                {idx + 1}.
              </span>
              <input
                type="text"
                value={point}
                onChange={(e) => updateTakeaway(idx, e.target.value)}
                placeholder="Key insight or factual takeaway..."
                className={wizardInputClass}
              />
              <button
                type="button"
                onClick={() => moveTakeaway(idx, "up")}
                disabled={idx === 0}
                aria-label="Move takeaway up"
                className="rounded p-1.5 text-[#374847] hover:bg-[#EDF3F2] hover:text-[#111C1B] disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => moveTakeaway(idx, "down")}
                disabled={idx === draft.keyTakeaways.length - 1}
                aria-label="Move takeaway down"
                className="rounded p-1.5 text-[#374847] hover:bg-[#EDF3F2] hover:text-[#111C1B] disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdate({
                    keyTakeaways:
                      draft.keyTakeaways.length > 1
                        ? draft.keyTakeaways.filter((_, i) => i !== idx)
                        : [""],
                  })
                }
                aria-label="Remove takeaway"
                className="rounded p-1.5 text-[#374847] hover:text-[#B91C1C] cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Frequently Asked Questions (FAQ) */}
      <section className="border-t border-[#CBD8D6] pt-6 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[15.5px] font-bold text-[#111C1B]">
            Frequently Asked Questions (FAQ) ({draft.faqs.length})
          </h3>
          <button
            type="button"
            onClick={addFaq}
            className={wizardSecondaryButtonClass}
          >
            <Plus className="h-4 w-4 text-[#B7821B]" />
            Add FAQ
          </button>
        </div>

        {draft.faqs.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-[#A9BDBB] bg-[#F8FAFA] px-5 py-6 text-center text-[13px] font-medium text-[#374847]">
            No FAQ items yet. Add reader questions to strengthen article clarity and FAQ rich results.
          </div>
        ) : (
          <div className="space-y-3.5">
            {draft.faqs.map((faq, idx) => (
              <div
                key={faq.id}
                className="rounded-[12px] border border-[#C2D2D0] bg-[#F8FAFA] p-4 space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#CBD8D6] pb-2">
                  <span className="text-[13.5px] font-bold text-[#111C1B]">
                    FAQ #{idx + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveFaq(idx, "up")}
                      disabled={idx === 0}
                      aria-label="Move FAQ up"
                      className="rounded p-1 text-[#374847] hover:bg-white hover:text-[#111C1B] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveFaq(idx, "down")}
                      disabled={idx === draft.faqs.length - 1}
                      aria-label="Move FAQ down"
                      className="rounded p-1 text-[#374847] hover:bg-white hover:text-[#111C1B] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate({
                          faqs: draft.faqs.filter((f) => f.id !== faq.id),
                        })
                      }
                      aria-label={`Remove FAQ ${idx + 1}`}
                      className="rounded p-1 text-[#374847] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <WizardField label="Question" htmlFor={`faq-q-${faq.id}`}>
                  <input
                    id={`faq-q-${faq.id}`}
                    type="text"
                    value={faq.question}
                    onChange={(e) =>
                      updateFaq(faq.id, { question: e.target.value })
                    }
                    placeholder="e.g. How do teams enforce least-privilege access for AI agents?"
                    className={wizardInputClass}
                  />
                </WizardField>

                <WizardField label="Answer" htmlFor={`faq-a-${faq.id}`}>
                  <textarea
                    id={`faq-a-${faq.id}`}
                    rows={2}
                    value={faq.answer}
                    onChange={(e) =>
                      updateFaq(faq.id, { answer: e.target.value })
                    }
                    placeholder="Direct, verifiable answer..."
                    className={wizardTextareaClass}
                  />
                </WizardField>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SecondaryKeywordsInput({
  values,
  onChange,
}: {
  values: string[];
  onChange: (next: string[]) => void;
}) {
  const [input, setInput] = useState("");

  function commit() {
    const trimmed = input.trim();
    if (!trimmed) return;
    if (!values.includes(trimmed)) {
      onChange([...values, trimmed]);
    }
    setInput("");
  }

  return (
    <div className="space-y-2">
      <label
        htmlFor="wiz-secondary-kw"
        className="block text-[13.5px] font-semibold text-[#111C1B]"
      >
        Secondary Keywords
      </label>
      <div className="flex gap-2">
        <input
          id="wiz-secondary-kw"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            }
          }}
          placeholder="Type secondary keyword and press Enter..."
          className={cn(wizardInputClass, "flex-1")}
        />
        <button
          type="button"
          onClick={commit}
          className={wizardSecondaryButtonClass}
        >
          <Plus className="h-4 w-4 text-[#B7821B]" />
          Add
        </button>
      </div>
      {values.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-0.5">
          {values.map((val, idx) => (
            <span
              key={`${val}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#A9BDBB] bg-[#F1F5F5] px-3 py-1 text-[12.5px] font-semibold text-[#111C1B]"
            >
              <span>{val}</span>
              <button
                type="button"
                onClick={() => onChange(values.filter((_, i) => i !== idx))}
                aria-label={`Remove ${val}`}
                className="rounded-full p-0.5 text-[#374847] hover:text-[#111C1B] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
