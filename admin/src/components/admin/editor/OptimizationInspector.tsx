"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Info,
  Settings2,
  ShieldCheck,
  Star,
} from "lucide-react";
import { FormField } from "@/components/admin/FormField";
import type { NormalizedAdminArticle } from "@/schemas/articleOptimization";
import { cn } from "@/lib/utils";
import type {
  AdminArticle,
  AdminAuthor,
  AdminCategory,
  AdminTag,
  ArticleAuditReport,
  CategorySlug,
  EditorStageKey,
  OptimizationDiscipline,
} from "@/types/admin";
import { StatusPill, SwitchCard, editorInputClass, editorSelectClass } from "./shared";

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

export function OptimizationInspector({
  article,
  audit,
  categories,
  authors,
  allTags,
  onPatchArticle,
  onCategoryChange,
  onJumpToIssue,
}: {
  article: NormalizedAdminArticle;
  audit: ArticleAuditReport;
  categories: AdminCategory[];
  authors: AdminAuthor[];
  allTags: AdminTag[];
  onPatchArticle: (patch: Partial<AdminArticle>) => void;
  onCategoryChange: (slug: CategorySlug) => void;
  onJumpToIssue: (stage: EditorStageKey, subTab?: string) => void;
}) {
  const [inspectorMode, setInspectorMode] = useState<"scorecard" | "quick">("scorecard");
  const [expandedDiscipline, setExpandedDiscipline] = useState<OptimizationDiscipline | null>("SEO");
  const [tagDraft, setTagDraft] = useState("");

  function toggleTag(slug: string) {
    const exists = article.tags.includes(slug);
    onPatchArticle({
      tags: exists ? article.tags.filter((t) => t !== slug) : [...article.tags, slug],
    });
  }

  return (
    <aside aria-label="Optimization scorecard and article settings" className="min-w-0 space-y-4">
      <div className="xl:sticky xl:top-[128px] overflow-hidden rounded-[20px] bg-white shadow-[0_12px_32px_-12px_rgba(36,51,50,0.2)]">
        {/* Pine Header */}
        <div className="bg-[#3D5251] px-4 py-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#F4D078]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#D49E35]" />
              Optimization Inspector
            </span>
            <span className="rounded-full bg-[#D49E35] px-2.5 py-0.5 text-[11px] font-extrabold text-white tabular-nums">
              {audit.requiredReadyPct}% Ready
            </span>
          </div>

          {/* Evidence-Based Breakdown Bar */}
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#314342]">
            <div
              className="h-full rounded-full bg-[#D49E35] transition-all duration-300"
              style={{ width: `${Math.max(6, audit.requiredReadyPct)}%` }}
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[10.5px] font-semibold text-[#BFD0CE]">
            <span>Technical: {audit.technicalReadyPct}%</span>
            <span>Editorial: {audit.editorialReviewedPct}%</span>
            <span>Content: {audit.liveMetrics.contentCompletenessPct}%</span>
          </div>
        </div>

        {/* Mode Switch */}
        <div className="grid grid-cols-2 gap-1.5 border-b border-dashed border-[#CEDCDA] bg-[#F7FAFA] p-2">
          <button
            type="button"
            onClick={() => setInspectorMode("scorecard")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors",
              inspectorMode === "scorecard"
                ? "bg-[#3D5251] text-white"
                : "bg-[#E3ECEB] text-[#566A68] hover:text-[#243332]"
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#D49E35]" />
            Scorecard (8)
          </button>
          <button
            type="button"
            onClick={() => setInspectorMode("quick")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors",
              inspectorMode === "quick"
                ? "bg-[#3D5251] text-white"
                : "bg-[#E3ECEB] text-[#566A68] hover:text-[#243332]"
            )}
          >
            <Settings2 className="h-3.5 w-3.5 text-[#D49E35]" />
            Story Meta
          </button>
        </div>

        <div className="xl:max-h-[calc(100vh-295px)] xl:overflow-y-auto p-4 space-y-3 admin-scrollbar">
          {inspectorMode === "scorecard" ? (
            <>
              <div className="flex items-start gap-2 rounded-[14px] bg-[#F5F8F8] p-3 text-[11px] leading-snug text-[#566A68]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D49E35]" />
                <span>
                  Scores reflect documented technical and editorial criteria only—never a guarantee of rankings or AI citation.
                </span>
              </div>

              <div className="space-y-2">
                {DISCIPLINES.map((disc) => {
                  const card = audit.disciplines[disc];
                  const expanded = expandedDiscipline === disc;
                  return (
                    <div
                      key={disc}
                      className="overflow-hidden rounded-[16px] bg-[#F5F8F8]"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedDiscipline(expanded ? null : disc)
                        }
                        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[#E3ECEB]/70 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {expanded ? (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#3D5251]" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#6C7E7C]" />
                          )}
                          <span className="text-[12.5px] font-extrabold text-[#243332]">
                            {disc}
                          </span>
                          <span className="truncate text-[10.5px] text-[#6C7E7C]">
                            {card.readinessPct === null
                              ? "Optional"
                              : `${card.readinessPct}%`}
                          </span>
                        </div>
                        <StatusPill status={card.status} />
                      </button>

                      {expanded && (
                        <div className="border-t border-dashed border-[#CEDCDA] bg-white px-3.5 py-3 space-y-2.5">
                          <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#6C7E7C]">
                            {card.fullName}
                          </p>
                          {card.items.map((item) => (
                            <div
                              key={item.id}
                              className="rounded-[12px] bg-[#F5F8F8] p-2.5 space-y-1.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-[11.5px] font-bold text-[#243332] leading-snug">
                                  {item.label}
                                </p>
                                <span
                                  className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#566A68]"
                                >
                                  {item.category}
                                </span>
                              </div>
                              <p className="text-[10.5px] text-[#566A68]">
                                {item.whyItMatters}
                              </p>
                              <div className="flex items-center justify-between gap-2 pt-0.5 text-[10.5px]">
                                <span className="font-mono text-[#6C7E7C] truncate">
                                  {item.evidence}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onJumpToIssue(item.targetStage, item.targetSubTab)
                                  }
                                  className="shrink-0 font-bold text-[#BA8726] hover:underline cursor-pointer"
                                >
                                  {item.actionLabel} →
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-3.5">
              <FormField label="Category" htmlFor="insp-cat">
                <select
                  id="insp-cat"
                  value={article.categorySlug}
                  onChange={(e) => onCategoryChange(e.target.value as CategorySlug)}
                  className={editorSelectClass}
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Assigned Author" htmlFor="insp-author">
                <select
                  id="insp-author"
                  value={article.authorId}
                  onChange={(e) => onPatchArticle({ authorId: e.target.value })}
                  className={editorSelectClass}
                >
                  {authors.map((au) => (
                    <option key={au.id} value={au.id}>
                      {au.name} ({au.role})
                    </option>
                  ))}
                </select>
              </FormField>

              <div className="grid grid-cols-2 gap-2.5">
                <FormField label="Read Time (min)" htmlFor="insp-rt">
                  <input
                    id="insp-rt"
                    type="number"
                    min={1}
                    max={60}
                    value={article.readingMinutes}
                    onChange={(e) =>
                      onPatchArticle({
                        readingMinutes: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className={cn(editorInputClass, "tabular-nums")}
                  />
                </FormField>
                <FormField label="Last Updated" htmlFor="insp-upd">
                  <input
                    id="insp-upd"
                    type="date"
                    value={article.lastUpdatedAt}
                    onChange={(e) =>
                      onPatchArticle({ lastUpdatedAt: e.target.value })
                    }
                    className={cn(editorInputClass, "tabular-nums text-[12px]")}
                  />
                </FormField>
              </div>

              <div className="flex items-center gap-2 rounded-[14px] bg-[#FBF4E4] px-3.5 py-2.5">
                <Star className="h-4 w-4 text-[#D49E35] shrink-0" />
                <div className="flex-1 min-w-0">
                  <SwitchCard
                    label="Featured Spotlight"
                    description="Eligible for homepage hero"
                    checked={article.featured}
                    onChange={(featured) => onPatchArticle({ featured })}
                  />
                </div>
              </div>

              <div className="rounded-[16px] bg-[#F5F8F8] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#3D5251]">
                    Topic Tags
                  </span>
                  <span className="rounded-full bg-[#3D5251] px-2.5 py-0.5 text-[10px] font-bold text-[#D49E35] tabular-nums">
                    {article.tags.length}
                  </span>
                </div>
                <input
                  type="text"
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const clean = tagDraft.trim().toLowerCase().replace(/\s+/g, "-");
                      if (clean && !article.tags.includes(clean)) {
                        onPatchArticle({ tags: [...article.tags, clean] });
                      }
                      setTagDraft("");
                    }
                  }}
                  placeholder="Add tag & press Enter..."
                  className="h-9 w-full rounded-full bg-white px-3.5 text-[12px] text-[#243332] focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {allTags.slice(0, 14).map((t) => {
                    const active = article.tags.includes(t.slug);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleTag(t.slug)}
                        className={cn(
                          "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                          active
                            ? "bg-[#D49E35] text-white"
                            : "bg-white text-[#566A68] hover:text-[#243332]"
                        )}
                      >
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
