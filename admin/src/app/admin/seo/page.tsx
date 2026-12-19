"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Bot,
  FileCode2,
  Globe2,
  ImagePlus,
  Info,
  Save,
  Share2,
  Sparkles,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { PageHeader } from "@/components/admin/PageHeader";
import { FormField } from "@/components/admin/FormField";
import { ImagePickerModal } from "@/components/admin/ImagePicker";
import { cn } from "@/lib/utils";
import type { SeoConfig } from "@/types/admin";

type SeoTab = "global" | "indexing" | "content" | "social";

export default function SeoManagementPage() {
  const { hydrated, seoConfig, categories, authors, updateSeoConfig } = useAdminStore();
  const { showToast } = useToast();

  const [tab, setTab] = useState<SeoTab>("global");
  const [form, setForm] = useState<SeoConfig>(() => structuredClone(seoConfig));
  const [synced, setSynced] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ogPickerOpen, setOgPickerOpen] = useState(false);

  useEffect(() => {
    if (hydrated && !synced) {
      setForm(structuredClone(seoConfig));
      setSynced(true);
    }
  }, [hydrated, synced, seoConfig]);

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    try {
      await updateSeoConfig(form);
      showToast({
        title: "SEO configuration saved",
        description:
          "Metadata templates, robots defaults, and Open Graph settings saved to PostgreSQL.",
      });
    } catch (error) {
      showToast({
        title: "Could not save SEO settings",
        description: error instanceof Error ? error.message : "Save failed.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Search & Social Governance"
        eyebrowColor="#D49E35"
        title="SEO Control Centre"
        description="Configure canonical metadata templates, indexing rules, structured JSON-LD defaults, and Open Graph cards."
        statsStrip={[
          { label: "Article JSON-LD", value: form.enableArticleJsonLd ? "ON" : "OFF", dotColor: "#2F7D75" },
          { label: "FAQ Schema", value: form.enableFaqJsonLd ? "ON" : "OFF", dotColor: "#D49E35" },
        ]}
        actions={
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#BA8726] disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Saving..." : "Save SEO Settings"}</span>
          </button>
        }
      />

      {/* Persistence Info */}
      <div className="flex items-center gap-2.5 rounded-[16px] bg-white px-4 py-3 text-[12.5px] text-[#243332] shadow-[0_6px_18px_-8px_rgba(36,51,50,0.12)]">
        <Info className="h-4 w-4 shrink-0 text-[#D49E35]" />
        <span>
          Global SEO settings are stored in PostgreSQL. Public pages continue using their active metadata pipeline unless explicitly configured to read this override.
        </span>
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-white p-1.5 shadow-[0_6px_18px_-8px_rgba(36,51,50,0.12)]">
        {(
          [
            { key: "global", label: "Global SEO", icon: Globe2 },
            { key: "indexing", label: "Indexing & Sitemap", icon: Bot },
            { key: "content", label: "Content SEO", icon: FileCode2 },
            { key: "social", label: "Social Sharing", icon: Share2 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-4 py-2 text-[11.5px] font-bold uppercase tracking-wider transition-all cursor-pointer",
                active
                  ? "bg-[#3D5251] text-white"
                  : "text-[#566A68] hover:text-[#243332]"
              )}
            >
              <Icon className={cn("h-3.5 w-3.5", active && "text-[#D49E35]")} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* Main Form Card */}
        <div className="rounded-[20px] bg-white p-5 sm:p-6 space-y-5 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
          {tab === "global" && (
            <>
              <h2 className="text-[16px] font-bold text-ink border-b border-border pb-3">
                Global Website Metadata
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Website Title" htmlFor="seo-site-title">
                  <input
                    id="seo-site-title"
                    type="text"
                    value={form.siteTitle}
                    onChange={(e) => setForm({ ...form, siteTitle: e.target.value })}
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                  />
                </FormField>
                <FormField label="Title Template" htmlFor="seo-template">
                  <input
                    id="seo-template"
                    type="text"
                    value={form.titleTemplate}
                    onChange={(e) =>
                      setForm({ ...form, titleTemplate: e.target.value })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 font-mono text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                  />
                </FormField>
              </div>
              <FormField label="Default Meta Description" htmlFor="seo-meta-desc">
                <textarea
                  id="seo-meta-desc"
                  rows={3}
                  value={form.metaDescription}
                  onChange={(e) =>
                    setForm({ ...form, metaDescription: e.target.value })
                  }
                  className="w-full rounded-lg border border-border px-3 py-2 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Canonical Base URL" htmlFor="seo-canon-base">
                  <input
                    id="seo-canon-base"
                    type="url"
                    value={form.canonicalBaseUrl}
                    onChange={(e) =>
                      setForm({ ...form, canonicalBaseUrl: e.target.value })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 font-mono text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                  />
                </FormField>
                <FormField label="Default Open Graph Image" htmlFor="seo-og-default">
                  <div className="flex gap-2">
                    <input
                      id="seo-og-default"
                      type="text"
                      value={form.defaultOgImage}
                      onChange={(e) =>
                        setForm({ ...form, defaultOgImage: e.target.value })
                      }
                      className="h-9 flex-1 rounded-lg border border-border px-2.5 font-mono text-[12px] text-ink"
                    />
                    <button
                      type="button"
                      onClick={() => setOgPickerOpen(true)}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-canvas px-3 text-[12px] font-semibold cursor-pointer"
                    >
                      <ImagePlus className="h-3.5 w-3.5" /> Pick
                    </button>
                  </div>
                </FormField>
              </div>
              <label className="flex items-center justify-between rounded-xl border border-border bg-canvas/50 px-3.5 py-2.5 text-[13px] font-semibold text-ink cursor-pointer">
                <span>Enforce Trailing Slashes on Canonical URLs</span>
                <input
                  type="checkbox"
                  checked={form.trailingSlash}
                  onChange={(e) =>
                    setForm({ ...form, trailingSlash: e.target.checked })
                  }
                  className="h-4 w-4 accent-cobalt"
                />
              </label>
            </>
          )}

          {tab === "indexing" && (
            <>
              <h2 className="text-[16px] font-bold text-ink border-b border-border pb-3">
                Sitemap, RSS &amp; Robots Configuration
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="XML Sitemap Endpoint" htmlFor="seo-sitemap">
                  <input
                    id="seo-sitemap"
                    type="url"
                    value={form.sitemapUrl}
                    onChange={(e) => setForm({ ...form, sitemapUrl: e.target.value })}
                    className="h-9 w-full rounded-lg border border-border px-3 font-mono text-[12px] text-ink"
                  />
                </FormField>
                <FormField label="RSS 2.0 Feed Endpoint" htmlFor="seo-rss">
                  <input
                    id="seo-rss"
                    type="url"
                    value={form.rssUrl}
                    onChange={(e) => setForm({ ...form, rssUrl: e.target.value })}
                    className="h-9 w-full rounded-lg border border-border px-3 font-mono text-[12px] text-ink"
                  />
                </FormField>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex items-center justify-between rounded-xl border border-border bg-canvas/50 px-3.5 py-2.5 text-[13px] font-semibold text-ink cursor-pointer">
                  <span>Allow Search Indexing (index)</span>
                  <input
                    type="checkbox"
                    checked={form.robotsAllowIndex}
                    onChange={(e) =>
                      setForm({ ...form, robotsAllowIndex: e.target.checked })
                    }
                    className="h-4 w-4 accent-cobalt"
                  />
                </label>
                <label className="flex items-center justify-between rounded-xl border border-border bg-canvas/50 px-3.5 py-2.5 text-[13px] font-semibold text-ink cursor-pointer">
                  <span>Allow Link Following (follow)</span>
                  <input
                    type="checkbox"
                    checked={form.robotsAllowFollow}
                    onChange={(e) =>
                      setForm({ ...form, robotsAllowFollow: e.target.checked })
                    }
                    className="h-4 w-4 accent-cobalt"
                  />
                </label>
              </div>
              <FormField label="robots.txt Policy Preview" htmlFor="seo-robots-txt">
                <textarea
                  id="seo-robots-txt"
                  rows={6}
                  value={form.robotsTxtPreview}
                  onChange={(e) =>
                    setForm({ ...form, robotsTxtPreview: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 font-mono text-[12.5px] leading-relaxed text-slate-200"
                />
              </FormField>
            </>
          )}

          {tab === "content" && (
            <>
              <h2 className="text-[16px] font-bold text-ink border-b border-border pb-3">
                Article, Category &amp; Author SEO Templates
              </h2>
              <FormField label="Article SEO Title Pattern" htmlFor="seo-art-tpl">
                <input
                  id="seo-art-tpl"
                  type="text"
                  value={form.articleSeoTemplate}
                  onChange={(e) =>
                    setForm({ ...form, articleSeoTemplate: e.target.value })
                  }
                  className="h-9 w-full rounded-lg border border-border px-3 font-mono text-[12.5px] text-ink"
                />
              </FormField>
              <FormField label="Category SEO Title Pattern" htmlFor="seo-cat-tpl">
                <input
                  id="seo-cat-tpl"
                  type="text"
                  value={form.categorySeoTemplate}
                  onChange={(e) =>
                    setForm({ ...form, categorySeoTemplate: e.target.value })
                  }
                  className="h-9 w-full rounded-lg border border-border px-3 font-mono text-[12.5px] text-ink"
                />
              </FormField>
              <FormField label="Author SEO Title Pattern" htmlFor="seo-au-tpl">
                <input
                  id="seo-au-tpl"
                  type="text"
                  value={form.authorSeoTemplate}
                  onChange={(e) =>
                    setForm({ ...form, authorSeoTemplate: e.target.value })
                  }
                  className="h-9 w-full rounded-lg border border-border px-3 font-mono text-[12.5px] text-ink"
                />
              </FormField>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex items-center justify-between rounded-xl border border-border bg-canvas/50 px-3.5 py-2.5 text-[13px] font-semibold text-ink cursor-pointer">
                  <span>Emit NewsArticle JSON-LD</span>
                  <input
                    type="checkbox"
                    checked={form.enableArticleJsonLd}
                    onChange={(e) =>
                      setForm({ ...form, enableArticleJsonLd: e.target.checked })
                    }
                    className="h-4 w-4 accent-cobalt"
                  />
                </label>
                <label className="flex items-center justify-between rounded-xl border border-border bg-canvas/50 px-3.5 py-2.5 text-[13px] font-semibold text-ink cursor-pointer">
                  <span>Emit FAQPage JSON-LD</span>
                  <input
                    type="checkbox"
                    checked={form.enableFaqJsonLd}
                    onChange={(e) =>
                      setForm({ ...form, enableFaqJsonLd: e.target.checked })
                    }
                    className="h-4 w-4 accent-cobalt"
                  />
                </label>
              </div>
              <div className="border-t border-border pt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-border p-3.5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[12.5px] font-bold text-ink">
                      Category Metadata Coverage
                    </span>
                    <Link
                      href="/admin/categories"
                      className="text-[11.5px] font-semibold text-cobalt hover:underline"
                    >
                      Edit Categories →
                    </Link>
                  </div>
                  <p className="text-[12px] text-muted">
                    All {categories.length} publication beats include dedicated SEO titles and descriptions.
                  </p>
                </div>
                <div className="rounded-xl border border-border p-3.5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[12.5px] font-bold text-ink">
                      Author Profile Coverage
                    </span>
                    <Link
                      href="/admin/authors"
                      className="text-[11.5px] font-semibold text-cobalt hover:underline"
                    >
                      Edit Authors →
                    </Link>
                  </div>
                  <p className="text-[12px] text-muted">
                    {authors.length} author bios carry structured E-E-A-T credentials and social verification.
                  </p>
                </div>
              </div>
            </>
          )}

          {tab === "social" && (
            <>
              <h2 className="text-[16px] font-bold text-ink border-b border-border pb-3">
                Open Graph &amp; Social Card Defaults
              </h2>
              <FormField label="Default Open Graph Title" htmlFor="seo-og-title">
                <input
                  id="seo-og-title"
                  type="text"
                  value={form.defaultOgTitle}
                  onChange={(e) =>
                    setForm({ ...form, defaultOgTitle: e.target.value })
                  }
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                />
              </FormField>
              <FormField label="Default Open Graph Description" htmlFor="seo-og-desc">
                <textarea
                  id="seo-og-desc"
                  rows={3}
                  value={form.defaultOgDescription}
                  onChange={(e) =>
                    setForm({ ...form, defaultOgDescription: e.target.value })
                  }
                  className="w-full rounded-lg border border-border px-3 py-2 text-[13px] text-ink"
                />
              </FormField>
              <FormField label="X / Twitter Handle" htmlFor="seo-tw">
                <input
                  id="seo-tw"
                  type="text"
                  value={form.twitterHandle}
                  onChange={(e) =>
                    setForm({ ...form, twitterHandle: e.target.value })
                  }
                  className="h-9 w-full rounded-lg border border-border px-3 font-mono text-[12.5px] text-ink"
                />
              </FormField>
            </>
          )}
        </div>

        {/* Right Preview Column */}
        <aside className="min-w-0 space-y-5">
          {/* Google Search Snippet */}
          <section className="min-w-0 overflow-hidden rounded-[20px] bg-white p-5 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6C7E7C] mb-3">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#D49E35]" />
              Search Result Preview
            </p>
            <div className="min-w-0 overflow-hidden rounded-[14px] bg-[#F5F8F8] p-4">
              <p className="text-[12px] text-[#2F7D75] break-words [overflow-wrap:anywhere]">
                {form.canonicalBaseUrl}
              </p>
              <p className="mt-0.5 text-[16px] font-semibold text-[#1A0DAB] leading-snug break-words [overflow-wrap:anywhere]">
                {form.siteTitle}
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#566A68] break-words [overflow-wrap:anywhere]">
                {form.metaDescription}
              </p>
            </div>
          </section>

          {/* Social Share Card */}
          <section className="rounded-[20px] bg-white p-5 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C7E7C] mb-3">
              Open Graph Share Card Preview
            </p>
            <div className="overflow-hidden rounded-[16px] bg-[#F5F8F8]">
              <div className="relative aspect-[16/9] w-full bg-[#314342]">
                {form.defaultOgImage && (
                  <Image
                    src={form.defaultOgImage}
                    alt="Default OG Card"
                    fill
                    sizes="380px"
                    className="object-cover"
                  />
                )}
              </div>
              <div className="p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6C7E7C]">
                  klientyora.com · {form.twitterHandle}
                </p>
                <p className="mt-1 text-[14px] font-bold text-[#243332] line-clamp-1">
                  {form.defaultOgTitle}
                </p>
                <p className="mt-0.5 text-[12px] text-[#6C7E7C] line-clamp-2">
                  {form.defaultOgDescription}
                </p>
              </div>
            </div>
          </section>
        </aside>
      </div>

      <ImagePickerModal
        open={ogPickerOpen}
        onClose={() => setOgPickerOpen(false)}
        selectedUrl={form.defaultOgImage}
        onSelect={(media) => setForm({ ...form, defaultOgImage: media.url })}
        title="Select Default Open Graph Image"
      />
    </div>
  );
}
