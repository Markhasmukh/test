"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  ImagePlus,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { ImagePickerModal } from "@/components/admin/ImagePicker";
import { useAdminStore } from "@/context/AdminStoreContext";
import { cn, slugify } from "@/lib/utils";
import type { ArticleSchemaType } from "@/types/admin";
import {
  isValidHttpUrl,
  type ArticleDraftState,
  type WizardStepNumber,
} from "./wizardTypes";
import { WizardField } from "./WizardField";
import {
  wizardInputClass,
  wizardSecondaryButtonClass,
  wizardSelectClass,
} from "./sharedStyles";

interface Step08Props {
  draft: ArticleDraftState;
  onUpdate: (patch: Partial<ArticleDraftState>) => void;
  onJumpStep: (step: WizardStepNumber) => void;
}

export function Step08TechnicalSeo({
  draft,
  onUpdate,
  onJumpStep,
}: Step08Props) {
  const { articles, categories, authors, seoConfig } = useAdminStore();
  const [ogPickerOpen, setOgPickerOpen] = useState(false);
  const [showJsonLd, setShowJsonLd] = useState(false);

  const selectedCategory = categories.find((c) => c.slug === draft.categorySlug);
  const selectedAuthor = authors.find((a) => a.id === draft.authorId);

  const robotsDirective = `${draft.seo.noIndex ? "noindex" : "index"}, ${draft.seo.noFollow ? "nofollow" : "follow"}`;
  const hasIndexingConflict = draft.seo.noIndex && draft.seo.sitemapEligible;

  const expectedCanonical = draft.slug
    ? `https://klientyora.com/articles/${draft.slug}`
    : "";
  const canonicalUrl = draft.seo.canonicalUrl.trim();
  const canonicalValid = isValidHttpUrl(canonicalUrl);
  const canonicalMatchesSlug =
    Boolean(expectedCanonical) && canonicalUrl === expectedCanonical;

  const effectiveOgTitle =
    draft.seo.ogTitle.trim() ||
    draft.seo.seoTitle.trim() ||
    draft.title.trim() ||
    "Untitled Klientyora Article";
  const effectiveOgDesc =
    draft.seo.ogDescription.trim() ||
    draft.seo.metaDescription.trim() ||
    draft.subtitle.trim() ||
    draft.excerpt.trim() ||
    "Social share description falls back to the article's meta description.";
  const effectiveOgImage = draft.seo.ogImage.trim() || draft.featuredImage.trim();

  const jsonLdPreview = useMemo(() => {
    const url =
      canonicalUrl || expectedCanonical || "https://klientyora.com/articles/draft";
    const schema: Record<string, unknown> = {
      "@context": "https://schema.org",
      "@type": draft.seo.schemaType || "TechArticle",
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      headline: draft.seo.seoTitle || draft.title || "Untitled",
      description: draft.seo.metaDescription || draft.subtitle || draft.excerpt,
      image: effectiveOgImage ? [effectiveOgImage] : [],
      datePublished: draft.publishedAt,
      dateModified: draft.lastUpdatedAt || draft.publishedAt,
      articleSection: selectedCategory?.name ?? draft.categorySlug,
      keywords: draft.tags.join(", "),
      author: {
        "@type": "Person",
        name: selectedAuthor?.name ?? "Klientyora Staff",
        jobTitle: selectedAuthor?.role ?? "",
      },
      publisher: { "@type": "Organization", name: "Klientyora" },
    };
    return JSON.stringify(schema, null, 2);
  }, [
    canonicalUrl,
    expectedCanonical,
    draft.seo.schemaType,
    draft.seo.seoTitle,
    draft.seo.metaDescription,
    draft.title,
    draft.subtitle,
    draft.excerpt,
    effectiveOgImage,
    draft.publishedAt,
    draft.lastUpdatedAt,
    selectedCategory?.name,
    draft.categorySlug,
    draft.tags,
    selectedAuthor?.name,
    selectedAuthor?.role,
  ]);

  const suggestedInternalArticles = useMemo(() => {
    const existing = new Set(draft.seo.internalLinks.map((l) => l.targetSlug));
    return articles
      .filter(
        (a) =>
          a.id !== draft.id &&
          a.status === "published" &&
          !existing.has(a.slug)
      )
      .sort((a, b) => {
        const aScore =
          (a.categorySlug === draft.categorySlug ? 2 : 0) +
          a.tags.filter((t) => draft.tags.includes(t)).length;
        const bScore =
          (b.categorySlug === draft.categorySlug ? 2 : 0) +
          b.tags.filter((t) => draft.tags.includes(t)).length;
        return bScore - aScore;
      })
      .slice(0, 4);
  }, [articles, draft.id, draft.categorySlug, draft.tags, draft.seo.internalLinks]);

  return (
    <div className="space-y-6">
      {/* 1. Indexing, Sitemap & Robots Controls */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[15.5px] font-bold text-[#111C1B]">
            Sitemap Inclusion &amp; Robots Directives
          </h3>
          <code className="rounded-[8px] border border-[#A9BDBB] bg-[#F8FAFA] px-3 py-1 font-mono text-[12px] font-semibold text-[#111C1B]">
            &lt;meta name=&quot;robots&quot; content=&quot;{robotsDirective}&quot; /&gt;
          </code>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <ToggleRow
            label="Sitemap Inclusion"
            description={
              draft.seo.sitemapEligible
                ? "Included in Klientyora XML sitemap"
                : "Excluded from XML sitemap"
            }
            checked={draft.seo.sitemapEligible}
            onChange={(sitemapEligible) =>
              onUpdate({ seo: { ...draft.seo, sitemapEligible } })
            }
          />
          <ToggleRow
            label="Robots: Index"
            description={
              draft.seo.noIndex
                ? "noindex — hidden from search"
                : "index — eligible for search results"
            }
            checked={!draft.seo.noIndex}
            onChange={(allow) =>
              onUpdate({ seo: { ...draft.seo, noIndex: !allow } })
            }
          />
          <ToggleRow
            label="Robots: Follow"
            description={
              draft.seo.noFollow
                ? "nofollow — do not pass link equity"
                : "follow — crawl outgoing links"
            }
            checked={!draft.seo.noFollow}
            onChange={(allow) =>
              onUpdate({ seo: { ...draft.seo, noFollow: !allow } })
            }
          />
        </div>

        {hasIndexingConflict && (
          <div className="flex items-center gap-2 rounded-[10px] border border-[#E5B8B3] bg-[#FDECEC] px-4 py-3 text-[13px] font-semibold text-[#991B1B]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Conflict detected: article is marked <code>noindex</code> while Sitemap Inclusion is enabled.
            </span>
          </div>
        )}
      </section>

      {/* 2. Structured Data / Schema Configuration */}
      <section className="border-t border-[#CBD8D6] pt-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[15.5px] font-bold text-[#111C1B]">
            Structured Data / Schema.org Configuration
          </h3>
          <button
            type="button"
            onClick={() => setShowJsonLd((v) => !v)}
            className={wizardSecondaryButtonClass}
          >
            <Code2 className="h-4 w-4 text-[#B7821B]" />
            {showJsonLd ? "Hide JSON-LD" : "Inspect JSON-LD"}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <WizardField label="Article Schema Type" htmlFor="wiz-schema-type">
            <select
              id="wiz-schema-type"
              value={draft.seo.schemaType}
              onChange={(e) =>
                onUpdate({
                  seo: {
                    ...draft.seo,
                    schemaType: e.target.value as ArticleSchemaType,
                  },
                })
              }
              className={wizardSelectClass}
            >
              <option value="TechArticle">TechArticle (Technical Analysis &amp; Guides)</option>
              <option value="Article">Article (Standard Editorial Feature)</option>
              <option value="NewsArticle">NewsArticle (Timely Industry News)</option>
              <option value="AnalysisNewsArticle">AnalysisNewsArticle (Deep Commentary)</option>
            </select>
          </WizardField>

          <div className="rounded-[10px] border border-[#C2D2D0] bg-[#F8FAFA] px-4 py-3 flex flex-col justify-center text-[13px] space-y-1">
            <p className="font-bold text-[#111C1B]">Active Schema Graphs</p>
            <p className="font-medium text-[#374847]">
              {draft.seo.schemaType} · BreadcrumbList
              {draft.faqs.filter((f) => f.question.trim() && f.answer.trim()).length > 0
                ? " · FAQPage"
                : ""}
            </p>
          </div>
        </div>

        {showJsonLd && (
          <pre className="max-h-64 overflow-auto rounded-[10px] bg-[#0B1120] p-4 font-mono text-[12px] leading-relaxed text-slate-100 admin-scrollbar">
            <code>{jsonLdPreview}</code>
          </pre>
        )}
      </section>

      {/* 3. Open Graph & Social Sharing Metadata */}
      <section className="border-t border-[#CBD8D6] pt-6 space-y-4">
        <h3 className="text-[15.5px] font-bold text-[#111C1B]">
          Open Graph &amp; Social Sharing Metadata
        </h3>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="min-w-0 space-y-4">
            <WizardField
              label="Open Graph Title (og:title)"
              htmlFor="wiz-og-title"
            >
              <input
                id="wiz-og-title"
                type="text"
                value={draft.seo.ogTitle}
                onChange={(e) =>
                  onUpdate({ seo: { ...draft.seo, ogTitle: e.target.value } })
                }
                placeholder={draft.seo.seoTitle || draft.title || "Inherited from SEO Title..."}
                className={wizardInputClass}
              />
            </WizardField>

            <WizardField
              label="Open Graph Description (og:description)"
              htmlFor="wiz-og-desc"
            >
              <input
                id="wiz-og-desc"
                type="text"
                value={draft.seo.ogDescription}
                onChange={(e) =>
                  onUpdate({
                    seo: { ...draft.seo, ogDescription: e.target.value },
                  })
                }
                placeholder={
                  draft.seo.metaDescription ||
                  draft.subtitle ||
                  "Inherited from Meta Description..."
                }
                className={wizardInputClass}
              />
            </WizardField>

            <WizardField
              label="Social Share Image (og:image)"
              htmlFor="wiz-og-img"
              rightLabel={
                draft.featuredImage &&
                draft.seo.ogImage !== draft.featuredImage && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate({
                        seo: { ...draft.seo, ogImage: draft.featuredImage },
                      })
                    }
                    className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#111C1B] hover:text-[#3D5251] hover:underline cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Sync Featured Image
                  </button>
                )
              }
            >
              <div className="flex gap-2">
                <input
                  id="wiz-og-img"
                  type="text"
                  value={draft.seo.ogImage}
                  onChange={(e) =>
                    onUpdate({ seo: { ...draft.seo, ogImage: e.target.value } })
                  }
                  placeholder={draft.featuredImage || "/images/articles/..."}
                  className={cn(wizardInputClass, "flex-1 font-mono text-[13px]")}
                />
                <button
                  type="button"
                  onClick={() => setOgPickerOpen(true)}
                  className={wizardSecondaryButtonClass}
                >
                  <ImagePlus className="h-4 w-4 text-[#B7821B]" />
                  Pick
                </button>
              </div>
            </WizardField>

            <div className="flex flex-wrap gap-3 text-[12.5px] font-medium text-[#374847] pt-1">
              <span>
                <strong className="text-[#111C1B]">twitter:card:</strong>{" "}
                summary_large_image
              </span>
              <span>·</span>
              <span>
                <strong className="text-[#111C1B]">twitter:site:</strong>{" "}
                {seoConfig.twitterHandle || "@klientyora"}
              </span>
              <span>·</span>
              <span>
                <strong className="text-[#111C1B]">og:type:</strong> article
              </span>
            </div>
          </div>

          {/* Live Social Card Preview */}
          <div className="min-w-0 rounded-[12px] border border-[#C2D2D0] bg-[#F1F5F5] p-4">
            <p className="mb-2.5 text-[11.5px] font-bold uppercase tracking-wider text-[#111C1B]">
              Social Sharing Card Preview
            </p>
            <div className="overflow-hidden rounded-[10px] border border-[#A9BDBB] bg-white">
              <div className="relative aspect-[16/9] w-full bg-[#E4ECEB]">
                {effectiveOgImage ? (
                  <Image
                    src={effectiveOgImage}
                    alt={draft.featuredImageAlt || effectiveOgTitle}
                    fill
                    sizes="380px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-[13px] font-medium text-[#374847]">
                    No Open Graph image set
                  </div>
                )}
              </div>
              <div className="border-t border-[#CBD8D6] p-3.5 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#374847]">
                  klientyora.com
                </p>
                <p className="text-[14px] font-bold text-[#111C1B] leading-snug line-clamp-2">
                  {effectiveOgTitle}
                </p>
                <p className="text-[12.5px] text-[#374847] line-clamp-2">
                  {effectiveOgDesc}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Canonical Validation (no duplicate editable input from Step 06) */}
      <section className="border-t border-[#CBD8D6] pt-6 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[15.5px] font-bold text-[#111C1B]">
            Canonical Validation
          </h3>
          <div className="flex items-center gap-2">
            {expectedCanonical && !canonicalMatchesSlug && (
              <button
                type="button"
                onClick={() =>
                  onUpdate({
                    seo: { ...draft.seo, canonicalUrl: expectedCanonical },
                  })
                }
                className={wizardSecondaryButtonClass}
              >
                Align to Slug
              </button>
            )}
            <button
              type="button"
              onClick={() => onJumpStep(6)}
              className={wizardSecondaryButtonClass}
            >
              Edit in Step 06
            </button>
          </div>
        </div>

        <div className="rounded-[10px] border border-[#C2D2D0] bg-[#F8FAFA] p-4 space-y-2.5 text-[13px]">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-mono text-[13px] font-medium text-[#111C1B] break-all">
              {canonicalUrl || "(No canonical URL configured yet)"}
            </span>
            {canonicalValid ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B5DEC8] bg-[#E8F6EE] px-3 py-0.5 text-[12px] font-bold text-[#166534]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Valid HTTPS Canonical
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5B8B3] bg-[#FDECEC] px-3 py-0.5 text-[12px] font-bold text-[#991B1B]">
                <AlertTriangle className="h-3.5 w-3.5" />
                Missing or Invalid Canonical
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-[12.5px] text-[#374847]">
            <span>
              Slug match:{" "}
              <strong className="text-[#111C1B]">
                {canonicalMatchesSlug
                  ? "Exact self-referencing canonical"
                  : canonicalUrl
                    ? "Custom canonical URL"
                    : "Not set"}
              </strong>
            </span>
            <span>
              Protocol:{" "}
              <strong className="text-[#111C1B]">
                {canonicalUrl.startsWith("https://") ? "HTTPS" : "Check URL scheme"}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* 5. Other Technical SEO Controls: Internal Links & Freshness */}
      <section className="border-t border-[#CBD8D6] pt-6 space-y-4">
        <h3 className="text-[15.5px] font-bold text-[#111C1B]">
          Freshness Signals &amp; Internal Linking
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <WizardField
            label="Last Editorial Update Date"
            htmlFor="wiz-last-updated"
          >
            <input
              id="wiz-last-updated"
              type="date"
              value={draft.lastUpdatedAt}
              onChange={(e) => onUpdate({ lastUpdatedAt: e.target.value })}
              className={cn(wizardInputClass, "tabular-nums")}
            />
          </WizardField>

          <WizardField label="Reading Time (Minutes)" htmlFor="wiz-read-mins">
            <input
              id="wiz-read-mins"
              type="number"
              min={1}
              max={120}
              value={draft.readingMinutes}
              onChange={(e) =>
                onUpdate({
                  readingMinutes: Math.max(1, Number(e.target.value) || 1),
                })
              }
              className={cn(wizardInputClass, "tabular-nums")}
            />
          </WizardField>

          <div className="flex items-end">
            <ToggleRow
              label="Featured Story"
              description="Prioritize in editorial highlights"
              checked={draft.featured}
              onChange={(featured) => onUpdate({ featured })}
              className="w-full"
            />
          </div>
        </div>

        {/* Internal Links */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-[#111C1B]">
            <Link2 className="h-4 w-4 text-[#3D5251]" />
            <span>
              Internal Links ({draft.seo.internalLinks.length})
            </span>
          </div>

          {draft.seo.internalLinks.length > 0 && (
            <ul className="space-y-2">
              {draft.seo.internalLinks.map((lnk) => (
                <li
                  key={lnk.id}
                  className="flex items-center justify-between gap-2 rounded-[10px] border border-[#C2D2D0] bg-[#F8FAFA] px-3.5 py-2.5 text-[13px]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#111C1B]">
                      {lnk.title}
                    </p>
                    <p className="truncate font-mono text-[12px] text-[#374847]">
                      /articles/{lnk.targetSlug}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate({
                        seo: {
                          ...draft.seo,
                          internalLinks: draft.seo.internalLinks.filter(
                            (x) => x.id !== lnk.id
                          ),
                        },
                      })
                    }
                    aria-label={`Remove internal link to ${lnk.title}`}
                    className="rounded p-1 text-[#374847] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {suggestedInternalArticles.length > 0 && (
            <div className="rounded-[10px] border border-[#C2D2D0] bg-[#F8FAFA] p-3.5 space-y-2.5">
              <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#111C1B]">
                Suggested Related Klientyora Articles
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {suggestedInternalArticles.map((cand) => (
                  <div
                    key={cand.id}
                    className="flex items-center justify-between gap-2 rounded-[8px] border border-[#C2D2D0] bg-white px-3 py-2 text-[13px]"
                  >
                    <span className="truncate font-semibold text-[#111C1B]">
                      {cand.title}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate({
                          seo: {
                            ...draft.seo,
                            internalLinks: [
                              ...draft.seo.internalLinks,
                              {
                                id: `il-${cand.id}`,
                                title: cand.title,
                                targetSlug: cand.slug,
                                anchorText: slugify(cand.subtopic).replace(/-/g, " "),
                              },
                            ],
                          },
                        })
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-[6px] bg-[#3D5251] px-2.5 py-1 text-[12px] font-semibold text-white hover:bg-[#2B3B3A] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Link
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <ImagePickerModal
        open={ogPickerOpen}
        onClose={() => setOgPickerOpen(false)}
        selectedUrl={draft.seo.ogImage}
        onSelect={(media) =>
          onUpdate({ seo: { ...draft.seo, ogImage: media.url } })
        }
        title="Select Open Graph Social Image"
      />
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
  className,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-[10px] border border-[#A9BDBB] bg-white px-3.5 py-3",
        className
      )}
    >
      <div className="min-w-0">
        <p className="text-[13.5px] font-bold text-[#111C1B]">{label}</p>
        <p className="text-[12px] font-medium text-[#374847] truncate">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full transition-colors cursor-pointer",
          checked ? "bg-[#3D5251]" : "bg-[#9FB3B1]"
        )}
      >
        <span
          className={cn(
            "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
            checked ? "translate-x-[21px]" : "translate-x-[3px]"
          )}
        />
      </button>
    </div>
  );
}
