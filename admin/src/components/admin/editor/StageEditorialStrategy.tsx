"use client";

import { ArrowRight, Compass, Lightbulb, Sparkles } from "lucide-react";
import { FormField } from "@/components/admin/FormField";
import {
  ARTICLE_TYPE_OPTIONS,
  SEARCH_INTENT_OPTIONS,
  type NormalizedAdminArticle,
} from "@/schemas/articleOptimization";
import { cn } from "@/lib/utils";
import type { ArticleEditorialBrief } from "@/types/admin";
import {
  ChipListInput,
  StageSectionCard,
  editorInputClass,
  editorTextareaClass,
} from "./shared";

export function StageEditorialStrategy({
  article,
  onChangeBrief,
  onSyncWorkingHeadline,
  onNextStage,
}: {
  article: NormalizedAdminArticle;
  onChangeBrief: (patch: Partial<ArticleEditorialBrief>) => void;
  onSyncWorkingHeadline: () => void;
  onNextStage: () => void;
}) {
  const brief = article.editorialBrief;

  return (
    <div className="space-y-5">
      {/* 1. Core Brief & Article Type */}
      <StageSectionCard
        badge="Stage 01 · Brief"
        title="Editorial Positioning & Search Demand"
        subtitle="Define why this article exists, who it serves, and what search or reader question it answers before drafting."
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <FormField
              label="Working Headline"
              htmlFor="brief-headline"
              className="flex-1"
            >
              <input
                id="brief-headline"
                type="text"
                value={brief.workingHeadline}
                onChange={(e) => onChangeBrief({ workingHeadline: e.target.value })}
                placeholder="Draft working headline to frame angle before polishing H1..."
                className={editorInputClass}
              />
            </FormField>
            <button
              type="button"
              onClick={onSyncWorkingHeadline}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#E3ECEB] px-4 text-[12px] font-bold text-[#3D5251] hover:bg-[#D49E35] hover:text-white transition-colors cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Copy to Article H1
            </button>
          </div>

          <div>
            <p className="mb-2 text-[12px] font-bold text-[#243332]">
              Article Type
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {ARTICLE_TYPE_OPTIONS.map((opt) => {
                const active = brief.articleType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeBrief({ articleType: opt.value })}
                    title={opt.hint}
                    className={cn(
                      "flex flex-col items-start rounded-[14px] px-3 py-2 text-left transition-all cursor-pointer",
                      active
                        ? "bg-[#3D5251] text-white shadow-xs"
                        : "bg-[#F5F8F8] text-[#243332] hover:bg-[#E3ECEB]"
                    )}
                  >
                    <span className="text-[12px] font-bold leading-tight">
                      {opt.label}
                    </span>
                    <span
                      className={cn(
                        "mt-0.5 text-[10px] leading-snug line-clamp-2",
                        active ? "text-[#BFD0CE]" : "text-[#6C7E7C]"
                      )}
                    >
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Primary Topic" htmlFor="brief-topic" required>
              <input
                id="brief-topic"
                type="text"
                value={brief.primaryTopic}
                onChange={(e) => onChangeBrief({ primaryTopic: e.target.value })}
                placeholder="e.g. Multi-Agent Tool Contracts"
                className={editorInputClass}
              />
            </FormField>

            <FormField
              label="Primary Keyword / Topic Query"
              htmlFor="brief-kw"
              hint="Guidance anchor only — no artificial density target is enforced."
            >
              <input
                id="brief-kw"
                type="text"
                value={brief.primaryKeyword}
                onChange={(e) => onChangeBrief({ primaryKeyword: e.target.value })}
                placeholder="e.g. ai agents software interface"
                className={editorInputClass}
              />
            </FormField>
          </div>

          <ChipListInput
            label="Secondary Keywords & Related Concepts"
            values={brief.secondaryKeywords}
            onChange={(secondaryKeywords) => onChangeBrief({ secondaryKeywords })}
            placeholder="Type related phrase and press Enter..."
            emptyLabel="Add supporting technical phrases or sub-queries covered organically in the piece."
          />
        </div>
      </StageSectionCard>

      {/* 2. Prominent Unique Value Proposition Card */}
      <section className="rounded-[20px] bg-[#FBF4E4] p-5 sm:p-6 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D49E35] text-white">
              <Lightbulb className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-[15px] font-bold text-[#243332]">
                Unique Value Proposition (Required for GEO &amp; Originality)
              </h2>
              <p className="text-[12px] text-[#7A6128]">
                What original engineering analysis, verified benchmark, or primary insight does this article contribute beyond existing search results?
              </p>
            </div>
          </div>
          <span
            className={cn(
              "rounded-full px-3 py-0.5 text-[10.5px] font-bold uppercase tracking-wider",
              brief.uniqueValueProposition.trim().length >= 25
                ? "bg-[#E5F2EE] text-[#266B62]"
                : "bg-white text-[#9A6F18]"
            )}
          >
            {brief.uniqueValueProposition.trim().length >= 25
              ? "Differentiated"
              : "Needs Angle"}
          </span>
        </div>

        <textarea
          rows={3}
          aria-label="Unique Value Proposition"
          value={brief.uniqueValueProposition}
          onChange={(e) => onChangeBrief({ uniqueValueProposition: e.target.value })}
          placeholder="Example: Documents three production failure modes observed in multi-agent permissioning alongside an executable TypeScript schema..."
          className="mt-3.5 w-full rounded-[16px] bg-white px-4 py-3 text-[13.5px] leading-relaxed text-[#243332] placeholder:text-[#8C7440]/65 focus:outline-none focus:ring-2 focus:ring-[#D49E35]/40"
        />

        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Unique Editorial Angle" htmlFor="brief-angle">
            <input
              id="brief-angle"
              type="text"
              value={brief.uniqueAngle}
              onChange={(e) => onChangeBrief({ uniqueAngle: e.target.value })}
              placeholder="Core thesis or narrative contrast..."
              className="h-10 w-full rounded-full bg-white px-4 text-[13px] text-[#243332] focus:outline-none"
            />
          </FormField>
          <FormField label="Reader Problem Solved" htmlFor="brief-problem">
            <input
              id="brief-problem"
              type="text"
              value={brief.readerProblem}
              onChange={(e) => onChangeBrief({ readerProblem: e.target.value })}
              placeholder="Specific engineering or strategic bottleneck..."
              className="h-10 w-full rounded-full bg-white px-4 text-[13px] text-[#243332] focus:outline-none"
            />
          </FormField>
        </div>
      </section>

      {/* 3. Intent, Audience & Research */}
      <StageSectionCard
        badge="Audience & Research"
        badgeTone="gold"
        title="Search Intent, Target Audience & Competitive Context"
        subtitle="Clarify who is reading, where geographic nuance applies, and supporting primary research."
      >
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-[12px] font-bold text-[#243332]">Search Intent</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SEARCH_INTENT_OPTIONS.map((opt) => {
                const active = brief.searchIntent === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeBrief({ searchIntent: opt.value })}
                    className={cn(
                      "rounded-[14px] p-3 text-left transition-all cursor-pointer",
                      active
                        ? "bg-[#3D5251] text-white"
                        : "bg-[#F5F8F8] text-[#243332] hover:bg-[#E3ECEB]"
                    )}
                  >
                    <p className="text-[12.5px] font-bold">{opt.label}</p>
                    <p
                      className={cn(
                        "mt-0.5 text-[11px]",
                        active ? "text-[#BFD0CE]" : "text-[#6C7E7C]"
                      )}
                    >
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Target Audience" htmlFor="brief-audience">
              <input
                id="brief-audience"
                type="text"
                value={brief.targetAudience}
                onChange={(e) => onChangeBrief({ targetAudience: e.target.value })}
                placeholder="e.g. Staff engineers, DevSecOps architects"
                className={editorInputClass}
              />
            </FormField>
            <FormField label="Target Geography (if relevant)" htmlFor="brief-geo">
              <input
                id="brief-geo"
                type="text"
                value={brief.targetGeography}
                onChange={(e) => onChangeBrief({ targetGeography: e.target.value })}
                placeholder="e.g. Global, EU AI Act jurisdictions, North America"
                className={editorInputClass}
              />
            </FormField>
            <FormField label="Content Objective" htmlFor="brief-objective">
              <input
                id="brief-objective"
                type="text"
                value={brief.contentObjective}
                onChange={(e) => onChangeBrief({ contentObjective: e.target.value })}
                placeholder="Goal of publication piece..."
                className={editorInputClass}
              />
            </FormField>
            <FormField label="Expected Reader Action" htmlFor="brief-action">
              <input
                id="brief-action"
                type="text"
                value={brief.expectedReaderAction}
                onChange={(e) => onChangeBrief({ expectedReaderAction: e.target.value })}
                placeholder="What should the reader be able to decide or build?"
                className={editorInputClass}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Search Demand & Research Notes" htmlFor="brief-demand">
              <textarea
                id="brief-demand"
                rows={3}
                value={brief.searchDemandNotes}
                onChange={(e) => onChangeBrief({ searchDemandNotes: e.target.value })}
                placeholder="Notes on reader questions, community threads, docs gaps..."
                className={editorTextareaClass}
              />
            </FormField>
            <FormField label="Supporting Research & Primary Notes" htmlFor="brief-research">
              <textarea
                id="brief-research"
                rows={3}
                value={brief.supportingResearch}
                onChange={(e) => onChangeBrief({ supportingResearch: e.target.value })}
                placeholder="RFC numbers, benchmark environments, interview takeaways..."
                className={editorTextareaClass}
              />
            </FormField>
          </div>

          <ChipListInput
            label="Competitor / Reference URLs"
            values={brief.competitorUrls}
            onChange={(competitorUrls) => onChangeBrief({ competitorUrls })}
            placeholder="https://... (existing docs or articles reviewed)"
            emptyLabel="Optional: track existing public articles you are differentiating from."
            chipTone="gold"
          />
        </div>
      </StageSectionCard>

      {/* Stage Footer CTA */}
      <div className="flex items-center justify-between rounded-[18px] bg-white px-5 py-4 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
        <div className="flex items-center gap-2 text-[12.5px] text-[#6C7E7C]">
          <Compass className="h-4 w-4 text-[#D49E35]" />
          <span>Brief persists with this article draft automatically.</span>
        </div>
        <button
          type="button"
          onClick={onNextStage}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#3D5251] px-5 text-[12px] font-bold uppercase tracking-wider text-white hover:bg-[#314342] cursor-pointer"
        >
          <span>Continue to Article Content</span>
          <ArrowRight className="h-4 w-4 text-[#D49E35]" />
        </button>
      </div>
    </div>
  );
}
