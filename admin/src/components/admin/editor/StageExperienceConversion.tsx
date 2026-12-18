"use client";

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  HeartHandshake,
  MonitorSmartphone,
  Plus,
  Trash2,
} from "lucide-react";
import { FormField } from "@/components/admin/FormField";
import type { NormalizedAdminArticle } from "@/schemas/articleOptimization";
import { cn } from "@/lib/utils";
import type {
  AdminArticle,
  ArticleAuditReport,
  CroMode,
  EditorStageKey,
} from "@/types/admin";
import {
  StageSectionCard,
  StatusPill,
  SwitchCard,
  editorInputClass,
  editorSelectClass,
} from "./shared";

const CRO_MODES: Array<{ value: CroMode; label: string; desc: string }> = [
  { value: "none", label: "No CTA (Pure Editorial)", desc: "No promotional CTA — editorial trust prioritized" },
  { value: "newsletter", label: "Newsletter Sign-Up", desc: "Invite readers to Klientyora Weekly briefing" },
  { value: "related_reading", label: "Related Deep-Dive", desc: "Guide readers to connected analysis" },
  { value: "product_service", label: "Toolkit / Resource", desc: "Reference relevant SDK, dataset, or report" },
  { value: "custom", label: "Custom Editorial CTA", desc: "Define specific conversion goal and URL" },
];

export function StageExperienceConversion({
  article,
  allArticles,
  audit,
  onPatchArticle,
  onOpenPreview,
  onJumpStage,
}: {
  article: NormalizedAdminArticle;
  allArticles: AdminArticle[];
  audit: ArticleAuditReport;
  onPatchArticle: (patch: Partial<AdminArticle>) => void;
  onOpenPreview: () => void;
  onJumpStage: (stage: EditorStageKey) => void;
}) {
  const { optimization: opt } = article;
  const sxo = opt.sxo;
  const cro = opt.cro;
  const m = audit.liveMetrics;

  const automatedSxoChecks = [
    {
      label: "Headline & deck scannability",
      detail: article.title.trim()
        ? `${article.title.trim().length} chars headline · ${article.subtitle.trim() ? "Standfirst present" : "Add standfirst"}`
        : "Missing headline",
      ok: Boolean(article.title.trim()) && Boolean(article.subtitle.trim()),
    },
    {
      label: "Paragraph pacing & mobile readability",
      detail: `${m.paragraphCount} paragraphs · avg ${m.avgParagraphWords} words (target ≤ 125)`,
      ok: m.paragraphCount >= 2 && m.avgParagraphWords <= 125,
    },
    {
      label: "Section hierarchy (H2 scan breaks)",
      detail: `${m.h2Count} H2 headings · ${m.h3Count} H3 subsections`,
      ok: m.h2Count >= 1,
    },
    {
      label: "Image accessibility & alt text",
      detail: `${m.imagesWithAltCount}/${m.imageCount} images include descriptive alt text`,
      ok: m.imageCount > 0 && m.imagesWithAltCount === m.imageCount,
    },
    {
      label: "Internal navigation & related reading",
      detail: `${m.internalLinkCount} internal links · ${cro.relatedArticleSlugs.length} related slugs`,
      ok: m.internalLinkCount > 0 || cro.relatedArticleSlugs.length > 0,
    },
  ];

  return (
    <div className="space-y-5">
      {/* SXO Section */}
      <StageSectionCard
        badge="SXO · Search Experience"
        title="Automated Readability, Accessibility & Mobile Preview Review"
        subtitle="Technical checks below are measured live from your article structure; pair them with a real public layout inspection."
        actions={
          <button
            type="button"
            onClick={onOpenPreview}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#3D5251] px-4 text-[11.5px] font-bold text-white hover:bg-[#314342] cursor-pointer"
          >
            <MonitorSmartphone className="h-3.5 w-3.5 text-[#D49E35]" />
            Inspect Public Preview
          </button>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {automatedSxoChecks.map((chk) => (
            <div
              key={chk.label}
              className="flex flex-col justify-between rounded-[16px] bg-[#F5F8F8] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-[12.5px] font-bold text-[#243332] leading-snug">
                  {chk.label}
                </p>
                <CheckCircle2
                  className={cn(
                    "h-4 w-4 shrink-0",
                    chk.ok ? "text-[#266B62]" : "text-[#C95D4E]"
                  )}
                />
              </div>
              <p className="mt-2 text-[11.5px] text-[#6C7E7C]">{chk.detail}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-2">
          <SwitchCard
            label="Search Intent Alignment Reviewed"
            description="Opening section immediately answers promised topic."
            checked={sxo.intentAlignmentReviewed}
            onChange={(intentAlignmentReviewed) =>
              onPatchArticle({
                optimization: { ...opt, sxo: { ...sxo, intentAlignmentReviewed } },
              })
            }
          />
          <SwitchCard
            label="Mobile Viewport Checked (390px)"
            description="Tables, code blocks, and images fit without horizontal overflow."
            checked={sxo.mobileChecked}
            onChange={(mobileChecked) =>
              onPatchArticle({
                optimization: { ...opt, sxo: { ...sxo, mobileChecked } },
              })
            }
          />
          <SwitchCard
            label="Media Weight & Performance Checked"
            description="Reasonable image sizes; concise code samples & clean markup."
            checked={sxo.performanceReviewed}
            onChange={(performanceReviewed) =>
              onPatchArticle({
                optimization: { ...opt, sxo: { ...sxo, performanceReviewed } },
              })
            }
          />
        </div>

        <FormField label="UX & Hierarchy Review Notes" htmlFor="sxo-notes">
          <input
            id="sxo-notes"
            type="text"
            value={sxo.hierarchyNotes}
            onChange={(e) =>
              onPatchArticle({
                optimization: {
                  ...opt,
                  sxo: { ...sxo, hierarchyNotes: e.target.value },
                },
              })
            }
            placeholder="Notes on visual scannability, table widths, or lead clarity..."
            className={editorInputClass}
          />
        </FormField>
      </StageSectionCard>

      {/* CRO Section */}
      <StageSectionCard
        badge="CRO · Editorial Conversion"
        badgeTone="gold"
        title="Reader Conversion & Next-Step Architecture"
        subtitle="Select a natural next step when relevant—or explicitly choose 'No CTA' when editorial independence comes first."
        actions={<StatusPill status={audit.disciplines.CRO.status} />}
      >
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {CRO_MODES.map((mode) => {
            const active = cro.mode === mode.value;
            return (
              <button
                key={mode.value}
                type="button"
                onClick={() =>
                  onPatchArticle({
                    optimization: {
                      ...opt,
                      cro: {
                        ...cro,
                        mode: mode.value,
                        ctaPlacement: mode.value === "none" ? "none" : cro.ctaPlacement === "none" ? "end_of_article" : cro.ctaPlacement,
                      },
                    },
                  })
                }
                className={cn(
                  "rounded-[14px] p-3 text-left transition-all cursor-pointer",
                  active
                    ? "bg-[#3D5251] text-white shadow-xs"
                    : "bg-[#F5F8F8] text-[#243332] hover:bg-[#E3ECEB]"
                )}
              >
                <p className="text-[12px] font-bold">{mode.label}</p>
                <p
                  className={cn(
                    "mt-0.5 text-[10.5px] leading-snug",
                    active ? "text-[#BFD0CE]" : "text-[#6C7E7C]"
                  )}
                >
                  {mode.desc}
                </p>
              </button>
            );
          })}
        </div>

        {cro.mode === "none" ? (
          <div className="flex items-center gap-3 rounded-[16px] bg-[#F5F8F8] px-4 py-3.5 text-[12.5px] text-[#566A68]">
            <HeartHandshake className="h-5 w-5 shrink-0 text-[#D49E35]" />
            <span>
              <strong>Pure Editorial Mode active:</strong> No promotional CTA will be attached to this piece. CRO is marked Not Applicable and will never block publishing.
            </span>
          </div>
        ) : (
          <div className="space-y-4 pt-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Conversion Objective" htmlFor="cro-obj">
                <input
                  id="cro-obj"
                  type="text"
                  value={cro.conversionObjective}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        cro: { ...cro, conversionObjective: e.target.value },
                      },
                    })
                  }
                  placeholder="e.g. Encourage weekly newsletter sign-up..."
                  className={editorInputClass}
                />
              </FormField>

              <FormField label="CTA Placement" htmlFor="cro-place">
                <select
                  id="cro-place"
                  value={cro.ctaPlacement}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        cro: {
                          ...cro,
                          ctaPlacement: e.target.value as typeof cro.ctaPlacement,
                        },
                      },
                    })
                  }
                  className={editorSelectClass}
                >
                  <option value="end_of_article">End of Article Banner</option>
                  <option value="inline_mid">Mid-Article Contextual Card</option>
                  <option value="sidebar">Article Sidebar Module</option>
                </select>
              </FormField>

              <FormField label="Primary CTA Label" htmlFor="cro-lbl" required>
                <input
                  id="cro-lbl"
                  type="text"
                  value={cro.primaryCtaLabel}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        cro: { ...cro, primaryCtaLabel: e.target.value },
                      },
                    })
                  }
                  placeholder="Subscribe to Klientyora Weekly"
                  className={editorInputClass}
                />
              </FormField>

              <FormField label="Primary CTA Destination" htmlFor="cro-url" required>
                <input
                  id="cro-url"
                  type="text"
                  value={cro.primaryCtaUrl}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        cro: { ...cro, primaryCtaUrl: e.target.value },
                      },
                    })
                  }
                  placeholder="/newsletter or https://..."
                  className={cn(editorInputClass, "font-mono text-[12px]")}
                />
              </FormField>

              <FormField label="Secondary CTA Label (Optional)" htmlFor="cro-lbl2">
                <input
                  id="cro-lbl2"
                  type="text"
                  value={cro.secondaryCtaLabel}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        cro: { ...cro, secondaryCtaLabel: e.target.value },
                      },
                    })
                  }
                  className={editorInputClass}
                />
              </FormField>

              <FormField label="Measurement Event Name" htmlFor="cro-evt">
                <input
                  id="cro-evt"
                  type="text"
                  value={cro.measurementEventName}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        cro: { ...cro, measurementEventName: e.target.value },
                      },
                    })
                  }
                  placeholder="e.g. article_newsletter_cta_click"
                  className={cn(editorInputClass, "font-mono text-[12px]")}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <SwitchCard
                label="Include Newsletter CTA Card"
                description="Eligible for inline/bottom Klientyora dispatch card."
                checked={cro.includeNewsletterCta}
                onChange={(includeNewsletterCta) =>
                  onPatchArticle({
                    optimization: {
                      ...opt,
                      cro: { ...cro, includeNewsletterCta },
                    },
                  })
                }
              />
              <SwitchCard
                label="Include Related Coverage Strip"
                description="Recommend curated follow-up articles to reduce bounce."
                checked={cro.includeRelatedContentCta}
                onChange={(includeRelatedContentCta) =>
                  onPatchArticle({
                    optimization: {
                      ...opt,
                      cro: { ...cro, includeRelatedContentCta },
                    },
                  })
                }
              />
            </div>

            {cro.includeRelatedContentCta && (
              <div className="space-y-2 rounded-[16px] bg-[#F5F8F8] p-4">
                <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#3D5251]">
                  Curated Related Reading ({cro.relatedArticleSlugs.length} selected)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {allArticles
                    .filter((a) => a.id !== article.id && a.status === "published")
                    .slice(0, 8)
                    .map((cand) => {
                      const picked = cro.relatedArticleSlugs.includes(cand.slug);
                      return (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() =>
                            onPatchArticle({
                              optimization: {
                                ...opt,
                                cro: {
                                  ...cro,
                                  relatedArticleSlugs: picked
                                    ? cro.relatedArticleSlugs.filter((s) => s !== cand.slug)
                                    : [...cro.relatedArticleSlugs, cand.slug],
                                },
                              },
                            })
                          }
                          className={cn(
                            "rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                            picked
                              ? "bg-[#3D5251] text-white"
                              : "bg-white text-[#566A68] hover:text-[#243332]"
                          )}
                        >
                          {cand.title.length > 44 ? `${cand.title.slice(0, 44)}...` : cand.title}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-[#243332]">
                  Relevant Product / Service Links (Optional)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        cro: {
                          ...cro,
                          productServiceLinks: [
                            ...cro.productServiceLinks,
                            { id: `ps-${Date.now().toString(36)}`, label: "", url: "/" },
                          ],
                        },
                      },
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-[#E3ECEB] px-3 py-1 text-[11px] font-bold text-[#3D5251] hover:bg-[#D49E35] hover:text-white cursor-pointer"
                >
                  <Plus className="h-3 w-3" /> Add Resource Link
                </button>
              </div>
              {cro.productServiceLinks.map((lnk, idx) => (
                <div key={lnk.id} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={lnk.label}
                    onChange={(e) => {
                      const next = [...cro.productServiceLinks];
                      next[idx] = { ...lnk, label: e.target.value };
                      onPatchArticle({
                        optimization: { ...opt, cro: { ...cro, productServiceLinks: next } },
                      });
                    }}
                    placeholder="Resource / toolkit label..."
                    className={cn(editorInputClass, "flex-1 min-w-[180px]")}
                  />
                  <input
                    type="text"
                    value={lnk.url}
                    onChange={(e) => {
                      const next = [...cro.productServiceLinks];
                      next[idx] = { ...lnk, url: e.target.value };
                      onPatchArticle({
                        optimization: { ...opt, cro: { ...cro, productServiceLinks: next } },
                      });
                    }}
                    placeholder="/resources/..."
                    className={cn(editorInputClass, "flex-1 min-w-[180px] font-mono text-[12px]")}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onPatchArticle({
                        optimization: {
                          ...opt,
                          cro: {
                            ...cro,
                            productServiceLinks: cro.productServiceLinks.filter(
                              (x) => x.id !== lnk.id
                            ),
                          },
                        },
                      })
                    }
                    className="rounded-full p-2.5 text-[#6C7E7C] hover:text-[#C95D4E] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </StageSectionCard>

      {/* Footer Nav */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-white px-5 py-4 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
        <button
          type="button"
          onClick={() => onJumpStage("search_ai")}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#E3ECEB] px-4 text-[12px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Search &amp; AI
        </button>
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-[#D49E35]" />
          <button
            type="button"
            onClick={() => onJumpStage("distribution_sem")}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#3D5251] px-5 text-[12px] font-bold uppercase tracking-wider text-white hover:bg-[#314342] cursor-pointer"
          >
            <span>Continue to Distribution &amp; SEM</span>
            <ArrowRight className="h-4 w-4 text-[#D49E35]" />
          </button>
        </div>
      </div>
    </div>
  );
}
