"use client";

import { AlertCircle, CheckCircle2, ExternalLink, Plus, Trash2 } from "lucide-react";
import type { ArticleSource } from "@/types/admin";
import { isValidHttpUrl, type ArticleDraftState } from "./wizardTypes";
import { WizardField } from "./WizardField";
import {
  wizardInputClass,
  wizardSecondaryButtonClass,
  wizardTextareaClass,
} from "./sharedStyles";

interface Step05Props {
  draft: ArticleDraftState;
  onUpdate: (patch: Partial<ArticleDraftState>) => void;
}

export function Step05SummaryReferences({ draft, onUpdate }: Step05Props) {
  function addSource() {
    const next: ArticleSource = {
      id: `src-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`,
      title: "",
      publisher: "",
      url: "",
    };
    onUpdate({ sources: [...draft.sources, next] });
  }

  function updateSource(id: string, patch: Partial<ArticleSource>) {
    onUpdate({
      sources: draft.sources.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  }

  function removeSource(id: string) {
    onUpdate({
      sources: draft.sources.filter((s) => s.id !== id),
    });
  }

  return (
    <div className="space-y-6">
      <section className="space-y-5">
        <h3 className="text-[15.5px] font-bold text-[#111C1B]">
          Reader Summaries
        </h3>

        {/* Executive Reader Summary */}
        <WizardField
          label="Executive Reader Summary"
          htmlFor="wiz-exec-summary"
          required
          rightLabel={
            <span className="text-[12.5px] font-semibold text-[#374847] tabular-nums">
              {draft.excerpt.trim().length} chars
            </span>
          }
        >
          <textarea
            id="wiz-exec-summary"
            rows={3}
            value={draft.excerpt}
            onChange={(e) => onUpdate({ excerpt: e.target.value })}
            placeholder="Summarize the core insight for busy technical readers..."
            className={wizardTextareaClass}
          />
        </WizardField>

        {/* Direct Answer Summary */}
        <WizardField
          label="Direct Answer Summary"
          htmlFor="wiz-direct-answer"
          rightLabel={
            <span className="text-[12.5px] font-semibold text-[#374847] tabular-nums">
              {draft.directAnswerSummary.trim().length} chars
            </span>
          }
        >
          <textarea
            id="wiz-direct-answer"
            rows={3}
            value={draft.directAnswerSummary}
            onChange={(e) => onUpdate({ directAnswerSummary: e.target.value })}
            placeholder="Write a clear, self-contained direct answer to the article's central question..."
            className={wizardTextareaClass}
          />
        </WizardField>
      </section>

      {/* Sources & References */}
      <section className="border-t border-[#CBD8D6] pt-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[15.5px] font-bold text-[#111C1B]">
            Sources &amp; References ({draft.sources.length})
          </h3>
          <button
            type="button"
            onClick={addSource}
            className={wizardSecondaryButtonClass}
          >
            <Plus className="h-4 w-4 text-[#B7821B]" />
            Add Source
          </button>
        </div>

        {draft.sources.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-[#A9BDBB] bg-[#F8FAFA] px-5 py-6 text-center">
            <p className="text-[14px] font-semibold text-[#111C1B]">
              No sources or references added yet
            </p>
            <p className="mt-1 text-[13px] text-[#374847]">
              Click &ldquo;Add Source&rdquo; to attach authoritative URLs and source titles.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {draft.sources.map((src, idx) => {
              const hasUrl = src.url.trim().length > 0;
              const urlOk = hasUrl && isValidHttpUrl(src.url);

              return (
                <div
                  key={src.id}
                  className="rounded-[12px] border border-[#C2D2D0] bg-[#F8FAFA] p-4 space-y-3.5"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#CBD8D6] pb-2">
                    <span className="text-[13.5px] font-bold text-[#111C1B]">
                      Reference #{idx + 1}
                    </span>
                    <div className="flex items-center gap-3">
                      {urlOk && (
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#1E7A50] hover:underline"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Valid URL
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      {hasUrl && !urlOk && (
                        <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#B91C1C]">
                          <AlertCircle className="h-4 w-4" />
                          Enter https:// URL
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeSource(src.id)}
                        aria-label={`Remove reference ${idx + 1}`}
                        className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <WizardField
                      label="Source Title"
                      htmlFor={`src-title-${src.id}`}
                      required
                    >
                      <input
                        id={`src-title-${src.id}`}
                        type="text"
                        value={src.title}
                        onChange={(e) =>
                          updateSource(src.id, { title: e.target.value })
                        }
                        placeholder="e.g. Building Effective Agents"
                        className={wizardInputClass}
                      />
                    </WizardField>

                    <WizardField
                      label="Publisher / Organization"
                      htmlFor={`src-pub-${src.id}`}
                    >
                      <input
                        id={`src-pub-${src.id}`}
                        type="text"
                        value={src.publisher}
                        onChange={(e) =>
                          updateSource(src.id, { publisher: e.target.value })
                        }
                        placeholder="e.g. Anthropic Engineering"
                        className={wizardInputClass}
                      />
                    </WizardField>
                  </div>

                  <WizardField
                    label="Source URL"
                    htmlFor={`src-url-${src.id}`}
                    required
                  >
                    <input
                      id={`src-url-${src.id}`}
                      type="url"
                      value={src.url}
                      onChange={(e) =>
                        updateSource(src.id, { url: e.target.value })
                      }
                      placeholder="https://..."
                      className={`${wizardInputClass} font-mono text-[13px]`}
                    />
                  </WizardField>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
