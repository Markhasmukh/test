"use client";

import { useMemo } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  BrainCircuit,
  CheckCircle2,
  Database,
  Globe2,
  HelpCircle,
  ImagePlus,
  Info,
  Link2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { FormField } from "@/components/admin/FormField";
import type { NormalizedAdminArticle } from "@/schemas/articleOptimization";
import { SEARCH_INTENT_OPTIONS } from "@/schemas/articleOptimization";
import { cn, slugify } from "@/lib/utils";
import type {
  AdminArticle,
  AdminAuthor,
  ArticleAuditReport,
  ArticleSchemaType,
  ArticleSeo,
  EditorStageKey,
  SearchIntent,
  VerifiableClaimItem,
} from "@/types/admin";
import {
  ChipListInput,
  StageSectionCard,
  SwitchCard,
  editorInputClass,
  editorSelectClass,
  editorTextareaClass,
} from "./shared";

export type SearchAiSubTab = "seo" | "aeo" | "geo" | "aio" | "llmo";

export function StageSearchAiWorkspace({
  article,
  author,
  allArticles,
  audit,
  activeSubTab,
  onSelectSubTab,
  onPatchArticle,
  onPatchSeo,
  onOpenOgPicker,
  onOpenFeaturedPicker,
  onJumpStage,
}: {
  article: NormalizedAdminArticle;
  author?: AdminAuthor;
  allArticles: AdminArticle[];
  audit: ArticleAuditReport;
  activeSubTab: SearchAiSubTab;
  onSelectSubTab: (tab: SearchAiSubTab) => void;
  onPatchArticle: (patch: Partial<AdminArticle>) => void;
  onPatchSeo: (patch: Partial<ArticleSeo>) => void;
  onOpenOgPicker: () => void;
  onOpenFeaturedPicker: () => void;
  onJumpStage: (stage: EditorStageKey) => void;
}) {
  const { seo, editorialBrief: brief, optimization: opt } = article;

  const suggestedInternalArticles = useMemo(() => {
    const existingSlugs = new Set(seo.internalLinks.map((l) => l.targetSlug));
    return allArticles
      .filter((a) => a.id !== article.id && a.status === "published" && !existingSlugs.has(a.slug))
      .sort((a, b) => {
        const aMatch =
          (a.categorySlug === article.categorySlug ? 2 : 0) +
          a.tags.filter((t) => article.tags.includes(t)).length;
        const bMatch =
          (b.categorySlug === article.categorySlug ? 2 : 0) +
          b.tags.filter((t) => article.tags.includes(t)).length;
        return bMatch - aMatch;
      })
      .slice(0, 4);
  }, [allArticles, article.id, article.categorySlug, article.tags, seo.internalLinks]);

  const titleLen = seo.seoTitle.trim().length;
  const descLen = seo.metaDescription.trim().length;

  const subTabs: Array<{
    key: SearchAiSubTab;
    label: string;
    discipline: "SEO" | "AEO" | "GEO" | "AIO" | "LLMO";
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: "seo", label: "SEO · Search", discipline: "SEO", icon: Globe2 },
    { key: "aeo", label: "AEO · Answer", discipline: "AEO", icon: HelpCircle },
    { key: "geo", label: "GEO · Sources", discipline: "GEO", icon: ShieldCheck },
    { key: "aio", label: "AIO · Structure", discipline: "AIO", icon: Database },
    { key: "llmo", label: "LLMO · Entities", discipline: "LLMO", icon: BrainCircuit },
  ];

  const questionHeadings = useMemo(
    () =>
      article.blocks
        .filter((b) => (b.type === "h2" || b.type === "h3") && b.text.trim().endsWith("?"))
        .map((b) => ("text" in b ? b.text : "")),
    [article.blocks]
  );

  return (
    <div className="space-y-5">
      {/* Sub-navigation within Stage 3 */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-[18px] bg-white p-2 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
        {subTabs.map((t) => {
          const Icon = t.icon;
          const active = activeSubTab === t.key;
          const score = audit.disciplines[t.discipline];
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => onSelectSubTab(t.key)}
              className={cn(
                "inline-flex flex-1 min-w-[130px] items-center justify-between gap-2 rounded-[14px] px-3.5 py-2.5 text-[12px] font-bold transition-all cursor-pointer",
                active
                  ? "bg-[#3D5251] text-white"
                  : "bg-[#F5F8F8] text-[#243332] hover:bg-[#E3ECEB]"
              )}
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Icon className={cn("h-3.5 w-3.5 shrink-0", active ? "text-[#D49E35]" : "text-[#3D5251]")} />
                <span className="truncate">{t.label}</span>
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums",
                  active
                    ? "bg-[#D49E35] text-white"
                    : score.attentionCount === 0
                      ? "bg-[#E5F2EE] text-[#266B62]"
                      : "bg-[#FBECE9] text-[#B84739]"
                )}
              >
                {score.requiredComplete}/{score.requiredTotal}
              </span>
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: SEO WORKSPACE                                                */}
      {/* =================================================================== */}
      {activeSubTab === "seo" && (
        <div className="space-y-5">
          {/* Search Snippet Preview + Metadata Warnings */}
          <StageSectionCard
            badge="SEO · Snippet & Indexing"
            title="Search Snippet Preview & Technical SEO"
            subtitle="Configure canonical metadata, robots directives, schema type, and Open Graph cards. Character counts are truncation guidance, not ranking guarantees."
          >
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
              <div className="min-w-0 space-y-3.5">
                <FormField
                  label="SEO Title"
                  htmlFor="s3-seo-title"
                  rightLabel={
                    <span
                      className={cn(
                        "text-[11px] font-bold tabular-nums",
                        titleLen >= 25 && titleLen <= 68
                          ? "text-[#266B62]"
                          : "text-[#B84739]"
                      )}
                    >
                      {titleLen} / 68 chars guidance
                    </span>
                  }
                >
                  <input
                    id="s3-seo-title"
                    type="text"
                    value={seo.seoTitle}
                    onChange={(e) => onPatchSeo({ seoTitle: e.target.value })}
                    placeholder={article.title || "SEO headline for search results..."}
                    className={editorInputClass}
                  />
                </FormField>

                <FormField
                  label="Meta Description"
                  htmlFor="s3-seo-desc"
                  rightLabel={
                    <span
                      className={cn(
                        "text-[11px] font-bold tabular-nums",
                        descLen >= 70 && descLen <= 165
                          ? "text-[#266B62]"
                          : "text-[#B84739]"
                      )}
                    >
                      {descLen} / 165 chars guidance
                    </span>
                  }
                >
                  <textarea
                    id="s3-seo-desc"
                    rows={3}
                    value={seo.metaDescription}
                    onChange={(e) => onPatchSeo({ metaDescription: e.target.value })}
                    placeholder="Concise search snippet explaining why practitioners should read..."
                    className={editorTextareaClass}
                  />
                </FormField>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="min-w-0">
                    <FormField label="URL Slug" htmlFor="s3-slug">
                      <input
                        id="s3-slug"
                        type="text"
                        value={article.slug}
                        onChange={(e) =>
                          onPatchArticle({ slug: slugify(e.target.value) })
                        }
                        className={cn(editorInputClass, "font-mono text-[12px]")}
                      />
                    </FormField>
                  </div>
                  <div className="min-w-0">
                    <FormField label="Canonical URL" htmlFor="s3-canon">
                      <input
                        id="s3-canon"
                        type="url"
                        value={seo.canonicalUrl}
                        onChange={(e) => onPatchSeo({ canonicalUrl: e.target.value })}
                        placeholder="https://klientyora.com/articles/..."
                        className={cn(editorInputClass, "font-mono text-[12px]")}
                      />
                    </FormField>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="min-w-0">
                    <FormField label="Primary Keyword (Synced with Brief)" htmlFor="s3-kw">
                      <input
                        id="s3-kw"
                        type="text"
                        value={brief.primaryKeyword}
                        onChange={(e) =>
                          onPatchArticle({
                            editorialBrief: {
                              ...brief,
                              primaryKeyword: e.target.value,
                            },
                          })
                        }
                        className={editorInputClass}
                      />
                    </FormField>
                  </div>
                  <div className="min-w-0">
                    <FormField label="Search Intent (Synced)" htmlFor="s3-intent">
                      <select
                        id="s3-intent"
                        value={brief.searchIntent}
                        onChange={(e) =>
                          onPatchArticle({
                            editorialBrief: {
                              ...brief,
                              searchIntent: e.target.value as SearchIntent,
                            },
                          })
                        }
                        className={editorSelectClass}
                      >
                        {SEARCH_INTENT_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </FormField>
                  </div>
                </div>

                <ChipListInput
                  label="Secondary Keywords (Synced with Editorial Brief)"
                  values={brief.secondaryKeywords}
                  onChange={(secondaryKeywords) =>
                    onPatchArticle({
                      editorialBrief: { ...brief, secondaryKeywords },
                    })
                  }
                  placeholder="Add secondary keyword..."
                />
              </div>

              {/* Right Column: Live Snippet Preview & Technical Flags */}
              <div className="min-w-0 space-y-3.5">
                <div className="min-w-0 overflow-hidden rounded-[18px] bg-[#F5F8F8] p-4">
                  <p className="mb-2 flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#6C7E7C]">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#D49E35]" />
                    Google Search Snippet Preview
                  </p>
                  <div className="min-w-0 overflow-hidden rounded-[14px] bg-white p-3.5 shadow-xs">
                    <p className="text-[11px] text-[#2F7D75] break-words [overflow-wrap:anywhere]">
                      {seo.canonicalUrl || `https://klientyora.com/articles/${article.slug || "article-slug"}`}
                    </p>
                    <p className="mt-0.5 text-[15px] font-semibold leading-snug text-[#1A0DAB] break-words [overflow-wrap:anywhere]">
                      {seo.seoTitle || article.title || "Article Title | Klientyora"}
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-[#566A68] break-words [overflow-wrap:anywhere]">
                      {seo.metaDescription ||
                        article.excerpt ||
                        "Meta description preview updates live as you edit."}
                    </p>
                  </div>
                </div>

                <div className="rounded-[18px] bg-[#F5F8F8] p-4 space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3D5251]">
                    Indexing, Schema &amp; Robots
                  </p>
                  <FormField label="Structured Data Schema Type" htmlFor="s3-schema">
                    <select
                      id="s3-schema"
                      value={seo.schemaType}
                      onChange={(e) =>
                        onPatchSeo({ schemaType: e.target.value as ArticleSchemaType })
                      }
                      className={editorSelectClass}
                    >
                      <option value="TechArticle">TechArticle (Technical Analysis)</option>
                      <option value="Article">Article (Standard Feature)</option>
                      <option value="NewsArticle">NewsArticle (Breaking / Release)</option>
                      <option value="AnalysisNewsArticle">AnalysisNewsArticle</option>
                    </select>
                  </FormField>

                  <SwitchCard
                    label="Allow Search Indexing (index)"
                    description={seo.noIndex ? "noindex enabled (hidden from search)" : "index allowed"}
                    checked={!seo.noIndex}
                    onChange={(allow) => onPatchSeo({ noIndex: !allow })}
                  />
                  <SwitchCard
                    label="Allow Link Following (follow)"
                    description={seo.noFollow ? "nofollow enabled" : "follow enabled"}
                    checked={!seo.noFollow}
                    onChange={(allow) => onPatchSeo({ noFollow: !allow })}
                  />
                  <SwitchCard
                    label="Sitemap Eligibility"
                    description="Include in Klientyora XML article sitemap when published"
                    checked={seo.sitemapEligible}
                    onChange={(sitemapEligible) => onPatchSeo({ sitemapEligible })}
                  />
                </div>
              </div>
            </div>
          </StageSectionCard>

          {/* Media, Alt Text & Open Graph */}
          <StageSectionCard
            badge="Media & Social Graph"
            badgeTone="gold"
            title="Featured Image Alt Text & Open Graph Metadata"
            subtitle="Ensure every visual asset is accessible and social sharing cards are customized."
          >
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_1fr]">
              <div className="space-y-2.5">
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[14px] bg-[#314342]">
                  {article.featuredImage ? (
                    <Image
                      src={article.featuredImage}
                      alt={article.featuredImageAlt || "Featured image"}
                      fill
                      sizes="280px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-[#BFD0CE]">
                      No image chosen
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onOpenFeaturedPicker}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-full bg-[#3D5251] text-[11.5px] font-bold text-white hover:bg-[#314342] cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-[#D49E35]" />
                    Featured
                  </button>
                  <button
                    type="button"
                    onClick={onOpenOgPicker}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-full bg-[#E3ECEB] text-[11.5px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    OG Image
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <FormField label="Featured Image Alt Text" htmlFor="s3-img-alt" required>
                  <input
                    id="s3-img-alt"
                    type="text"
                    value={article.featuredImageAlt}
                    onChange={(e) => onPatchArticle({ featuredImageAlt: e.target.value })}
                    placeholder="Concise description of visual subject for screen readers..."
                    className={editorInputClass}
                  />
                </FormField>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField label="Open Graph Title" htmlFor="s3-og-title">
                    <input
                      id="s3-og-title"
                      type="text"
                      value={seo.ogTitle}
                      onChange={(e) => onPatchSeo({ ogTitle: e.target.value })}
                      className={editorInputClass}
                    />
                  </FormField>
                  <FormField label="Open Graph Image Path" htmlFor="s3-og-img">
                    <input
                      id="s3-og-img"
                      type="text"
                      value={seo.ogImage}
                      onChange={(e) => onPatchSeo({ ogImage: e.target.value })}
                      className={cn(editorInputClass, "font-mono text-[12px]")}
                    />
                  </FormField>
                </div>
                <FormField label="Open Graph Description" htmlFor="s3-og-desc">
                  <input
                    id="s3-og-desc"
                    type="text"
                    value={seo.ogDescription}
                    onChange={(e) => onPatchSeo({ ogDescription: e.target.value })}
                    className={editorInputClass}
                  />
                </FormField>
              </div>
            </div>
          </StageSectionCard>

          {/* Internal & Authoritative External Links */}
          <StageSectionCard
            badge="Link Architecture"
            badgeTone="teal"
            title="Internal Linking Suggestions & External References"
            subtitle="Connect related Klientyora reporting for readers and track high-authority external references."
          >
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="space-y-3">
                <p className="text-[12.5px] font-bold text-[#243332]">
                  Linked Internal Articles ({seo.internalLinks.length})
                </p>
                {seo.internalLinks.length > 0 && (
                  <ul className="space-y-2">
                    {seo.internalLinks.map((lnk) => (
                      <li
                        key={lnk.id}
                        className="flex items-center justify-between gap-2 rounded-[14px] bg-[#F5F8F8] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[12.5px] font-bold text-[#243332]">
                            {lnk.title}
                          </p>
                          <p className="truncate font-mono text-[11px] text-[#6C7E7C]">
                            Anchor: &ldquo;{lnk.anchorText}&rdquo; · /articles/{lnk.targetSlug}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onPatchSeo({
                              internalLinks: seo.internalLinks.filter((x) => x.id !== lnk.id),
                            })
                          }
                          aria-label="Remove internal link"
                          className="rounded-full p-1 text-[#6C7E7C] hover:bg-[#FBECE9] hover:text-[#C95D4E] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {suggestedInternalArticles.length > 0 && (
                  <div className="rounded-[16px] bg-[#FBF4E4]/65 p-3.5 space-y-2">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#9A6F18]">
                      Suggested Internal Matches
                    </p>
                    <div className="space-y-1.5">
                      {suggestedInternalArticles.map((cand) => (
                        <div
                          key={cand.id}
                          className="flex items-center justify-between gap-2 rounded-[12px] bg-white px-3 py-2 text-[12px]"
                        >
                          <span className="truncate font-semibold text-[#243332]">
                            {cand.title}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onPatchSeo({
                                internalLinks: [
                                  ...seo.internalLinks,
                                  {
                                    id: `il-${cand.id}`,
                                    title: cand.title,
                                    targetSlug: cand.slug,
                                    anchorText: cand.subtopic.toLowerCase(),
                                  },
                                ],
                              })
                            }
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#3D5251] px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-[#D49E35] transition-colors cursor-pointer"
                          >
                            <Plus className="h-3 w-3" /> Link
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[12.5px] font-bold text-[#243332]">
                    External Authoritative Links ({seo.externalLinks.length})
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onPatchSeo({
                        externalLinks: [
                          ...seo.externalLinks,
                          {
                            id: `el-${Date.now().toString(36)}`,
                            title: "",
                            publisher: "",
                            url: "https://",
                            authorityNote: "",
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-[#E3ECEB] px-3 py-1 text-[11px] font-bold text-[#3D5251] hover:bg-[#D49E35] hover:text-white cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Add External Link
                  </button>
                </div>
                {seo.externalLinks.length === 0 ? (
                  <p className="rounded-[14px] border border-dashed border-[#CEDCDA] p-4 text-[12px] text-[#6C7E7C]">
                    Track external docs or standards referenced outside the main citations list.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {seo.externalLinks.map((ext, idx) => (
                      <div key={ext.id} className="rounded-[14px] bg-[#F5F8F8] p-3 space-y-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={ext.title}
                            onChange={(e) => {
                              const next = [...seo.externalLinks];
                              next[idx] = { ...ext, title: e.target.value };
                              onPatchSeo({ externalLinks: next });
                            }}
                            placeholder="Reference title..."
                            className="h-8 flex-1 rounded-full bg-white px-3 text-[12px] font-semibold text-[#243332]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onPatchSeo({
                                externalLinks: seo.externalLinks.filter((x) => x.id !== ext.id),
                              })
                            }
                            aria-label="Remove external link"
                            className="rounded-full p-1 text-[#6C7E7C] hover:text-[#C95D4E] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={ext.publisher}
                            onChange={(e) => {
                              const next = [...seo.externalLinks];
                              next[idx] = { ...ext, publisher: e.target.value };
                              onPatchSeo({ externalLinks: next });
                            }}
                            placeholder="Publisher (e.g. NIST)"
                            className="h-8 rounded-full bg-white px-3 text-[11.5px] text-[#243332]"
                          />
                          <input
                            type="url"
                            value={ext.url}
                            onChange={(e) => {
                              const next = [...seo.externalLinks];
                              next[idx] = { ...ext, url: e.target.value };
                              onPatchSeo({ externalLinks: next });
                            }}
                            placeholder="https://..."
                            className="h-8 rounded-full bg-white px-3 font-mono text-[11.5px] text-[#243332]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </StageSectionCard>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: AEO WORKSPACE                                                */}
      {/* =================================================================== */}
      {activeSubTab === "aeo" && (
        <StageSectionCard
          badge="AEO · Answer Engine Readiness"
          badgeTone="gold"
          title="Question Framing, Direct Answer & Entity Definitions"
          subtitle="Provide an accurate, self-contained answer to the core reader question. Never add keyword-stuffed or artificial FAQs."
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_240px]">
              <FormField label="Primary Target Question" htmlFor="aeo-q" required>
                <input
                  id="aeo-q"
                  type="text"
                  value={opt.aeo.primaryQuestion}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        aeo: { ...opt.aeo, primaryQuestion: e.target.value },
                      },
                    })
                  }
                  placeholder="e.g. How are AI agents replacing legacy enterprise software UIs?"
                  className={editorInputClass}
                />
              </FormField>
              <FormField label="Snippet Structure Fit" htmlFor="aeo-fmt">
                <select
                  id="aeo-fmt"
                  value={opt.aeo.featuredSnippetFormat}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        aeo: {
                          ...opt.aeo,
                          featuredSnippetFormat: e.target.value as typeof opt.aeo.featuredSnippetFormat,
                        },
                      },
                    })
                  }
                  className={editorSelectClass}
                >
                  <option value="paragraph">Concise Paragraph Definition</option>
                  <option value="list">Bullet Takeaways List</option>
                  <option value="table">Comparison Matrix Table</option>
                  <option value="steps">Numbered Step-by-Step</option>
                  <option value="none">Narrative / Not Applicable</option>
                </select>
              </FormField>
            </div>

            <FormField
              label="Direct Answer Summary (Synced with Stage 2 Writing Canvas)"
              htmlFor="aeo-ans"
              hint="Should directly answer the primary question in 40–70 clear words without needing prior context."
            >
              <textarea
                id="aeo-ans"
                rows={3}
                value={article.directAnswerSummary}
                onChange={(e) => onPatchArticle({ directAnswerSummary: e.target.value })}
                className={editorTextareaClass}
              />
            </FormField>

            {/* Live Audit of Question Headings, FAQs & Comparison Tables */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-[16px] bg-[#F5F8F8] p-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C7E7C]">
                  Question Headings in Draft
                </p>
                <p className="mt-1 text-[16px] font-extrabold text-[#243332] tabular-nums">
                  {questionHeadings.length} detected
                </p>
                <p className="mt-0.5 text-[11px] text-[#6C7E7C]">
                  {questionHeadings[0] || "H2/H3 headings ending with '?' appear here."}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C7E7C]">
                  FAQs in Stage 2
                </p>
                <p className="mt-1 text-[16px] font-extrabold text-[#243332] tabular-nums">
                  {audit.liveMetrics.faqCount} Q&amp;A pairs
                </p>
                <button
                  type="button"
                  onClick={() => onJumpStage("content")}
                  className="mt-0.5 text-[11px] font-bold text-[#BA8726] hover:underline cursor-pointer"
                >
                  Edit FAQs in Stage 2 →
                </button>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C7E7C]">
                  Tables / Step Lists
                </p>
                <p className="mt-1 text-[16px] font-extrabold text-[#243332]">
                  {audit.liveMetrics.hasTable
                    ? "Comparison Table"
                    : audit.liveMetrics.hasOrderedSteps
                      ? "Ordered Steps"
                      : audit.liveMetrics.hasLists
                        ? "Bullet List"
                        : "None"}
                </p>
                <button
                  type="button"
                  onClick={() => onJumpStage("content")}
                  className="mt-0.5 text-[11px] font-bold text-[#BA8726] hover:underline cursor-pointer"
                >
                  Insert in Stage 2 →
                </button>
              </div>
            </div>

            {/* Entity Definitions (Shared across AEO, AIO & LLMO) */}
            <div className="space-y-3 pt-2 border-t border-dashed border-[#CEDCDA]">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-[13.5px] font-bold text-[#243332]">
                    Clear Terminology &amp; Entity Definitions
                  </h3>
                  <p className="text-[11.5px] text-[#6C7E7C]">
                    Shared glossary definitions referenced across AEO, AIO, and LLMO checks.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        aeo: {
                          ...opt.aeo,
                          entityDefinitions: [
                            ...opt.aeo.entityDefinitions,
                            {
                              id: `ent-${Date.now().toString(36)}`,
                              term: "",
                              definition: "",
                            },
                          ],
                        },
                      },
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-[#3D5251] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#314342] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-[#D49E35]" />
                  Add Definition
                </button>
              </div>
              {opt.aeo.entityDefinitions.map((ent, idx) => (
                <div
                  key={ent.id}
                  className="grid grid-cols-1 gap-2 rounded-[14px] bg-[#F5F8F8] p-3 sm:grid-cols-[200px_1fr_auto]"
                >
                  <input
                    type="text"
                    value={ent.term}
                    onChange={(e) => {
                      const next = [...opt.aeo.entityDefinitions];
                      next[idx] = { ...ent, term: e.target.value };
                      onPatchArticle({
                        optimization: {
                          ...opt,
                          aeo: { ...opt.aeo, entityDefinitions: next },
                        },
                      });
                    }}
                    placeholder="Technical term..."
                    className="h-9 rounded-full bg-white px-3.5 text-[12.5px] font-bold text-[#243332]"
                  />
                  <input
                    type="text"
                    value={ent.definition}
                    onChange={(e) => {
                      const next = [...opt.aeo.entityDefinitions];
                      next[idx] = { ...ent, definition: e.target.value };
                      onPatchArticle({
                        optimization: {
                          ...opt,
                          aeo: { ...opt.aeo, entityDefinitions: next },
                        },
                      });
                    }}
                    placeholder="Precise, unambiguous 1-sentence definition..."
                    className="h-9 rounded-full bg-white px-3.5 text-[12.5px] text-[#243332]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onPatchArticle({
                        optimization: {
                          ...opt,
                          aeo: {
                            ...opt.aeo,
                            entityDefinitions: opt.aeo.entityDefinitions.filter(
                              (x) => x.id !== ent.id
                            ),
                          },
                        },
                      })
                    }
                    className="rounded-full p-2 text-[#6C7E7C] hover:text-[#C95D4E] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <FormField label="Step-by-Step Procedure Notes (when applicable)" htmlFor="aeo-steps">
              <textarea
                id="aeo-steps"
                rows={2}
                value={opt.aeo.stepByStepNotes}
                onChange={(e) =>
                  onPatchArticle({
                    optimization: {
                      ...opt,
                      aeo: { ...opt.aeo, stepByStepNotes: e.target.value },
                    },
                  })
                }
                placeholder="Note procedural flow or leave blank for pure news/opinion..."
                className={editorTextareaClass}
              />
            </FormField>
          </div>
        </StageSectionCard>
      )}

      {/* =================================================================== */}
      {/* TAB 3: GEO WORKSPACE                                                */}
      {/* =================================================================== */}
      {activeSubTab === "geo" && (
        <StageSectionCard
          badge="GEO · Provenance & Verification"
          title="Verifiable Claims, Source Provenance & Attribution"
          subtitle="Distinguish original reporting, primary sources, and secondary commentary. Filling these fields improves factual rigor and does not guarantee inclusion in generative search results."
        >
          <div className="space-y-4">
            <FormField label="Original Insight or Primary Evidence Summary" htmlFor="geo-insight" required>
              <textarea
                id="geo-insight"
                rows={2}
                value={opt.geo.originalInsight}
                onChange={(e) =>
                  onPatchArticle({
                    optimization: {
                      ...opt,
                      geo: { ...opt.geo, originalInsight: e.target.value },
                    },
                  })
                }
                placeholder="Summarize original synthesis, measured benchmarks, or primary interviews..."
                className={editorTextareaClass}
              />
            </FormField>

            {/* Author Credentials & Dates Readout */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-[16px] bg-[#3D5251] p-4 text-white">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#BFD0CE]">
                  Attributed Byline
                </p>
                <p className="mt-1 text-[13.5px] font-bold text-white">
                  {author?.name ?? "Unassigned"}
                </p>
                <p className="text-[11px] text-[#F4D078]">
                  {author?.role ?? "Assign author in Stage 2"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#BFD0CE]">
                  Published / Last Updated
                </p>
                <p className="mt-1 text-[13px] font-bold tabular-nums">
                  {article.publishedAt} / {article.lastUpdatedAt}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#BFD0CE]">
                  Stage 2 Primary Citations
                </p>
                <p className="mt-1 text-[13px] font-bold tabular-nums text-[#F4D078]">
                  {audit.liveMetrics.sourceCount} attached sources
                </p>
              </div>
            </div>

            {/* Verifiable Claims Audit */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-[13.5px] font-bold text-[#243332]">
                    Verifiable Claims &amp; Source Provenance
                  </h3>
                  <p className="text-[11.5px] text-[#6C7E7C]">
                    Never invent citations or expert credentials; mark speculative points Needs Review.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        geo: {
                          ...opt.geo,
                          verifiableClaims: [
                            ...opt.geo.verifiableClaims,
                            {
                              id: `clm-${Date.now().toString(36)}`,
                              claim: "",
                              evidenceSource: "",
                              provenanceType: "primary_source",
                              verificationStatus: "needs_review",
                            },
                          ],
                        },
                      },
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-[#3D5251] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#314342] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-[#D49E35]" />
                  Add Claim Check
                </button>
              </div>

              {opt.geo.verifiableClaims.map((clm, idx) => (
                <div
                  key={clm.id}
                  className="rounded-[16px] bg-[#F5F8F8] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={clm.claim}
                      onChange={(e) => {
                        const next = [...opt.geo.verifiableClaims];
                        next[idx] = { ...clm, claim: e.target.value };
                        onPatchArticle({
                          optimization: {
                            ...opt,
                            geo: { ...opt.geo, verifiableClaims: next },
                          },
                        });
                      }}
                      placeholder="Specific statistical, technical, or policy claim made in article..."
                      className="h-9 flex-1 rounded-full bg-white px-3.5 text-[12.5px] font-semibold text-[#243332]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onPatchArticle({
                          optimization: {
                            ...opt,
                            geo: {
                              ...opt.geo,
                              verifiableClaims: opt.geo.verifiableClaims.filter(
                                (c) => c.id !== clm.id
                              ),
                            },
                          },
                        })
                      }
                      aria-label="Remove claim check"
                      className="rounded-full p-1.5 text-[#6C7E7C] hover:text-[#C95D4E] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      value={clm.evidenceSource}
                      onChange={(e) => {
                        const next = [...opt.geo.verifiableClaims];
                        next[idx] = { ...clm, evidenceSource: e.target.value };
                        onPatchArticle({
                          optimization: {
                            ...opt,
                            geo: { ...opt.geo, verifiableClaims: next },
                          },
                        });
                      }}
                      placeholder="Evidence document or URL..."
                      className="h-9 rounded-full bg-white px-3.5 text-[12px] text-[#243332]"
                    />
                    <select
                      value={clm.provenanceType}
                      onChange={(e) => {
                        const next = [...opt.geo.verifiableClaims];
                        next[idx] = {
                          ...clm,
                          provenanceType: e.target.value as VerifiableClaimItem["provenanceType"],
                        };
                        onPatchArticle({
                          optimization: {
                            ...opt,
                            geo: { ...opt.geo, verifiableClaims: next },
                          },
                        });
                      }}
                      className="h-9 rounded-full bg-white px-3 text-[12px] font-semibold text-[#243332]"
                    >
                      <option value="primary_source">Primary Source / Docs</option>
                      <option value="original_reporting">Original Reporting / Benchmark</option>
                      <option value="secondary_commentary">Secondary Commentary</option>
                    </select>
                    <select
                      value={clm.verificationStatus}
                      onChange={(e) => {
                        const next = [...opt.geo.verifiableClaims];
                        next[idx] = {
                          ...clm,
                          verificationStatus: e.target.value as VerifiableClaimItem["verificationStatus"],
                        };
                        onPatchArticle({
                          optimization: {
                            ...opt,
                            geo: { ...opt.geo, verifiableClaims: next },
                          },
                        });
                      }}
                      className="h-9 rounded-full bg-white px-3 text-[12px] font-bold text-[#243332]"
                    >
                      <option value="verified">Verified</option>
                      <option value="needs_review">Needs Review</option>
                      <option value="unverified">Unverified</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>

            <SwitchCard
              label="Source Verification Checklist Confirmed (Editorial Review)"
              description="Editor confirms primary sources were inspected directly and citations accurately match inline claims."
              checked={opt.geo.sourceReviewConfirmed}
              onChange={(sourceReviewConfirmed) =>
                onPatchArticle({
                  optimization: {
                    ...opt,
                    geo: { ...opt.geo, sourceReviewConfirmed },
                  },
                })
              }
            />
          </div>
        </StageSectionCard>
      )}

      {/* =================================================================== */}
      {/* TAB 4: AIO WORKSPACE                                                */}
      {/* =================================================================== */}
      {activeSubTab === "aio" && (
        <StageSectionCard
          badge="AIO · Machine-Readable Classification"
          badgeTone="teal"
          title="Topic Taxonomy, Structured Content Validation & Consistency"
          subtitle="Verify consistent technical naming and clean Schema v1 JSON export without duplicate or contradictory facts."
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Main Topic Classification" htmlFor="aio-topic">
                <input
                  id="aio-topic"
                  type="text"
                  value={opt.aio.mainTopic}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        aio: { ...opt.aio, mainTopic: e.target.value },
                      },
                    })
                  }
                  className={editorInputClass}
                />
              </FormField>
              <FormField label="Consistent Terminology Notes" htmlFor="aio-term">
                <input
                  id="aio-term"
                  type="text"
                  value={opt.aio.terminologyNotes}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        aio: { ...opt.aio, terminologyNotes: e.target.value },
                      },
                    })
                  }
                  placeholder="Standard naming choices across article & tables..."
                  className={editorInputClass}
                />
              </FormField>
            </div>

            <ChipListInput
              label="Supporting Topics"
              values={opt.aio.supportingTopics}
              onChange={(supportingTopics) =>
                onPatchArticle({
                  optimization: {
                    ...opt,
                    aio: { ...opt.aio, supportingTopics },
                  },
                })
              }
              placeholder="Add supporting technical topic..."
            />

            <div className="rounded-[16px] bg-[#F5F8F8] p-4 grid grid-cols-1 gap-3 sm:grid-cols-3 text-[12px]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#266B62]" />
                <span className="font-semibold text-[#243332]">
                  {audit.liveMetrics.h2Count} H2 sections labeled
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-[#D49E35]" />
                <span className="font-semibold text-[#243332]">
                  {audit.liveMetrics.internalLinkCount} contextual internal links
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-[#3D5251]" />
                <span className="font-semibold text-[#243332]">
                  {opt.aeo.entityDefinitions.length} glossary entities
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <SwitchCard
                label="Structured Content Validation Reviewed"
                description="H2 hierarchy, code filenames, table headers, and Schema v1 JSON checked."
                checked={opt.aio.machineReadableValidated}
                onChange={(machineReadableValidated) =>
                  onPatchArticle({
                    optimization: {
                      ...opt,
                      aio: { ...opt.aio, machineReadableValidated },
                    },
                  })
                }
              />
              <SwitchCard
                label="No Duplicate or Contradictory Figures"
                description="Stats match identically across intro, tables, and Key Takeaways."
                checked={opt.aio.duplicateCheckReviewed}
                onChange={(duplicateCheckReviewed) =>
                  onPatchArticle({
                    optimization: {
                      ...opt,
                      aio: { ...opt.aio, duplicateCheckReviewed },
                    },
                  })
                }
              />
            </div>
          </div>
        </StageSectionCard>
      )}

      {/* =================================================================== */}
      {/* TAB 5: LLMO WORKSPACE                                               */}
      {/* =================================================================== */}
      {activeSubTab === "llmo" && (
        <StageSectionCard
          badge="LLMO · Context & Entity Clarity"
          title="Entity Relationships, Standalone Comprehension & Version Context"
          subtitle="Make articles self-contained with explicit dates/versions and zero artificial keyword repetition."
        >
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-[14px] bg-[#F5F8F8] px-4 py-3 text-[12px] text-[#566A68]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#D49E35]" />
              <span>
                LLMO prepares accurate provenance, clear relationships, and standalone clarity. Completing these checks never implies guaranteed citation by ChatGPT, Gemini, Claude, or other models.
              </span>
            </div>

            <FormField label="Concise Standalone Summary" htmlFor="llmo-summary" required>
              <textarea
                id="llmo-summary"
                rows={2}
                value={opt.llmo.conciseSummary}
                onChange={(e) =>
                  onPatchArticle({
                    optimization: {
                      ...opt,
                      llmo: { ...opt.llmo, conciseSummary: e.target.value },
                    },
                  })
                }
                placeholder="Clean synthesis understandable independently of neighboring articles..."
                className={editorTextareaClass}
              />
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Entity Relationships" htmlFor="llmo-rel">
                <textarea
                  id="llmo-rel"
                  rows={3}
                  value={opt.llmo.entityRelationships}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        llmo: { ...opt.llmo, entityRelationships: e.target.value },
                      },
                    })
                  }
                  placeholder="e.g. OpenSSL 3.5 implements FIPS 203 ML-KEM-768 hybrid key exchange..."
                  className={editorTextareaClass}
                />
              </FormField>

              <FormField label="Standalone Clarity & Context Notes" htmlFor="llmo-ind">
                <textarea
                  id="llmo-ind"
                  rows={3}
                  value={opt.llmo.independenceNotes}
                  onChange={(e) =>
                    onPatchArticle({
                      optimization: {
                        ...opt,
                        llmo: { ...opt.llmo, independenceNotes: e.target.value },
                      },
                    })
                  }
                  placeholder="All acronyms expanded on first mention; prerequisites noted..."
                  className={editorTextareaClass}
                />
              </FormField>
            </div>

            <FormField label="Explicit Version & Temporal Context" htmlFor="llmo-ver" required>
              <input
                id="llmo-ver"
                type="text"
                value={opt.llmo.versionContext}
                onChange={(e) =>
                  onPatchArticle({
                    optimization: {
                      ...opt,
                      llmo: { ...opt.llmo, versionContext: e.target.value },
                    },
                  })
                }
                placeholder="e.g. Benchmarked on Next.js 15.5, OpenTelemetry GenAI semconv v1.29 (Dec 2026)"
                className={editorInputClass}
              />
            </FormField>

            {titleLen === 0 && (
              <div className="flex items-center gap-2 rounded-[14px] bg-[#FBECE9] px-3.5 py-2.5 text-[12px] font-semibold text-[#B84739]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Add an SEO Title &amp; Article H1 so entity attribution stays consistent.</span>
              </div>
            )}
          </div>
        </StageSectionCard>
      )}

      {/* Stage Footer Nav */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-white px-5 py-4 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
        <button
          type="button"
          onClick={() => onJumpStage("content")}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#E3ECEB] px-4 text-[12px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Content
        </button>
        <button
          type="button"
          onClick={() => onJumpStage("experience_conversion")}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#3D5251] px-5 text-[12px] font-bold uppercase tracking-wider text-white hover:bg-[#314342] cursor-pointer"
        >
          <span>Continue to SXO &amp; CRO</span>
          <ArrowRight className="h-4 w-4 text-[#D49E35]" />
        </button>
      </div>
    </div>
  );
}
