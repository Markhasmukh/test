"use client";

import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Eye,
  Save,
  Send,
  ShieldCheck,
} from "lucide-react";
import { FormField } from "@/components/admin/FormField";
import type { NormalizedAdminArticle } from "@/schemas/articleOptimization";
import { cn } from "@/lib/utils";
import type {
  AdminArticle,
  AdminAuthor,
  AdminCategory,
  ArticleAuditReport,
  ArticleStatus,
  EditorStageKey,
  OptimizationDiscipline,
} from "@/types/admin";
import { StageSectionCard, StatusPill, editorInputClass, editorSelectClass } from "./shared";

const DISCIPLINES: OptimizationDiscipline[] = [
  "SEO",
  "AEO",
  "GEO",
  "AIO",
  "LLMO",
  "SXO",
  "CRO",
  "SEM",
];

export function StageReviewPublish({
  article,
  author,
  category,
  audit,
  onPatchArticle,
  onToggleAck,
  onJumpStage,
  onOpenPreview,
  onSaveDraft,
  onOpenSchedule,
  onOpenPublishConfirm,
}: {
  article: NormalizedAdminArticle;
  author?: AdminAuthor;
  category?: AdminCategory;
  audit: ArticleAuditReport;
  onPatchArticle: (patch: Partial<AdminArticle>) => void;
  onToggleAck: (warningId: string) => void;
  onJumpStage: (stage: EditorStageKey, subTab?: string) => void;
  onOpenPreview: () => void;
  onSaveDraft: () => void;
  onOpenSchedule: () => void;
  onOpenPublishConfirm: () => void;
}) {
  const unacknowledgedCount = audit.publishWarnings.filter(
    (w) => !article.reviewAcknowledgements.includes(w.id)
  ).length;

  return (
    <div className="space-y-5">
      {/* Consolidated Readiness Header */}
      <section className="rounded-[20px] bg-[#3D5251] p-6 text-white shadow-[0_14px_34px_-12px_rgba(36,51,50,0.42)]">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#D49E35]" />
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F4D078]">
                Stage 06 · Final Pre-Publication Gate
              </span>
            </div>
            <h2 className="text-[20px] font-extrabold text-white">
              {article.title || "Untitled Editorial Story"}
            </h2>
            <p className="text-[12.5px] text-[#BFD0CE]">
              {category?.name ?? article.categorySlug} · By {author?.name ?? "Unassigned"} ·{" "}
              {audit.liveMetrics.wordCount} words ({audit.liveMetrics.readingMinutes} min read)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-[16px] bg-[#314342] px-4 py-2.5 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#BFD0CE]">
                Required Readiness
              </p>
              <p className="text-[22px] font-extrabold text-[#D49E35] tabular-nums">
                {audit.requiredReadyPct}%
              </p>
            </div>
            <div className="rounded-[16px] bg-[#314342] px-4 py-2.5 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#BFD0CE]">
                Technical Valid
              </p>
              <p className="text-[18px] font-bold text-white tabular-nums">
                {audit.technicalReadyPct}%
              </p>
            </div>
            <div className="rounded-[16px] bg-[#314342] px-4 py-2.5 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#BFD0CE]">
                Editorial Review
              </p>
              <p className="text-[18px] font-bold text-white tabular-nums">
                {audit.editorialReviewedPct}%
              </p>
            </div>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-[#A9C4C1]">
          Readiness tracks documented newsroom hygiene and schema criteria. Optional SEM, FAQs, and non-applicable CTA fields never block publication, and scores do not predict rankings or AI citations.
        </p>
      </section>

      {/* Blocking Errors if any */}
      {audit.blockingErrors.length > 0 && (
        <div
          role="alert"
          className="rounded-[18px] bg-[#FBECE9] p-4 text-[#B84739]"
        >
          <div className="flex items-center gap-2 font-bold text-[13.5px]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Fix Required Before Publishing</span>
          </div>
          <ul className="mt-2 list-disc pl-6 text-[12.5px] space-y-1">
            {audit.blockingErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* 8 Disciplines Scorecard Matrix */}
      <StageSectionCard
        badge="8-Discipline Review"
        title="Optimization Coverage Across SEO, AEO, GEO, AIO, LLMO, SXO, CRO & SEM"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {DISCIPLINES.map((disc) => {
            const card = audit.disciplines[disc];
            const firstItem = card.items[0];
            return (
              <div
                key={disc}
                className="flex flex-col justify-between rounded-[16px] bg-[#F5F8F8] p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-extrabold text-[#243332]">
                      {card.discipline}
                    </span>
                    <StatusPill status={card.status} />
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-[#6C7E7C]">
                    {card.fullName}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-dashed border-[#CEDCDA] pt-2.5 text-[11.5px]">
                  <span className="font-bold text-[#3D5251] tabular-nums">
                    {card.readinessPct === null
                      ? "N/A"
                      : `${card.readinessPct}% criteria`}
                  </span>
                  {firstItem && (
                    <button
                      type="button"
                      onClick={() =>
                        onJumpStage(firstItem.targetStage, firstItem.targetSubTab)
                      }
                      className="font-bold text-[#BA8726] hover:underline cursor-pointer"
                    >
                      Inspect →
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </StageSectionCard>

      {/* Advisory Warnings + Editor Explicit Acknowledgement */}
      <StageSectionCard
        badge="Advisory Warnings"
        badgeTone="gold"
        title={
          audit.publishWarnings.length === 0
            ? "All Required Technical & Editorial Checks Passed"
            : `${audit.publishWarnings.length} Required Review Item(s) Flagged`
        }
        subtitle="Editors can resolve items directly or explicitly acknowledge intentional editorial exceptions before publishing."
      >
        {audit.publishWarnings.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-[14px] bg-[#E5F2EE] px-4 py-3 text-[13px] font-semibold text-[#266B62]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Every required SEO, attribution, schema, and SXO baseline check passes.</span>
          </div>
        ) : (
          <ul className="divide-y divide-dashed divide-[#CEDCDA]">
            {audit.publishWarnings.map((w) => {
              const acked = article.reviewAcknowledgements.includes(w.id);
              return (
                <li
                  key={w.id}
                  className="flex flex-col gap-2 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertTriangle
                      className={cn(
                        "mt-0.5 h-4 w-4 shrink-0",
                        acked ? "text-[#266B62]" : "text-[#B84739]"
                      )}
                    />
                    <span
                      className={cn(
                        "text-[12.5px] font-medium",
                        acked ? "line-through text-[#6C7E7C]" : "text-[#243332]"
                      )}
                    >
                      {w.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                    <button
                      type="button"
                      onClick={() => onJumpStage(w.targetStage, w.targetSubTab)}
                      className="rounded-full bg-[#E3ECEB] px-3 py-1 text-[11px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleAck(w.id)}
                      className={cn(
                        "rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer transition-colors",
                        acked
                          ? "bg-[#E5F2EE] text-[#266B62]"
                          : "bg-[#FBF4E4] text-[#9A6F18] hover:bg-[#D49E35] hover:text-white"
                      )}
                    >
                      {acked ? "Acknowledged ✓" : "Acknowledge Exception"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </StageSectionCard>

      {/* Schedule & Release Controls */}
      <StageSectionCard
        badge="Release Settings"
        badgeTone="teal"
        title="Workflow Stage, Publication Schedule & Sign-Off"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Workflow Stage" htmlFor="rev-status">
            <select
              id="rev-status"
              value={article.status}
              onChange={(e) =>
                onPatchArticle({ status: e.target.value as ArticleStatus })
              }
              className={editorSelectClass}
            >
              <option value="draft">Draft</option>
              <option value="in_review">In Review</option>
              <option value="scheduled">Scheduled</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </FormField>

          <FormField label="Publish Date" htmlFor="rev-date">
            <input
              id="rev-date"
              type="date"
              value={article.publishedAt}
              onChange={(e) => onPatchArticle({ publishedAt: e.target.value })}
              className={cn(editorInputClass, "tabular-nums")}
            />
          </FormField>

          <FormField label="Time" htmlFor="rev-time">
            <input
              id="rev-time"
              type="time"
              value={article.publishTime}
              onChange={(e) => onPatchArticle({ publishTime: e.target.value })}
              className={cn(editorInputClass, "tabular-nums")}
            />
          </FormField>

          <FormField label="Timezone" htmlFor="rev-tz">
            <select
              id="rev-tz"
              value={article.timezone}
              onChange={(e) => onPatchArticle({ timezone: e.target.value })}
              className={editorSelectClass}
            >
              {["UTC", "America/New_York", "Europe/London", "Europe/Berlin", "Asia/Kolkata"].map(
                (tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                )
              )}
            </select>
          </FormField>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-[#CEDCDA] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onJumpStage("distribution_sem")}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#E3ECEB] px-4 text-[12px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to SEM
            </button>
            <button
              type="button"
              onClick={onOpenPreview}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#E3ECEB] px-4 text-[12px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-[#D49E35]" />
              Check Public Preview
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onSaveDraft}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#E3ECEB] px-4 text-[12px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              Save Draft
            </button>
            <button
              type="button"
              onClick={onOpenSchedule}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#3D5251] px-4 text-[12px] font-bold text-white hover:bg-[#314342] cursor-pointer"
            >
              <CalendarClock className="h-3.5 w-3.5 text-[#D49E35]" />
              Schedule
            </button>
            <button
              type="button"
              disabled={audit.blockingErrors.length > 0}
              onClick={onOpenPublishConfirm}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#BA8726] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              {article.status === "published"
                ? "Update Live Article"
                : unacknowledgedCount > 0
                  ? `Publish (${unacknowledgedCount} notes)`
                  : "Publish Article"}
            </button>
          </div>
        </div>
      </StageSectionCard>
    </div>
  );
}
