"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Monitor,
  Save,
  Send,
  Smartphone,
} from "lucide-react";
import { ArticlePreviewCanvas } from "@/components/admin/ArticlePreview";
import type { AdminAuthor, AdminCategory } from "@/types/admin";
import { cn } from "@/lib/utils";
import {
  draftToPreviewArticle,
  validateArticleForPublish,
  type ArticleDraftState,
  type WizardStepNumber,
} from "./wizardTypes";
import { WizardField } from "./WizardField";
import {
  wizardGoldButtonClass,
  wizardInputClass,
  wizardPrimaryButtonClass,
  wizardSecondaryButtonClass,
  wizardSelectClass,
} from "./sharedStyles";

interface Step09Props {
  draft: ArticleDraftState;
  category?: AdminCategory;
  author?: AdminAuthor;
  onUpdate: (patch: Partial<ArticleDraftState>) => void;
  onJumpStep: (step: WizardStepNumber) => void;
  onSaveDraft: () => void;
  onPublishNow: () => void;
  onSchedulePublish: () => void;
}

export function Step09PreviewPublish({
  draft,
  category,
  author,
  onUpdate,
  onJumpStep,
  onSaveDraft,
  onPublishNow,
  onSchedulePublish,
}: Step09Props) {
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [scheduleOpen, setScheduleOpen] = useState(draft.status === "scheduled");

  const previewArticle = useMemo(
    () => draftToPreviewArticle(draft, category?.slug ?? "artificial-intelligence"),
    [draft, category?.slug]
  );

  const publishIssues = useMemo(() => validateArticleForPublish(draft), [draft]);
  const isReadyToPublish = publishIssues.length === 0;

  return (
    <div className="space-y-6">
      {/* 1. Pre-Publish Readiness Summary */}
      {isReadyToPublish ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#A3D9BE] bg-[#ECF8F1] px-4 py-3 text-[13.5px] text-[#14532D]">
          <div className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
            <span>
              All required article fields are complete. Review the public preview below before publishing.
            </span>
          </div>
          <span className="text-[12.5px] font-semibold tabular-nums">
            {draft.readingMinutes} min read · {draft.blocks.length} content blocks
          </span>
        </div>
      ) : (
        <div
          role="alert"
          className="rounded-[10px] border border-[#E5B8B3] bg-[#FDECEC] p-4 text-[#7F1D1D]"
        >
          <div className="flex items-center gap-2 text-[14px] font-bold">
            <AlertCircle className="h-4.5 w-4.5 shrink-0" />
            <span>
              Complete {publishIssues.length} required{" "}
              {publishIssues.length === 1 ? "item" : "items"} before publishing or scheduling
            </span>
          </div>
          <ul className="mt-2.5 space-y-2 text-[13px]">
            {publishIssues.map((issue) => (
              <li
                key={`${issue.step}-${issue.message}`}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <span>
                  <strong>{issue.stepTitle}:</strong> {issue.message}
                </span>
                <button
                  type="button"
                  onClick={() => onJumpStep(issue.step)}
                  className="rounded-[6px] border border-[#E5B8B3] bg-white px-2.5 py-1 text-[12px] font-bold text-[#991B1B] hover:bg-[#FFF5F4] cursor-pointer"
                >
                  Go to Step {String(issue.step).padStart(2, "0")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 2. Desktop / Mobile Public Klientyora Preview */}
      <section className="overflow-hidden rounded-[12px] border border-[#A9BDBB] bg-white">
        {/* Preview Chrome Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2B3B3A] bg-[#3D5251] px-4 py-2.5 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="rounded bg-[#D49E35] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#111C1B] shrink-0">
              Klientyora Public Preview
            </span>
            <span className="truncate font-mono text-[12.5px] font-medium text-white">
              https://klientyora.com/articles/{previewArticle.slug}
            </span>
          </div>

          <div className="inline-flex rounded-[8px] bg-[#2B3B3A] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              aria-pressed={viewport === "desktop"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer",
                viewport === "desktop"
                  ? "bg-white text-[#111C1B]"
                  : "text-white hover:bg-white/10"
              )}
            >
              <Monitor className="h-3.5 w-3.5" />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              aria-pressed={viewport === "mobile"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer",
                viewport === "mobile"
                  ? "bg-white text-[#111C1B]"
                  : "text-white hover:bg-white/10"
              )}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Mobile
            </button>
          </div>
        </div>

        {/* Rendered Public Article Frame */}
        <div className="max-h-[680px] overflow-y-auto overflow-x-hidden bg-[#E5ECEB] p-2.5 sm:p-3.5 admin-scrollbar">
          <div
            data-preview-viewport={viewport}
            className={cn(
              "mx-auto overflow-hidden bg-public-paper shadow-lg transition-[max-width] duration-200",
              viewport === "mobile"
                ? "max-w-[390px] rounded-[20px] border-[4px] border-[#243332]"
                : "w-full rounded-[6px] border border-public-ink/25"
            )}
          >
            {/* Public Klientyora Masthead */}
            <div className="flex items-center justify-between border-b-2 border-public-ink bg-public-paper px-5 py-3">
              <Image
                src="/images/klientyora-logo.png"
                alt="Klientyora"
                width={126}
                height={27}
                className="h-[21px] w-auto object-contain"
              />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                {category?.shortName || "Editorial"}
              </span>
            </div>

            <ArticlePreviewCanvas
              article={previewArticle}
              category={category}
              author={author}
              mobilePreview={viewport === "mobile"}
            />
          </div>
        </div>
      </section>

      {/* 3. Schedule Publication Controls (expandable) */}
      {scheduleOpen && (
        <section className="rounded-[12px] border border-[#A9BDBB] bg-[#F8FAFA] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-bold text-[#111C1B]">
                Schedule Publication Date &amp; Time
              </h3>
              <p className="mt-0.5 text-[13px] text-[#374847]">
                Choose when this article goes live on Klientyora.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setScheduleOpen(false)}
              className="text-[13px] font-semibold text-[#111C1B] hover:underline cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <WizardField label="Publish Date" htmlFor="pub-sched-date" required>
              <input
                id="pub-sched-date"
                type="date"
                value={draft.publishedAt}
                onChange={(e) => onUpdate({ publishedAt: e.target.value })}
                className={cn(wizardInputClass, "tabular-nums")}
              />
            </WizardField>

            <WizardField label="Publish Time" htmlFor="pub-sched-time" required>
              <input
                id="pub-sched-time"
                type="time"
                value={draft.publishTime}
                onChange={(e) => onUpdate({ publishTime: e.target.value })}
                className={cn(wizardInputClass, "tabular-nums")}
              />
            </WizardField>

            <WizardField label="Timezone" htmlFor="pub-sched-tz">
              <select
                id="pub-sched-tz"
                value={draft.timezone}
                onChange={(e) => onUpdate({ timezone: e.target.value })}
                className={wizardSelectClass}
              >
                {[
                  "UTC",
                  "America/New_York",
                  "Europe/London",
                  "Europe/Berlin",
                  "Asia/Kolkata",
                ].map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </WizardField>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!isReadyToPublish}
              onClick={onSchedulePublish}
              className={wizardPrimaryButtonClass}
            >
              <CalendarClock className="h-4 w-4 text-[#F4D078]" />
              Confirm Scheduled Publication
            </button>
          </div>
        </section>
      )}

      {/* 4. Publishing Actions */}
      <section className="border-t border-[#CBD8D6] pt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-[13px] font-medium text-[#374847]">
          Current status:{" "}
          <strong className="uppercase tracking-wider text-[#111C1B]">
            {draft.status.replace("_", " ")}
          </strong>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onSaveDraft}
            className={wizardSecondaryButtonClass}
          >
            <Save className="h-4 w-4 text-[#3D5251]" />
            Save as Draft
          </button>

          <button
            type="button"
            onClick={() => setScheduleOpen((v) => !v)}
            className={wizardPrimaryButtonClass}
          >
            <CalendarClock className="h-4 w-4 text-[#F4D078]" />
            Schedule Publication
          </button>

          <button
            type="button"
            disabled={!isReadyToPublish}
            onClick={onPublishNow}
            className={wizardGoldButtonClass}
          >
            <Send className="h-4 w-4" />
            {draft.status === "published" ? "Update Published Article" : "Publish Now"}
          </button>
        </div>
      </section>
    </div>
  );
}
