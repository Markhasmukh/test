"use client";

import { ArrowLeft, ArrowRight, Globe2, Megaphone, MinusCircle } from "lucide-react";
import { FormField } from "@/components/admin/FormField";
import type { NormalizedAdminArticle } from "@/schemas/articleOptimization";
import { cn } from "@/lib/utils";
import type { AdminArticle, EditorStageKey } from "@/types/admin";
import {
  ChipListInput,
  StageSectionCard,
  editorInputClass,
  editorTextareaClass,
} from "./shared";

export function StageDistributionSem({
  article,
  onPatchArticle,
  onJumpStage,
}: {
  article: NormalizedAdminArticle;
  onPatchArticle: (patch: Partial<AdminArticle>) => void;
  onJumpStage: (stage: EditorStageKey) => void;
}) {
  const opt = article.optimization;
  const sem = opt.sem;

  const utmPreviewUrl = sem.utmCampaign.trim()
    ? `${article.seo.canonicalUrl || `https://klientyora.com/articles/${article.slug || "story"}`}?utm_source=${encodeURIComponent(sem.utmSource || "google")}&utm_medium=${encodeURIComponent(sem.utmMedium || "cpc")}&utm_campaign=${encodeURIComponent(sem.utmCampaign)}`
    : "";

  return (
    <div className="space-y-5">
      <StageSectionCard
        badge="SEM · Optional Paid Search"
        title="Search Engine Marketing & Paid Distribution"
        subtitle="Paid search metadata is strictly optional. Leave set to 'Not Planned' for standard organic journalism so SEM stays Not Applicable."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() =>
              onPatchArticle({
                optimization: { ...opt, sem: { ...sem, planned: false } },
              })
            }
            className={cn(
              "flex items-center gap-3 rounded-[16px] p-4 text-left transition-all cursor-pointer",
              !sem.planned
                ? "bg-[#3D5251] text-white shadow-xs"
                : "bg-[#F5F8F8] text-[#243332] hover:bg-[#E3ECEB]"
            )}
          >
            <MinusCircle
              className={cn("h-5 w-5 shrink-0", !sem.planned ? "text-[#D49E35]" : "text-[#6C7E7C]")}
            />
            <div>
              <p className="text-[13px] font-bold">Paid Search Not Planned</p>
              <p className={cn("text-[11px]", !sem.planned ? "text-[#BFD0CE]" : "text-[#6C7E7C]")}>
                Standard organic publication — SEM marked Not Applicable.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              onPatchArticle({
                optimization: { ...opt, sem: { ...sem, planned: true } },
              })
            }
            className={cn(
              "flex items-center gap-3 rounded-[16px] p-4 text-left transition-all cursor-pointer",
              sem.planned
                ? "bg-[#3D5251] text-white shadow-xs"
                : "bg-[#F5F8F8] text-[#243332] hover:bg-[#E3ECEB]"
            )}
          >
            <Megaphone
              className={cn("h-5 w-5 shrink-0", sem.planned ? "text-[#D49E35]" : "text-[#6C7E7C]")}
            />
            <div>
              <p className="text-[13px] font-bold">Paid Search Planned</p>
              <p className={cn("text-[11px]", sem.planned ? "text-[#BFD0CE]" : "text-[#6C7E7C]")}>
                Configure keyword groups, responsive ad copy &amp; UTM tracking.
              </p>
            </div>
          </button>
        </div>

        {!sem.planned ? (
          <div className="rounded-[16px] bg-[#F5F8F8] p-5 text-[12.5px] text-[#566A68]">
            SEM is currently marked <strong className="text-[#243332]">Not Applicable</strong>. You can proceed straight to Stage 6 Review &amp; Publish without entering any paid search data.
          </div>
        ) : (
          <div className="space-y-4 pt-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Campaign Objective" htmlFor="sem-obj">
                <input
                  id="sem-obj"
                  type="text"
                  value={sem.campaignObjective}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        sem: { ...sem, campaignObjective: e.target.value },
                      },
                    })
                  }
                  placeholder="e.g. Drive qualified engineering leaders to report"
                  className={editorInputClass}
                />
              </FormField>

              <FormField label="Primary Conversion Action" htmlFor="sem-conv">
                <input
                  id="sem-conv"
                  type="text"
                  value={sem.conversionAction}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        sem: { ...sem, conversionAction: e.target.value },
                      },
                    })
                  }
                  placeholder="e.g. Newsletter registration or toolkit click"
                  className={editorInputClass}
                />
              </FormField>
            </div>

            <ChipListInput
              label="Target Keyword Groups"
              values={sem.targetKeywordGroups}
              onChange={(targetKeywordGroups) =>
                onPatchArticle({
                  optimization: { ...opt, sem: { ...sem, targetKeywordGroups } },
                })
              }
              placeholder="Add bidded keyword cluster..."
            />

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ChipListInput
                label="Ad Headlines (30 char guidance per headline)"
                values={sem.adHeadlines}
                onChange={(adHeadlines) =>
                  onPatchArticle({
                    optimization: { ...opt, sem: { ...sem, adHeadlines } },
                  })
                }
                placeholder="Add responsive search ad headline..."
                chipTone="gold"
              />
              <ChipListInput
                label="Ad Descriptions (90 char guidance per description)"
                values={sem.adDescriptions}
                onChange={(adDescriptions) =>
                  onPatchArticle({
                    optimization: { ...opt, sem: { ...sem, adDescriptions } },
                  })
                }
                placeholder="Add ad description line..."
              />
            </div>

            <FormField label="Landing-Page Message Match & Alignment" htmlFor="sem-align">
              <textarea
                id="sem-align"
                rows={2}
                value={sem.landingPageAlignmentNotes}
                onChange={(e) =>
                  onPatchArticle({
                    optimization: {
                      ...opt,
                      sem: { ...sem, landingPageAlignmentNotes: e.target.value },
                    },
                  })
                }
                placeholder="Confirm ad promise matches headline, Direct Answer Summary, and above-the-fold frame..."
                className={editorTextareaClass}
              />
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <FormField label="UTM Source" htmlFor="sem-src">
                <input
                  id="sem-src"
                  type="text"
                  value={sem.utmSource}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        sem: { ...sem, utmSource: e.target.value },
                      },
                    })
                  }
                  className={cn(editorInputClass, "font-mono text-[12px]")}
                />
              </FormField>
              <FormField label="UTM Medium" htmlFor="sem-med">
                <input
                  id="sem-med"
                  type="text"
                  value={sem.utmMedium}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        sem: { ...sem, utmMedium: e.target.value },
                      },
                    })
                  }
                  className={cn(editorInputClass, "font-mono text-[12px]")}
                />
              </FormField>
              <FormField label="UTM Campaign" htmlFor="sem-camp" required>
                <input
                  id="sem-camp"
                  type="text"
                  value={sem.utmCampaign}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        sem: { ...sem, utmCampaign: e.target.value },
                      },
                    })
                  }
                  placeholder="q4_topic_campaign"
                  className={cn(editorInputClass, "font-mono text-[12px]")}
                />
              </FormField>
              <FormField label="Geo Targeting" htmlFor="sem-geo">
                <div className="relative">
                  <Globe2 className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6C7E7C]" />
                  <input
                    id="sem-geo"
                    type="text"
                    value={sem.geoTargeting}
                    onChange={(e) =>
                      onPatchArticle({
                        optimization: {
                          ...opt,
                          sem: { ...sem, geoTargeting: e.target.value },
                        },
                      })
                    }
                    className={cn(editorInputClass, "pl-9")}
                  />
                </div>
              </FormField>
            </div>

            {utmPreviewUrl && (
              <div className="rounded-[14px] bg-[#F5F8F8] px-4 py-3">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#6C7E7C]">
                  Tagged Landing URL Preview
                </p>
                <p className="mt-1 break-all font-mono text-[11.5px] font-semibold text-[#3D5251]">
                  {utmPreviewUrl}
                </p>
              </div>
            )}
          </div>
        )}
      </StageSectionCard>

      {/* Footer Nav */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-white px-5 py-4 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
        <button
          type="button"
          onClick={() => onJumpStage("experience_conversion")}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#E3ECEB] px-4 text-[12px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to SXO &amp; CRO
        </button>
        <button
          type="button"
          onClick={() => onJumpStage("review_publish")}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white hover:bg-[#BA8726] cursor-pointer"
        >
          <span>Continue to Final Review &amp; Publish</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
