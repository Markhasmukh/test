"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Mail,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { PageHeader } from "@/components/admin/PageHeader";
import { FormField } from "@/components/admin/FormField";
import { cn } from "@/lib/utils";
import type { CategorySlug, HomepageConfig } from "@/types/admin";

function moveItem<T>(arr: T[], idx: number, dir: "up" | "down"): T[] {
  const target = dir === "up" ? idx - 1 : idx + 1;
  if (target < 0 || target >= arr.length) return arr;
  const copy = [...arr];
  const [item] = copy.splice(idx, 1);
  copy.splice(target, 0, item);
  return copy;
}

export default function HomepageManagementPage() {
  const {
    hydrated,
    homepageConfig,
    articles,
    categories,
    updateHomepageConfig,
  } = useAdminStore();
  const { showToast } = useToast();

  const [config, setConfig] = useState<HomepageConfig>(() =>
    structuredClone(homepageConfig)
  );
  const [synced, setSynced] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addHeroId, setAddHeroId] = useState("");
  const [addTrendId, setAddTrendId] = useState("");

  useEffect(() => {
    if (hydrated && !synced) {
      setConfig(structuredClone(homepageConfig));
      setSynced(true);
    }
  }, [hydrated, synced, homepageConfig]);

  const publishedArticles = articles.filter((a) => a.status === "published");

  function getArticle(id: string) {
    return articles.find((a) => a.id === id);
  }

  function getCategory(slug: CategorySlug) {
    return categories.find((c) => c.slug === slug);
  }

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    try {
      await updateHomepageConfig(config);
      showToast({
        title: "Homepage configuration saved",
        description:
          "Hero slides, trending ranking, category sections, and newsletter banner saved to PostgreSQL.",
      });
    } catch (error) {
      showToast({
        title: "Could not save homepage layout",
        description: error instanceof Error ? error.message : "Save failed.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  const activeHeroArticles = config.heroItems
    .filter((h) => h.enabled)
    .map((h) => getArticle(h.articleId))
    .filter(Boolean);

  const activeTrendingArticles = config.trendingItems
    .filter((t) => t.visible)
    .map((t) => getArticle(t.articleId))
    .filter(Boolean);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Front Page Curation"
        eyebrowColor="#D49E35"
        title="Homepage Management"
        description="Curate hero slides, trending stories, category bands, and newsletter placement without altering public layout code."
        statsStrip={[
          { label: "Hero Slides", value: activeHeroArticles.length, dotColor: "#D49E35" },
          { label: "Trending Picks", value: activeTrendingArticles.length, dotColor: "#3D5251" },
          {
            label: "Active Sections",
            value: config.categorySections.filter((s) => s.enabled).length,
            dotColor: "#2F7D75",
          },
        ]}
        actions={
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#BA8726] disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? "Saving..." : "Save Homepage Layout"}</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_440px]">
        {/* Left: Configuration Controls */}
        <div className="space-y-5">
          {/* 1. Hero Section */}
          <section className="rounded-[20px] bg-white p-5 space-y-4 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#CEDCDA] pb-3">
              <div>
                <h2 className="text-[15.5px] font-bold text-[#243332]">
                  Hero Carousel Slides
                </h2>
                <p className="text-[12px] text-[#6C7E7C]">
                  Featured articles rotated in the lead homepage carousel.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Add article to hero"
                  value={addHeroId}
                  onChange={(e) => setAddHeroId(e.target.value)}
                  className="h-9 max-w-[210px] rounded-full bg-[#E3ECEB] px-3.5 text-[12px] font-semibold text-[#243332] focus:outline-none"
                >
                  <option value="">Select article to add...</option>
                  {publishedArticles
                    .filter(
                      (a) => !config.heroItems.some((h) => h.articleId === a.id)
                    )
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!addHeroId}
                  onClick={() => {
                    if (!addHeroId) return;
                    setConfig((p) => ({
                      ...p,
                      heroItems: [
                        ...p.heroItems,
                        { articleId: addHeroId, enabled: true },
                      ],
                    }));
                    setAddHeroId("");
                  }}
                  className="inline-flex h-9 items-center gap-1 rounded-full bg-[#3D5251] px-3.5 text-[12px] font-bold text-white disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-[#D49E35]" /> Add
                </button>
              </div>
            </div>

            <div className="divide-y divide-dashed divide-[#CEDCDA]">
              {config.heroItems.map((slot, idx) => {
                const art = getArticle(slot.articleId);
                if (!art) return null;
                return (
                  <div
                    key={slot.articleId}
                    className={cn(
                      "flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1",
                      !slot.enabled && "opacity-55"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#3D5251] text-[11px] font-bold text-[#D49E35] tabular-nums">
                        {idx + 1}
                      </span>
                      <div className="relative h-10 w-16 shrink-0 overflow-hidden rounded-[10px] bg-[#E3ECEB]">
                        {art.featuredImage && (
                          <Image
                            src={art.featuredImage}
                            alt={art.title}
                            fill
                            sizes="80px"
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-bold text-[#243332]">
                          {art.title}
                        </p>
                        <p className="text-[11px] text-[#6C7E7C]">{art.subtopic}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((p) => ({
                            ...p,
                            heroItems: moveItem(p.heroItems, idx, "up"),
                          }))
                        }
                        disabled={idx === 0}
                        aria-label="Move hero up"
                        className="rounded p-1.5 text-muted hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((p) => ({
                            ...p,
                            heroItems: moveItem(p.heroItems, idx, "down"),
                          }))
                        }
                        disabled={idx === config.heroItems.length - 1}
                        aria-label="Move hero down"
                        className="rounded p-1.5 text-muted hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((p) => ({
                            ...p,
                            heroItems: p.heroItems.map((h, i) =>
                              i === idx ? { ...h, enabled: !h.enabled } : h
                            ),
                          }))
                        }
                        aria-label={slot.enabled ? "Disable hero item" : "Enable hero item"}
                        className="rounded p-1.5 text-muted hover:bg-slate-100 cursor-pointer"
                      >
                        {slot.enabled ? (
                          <Eye className="h-3.5 w-3.5 text-success" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((p) => ({
                            ...p,
                            heroItems: p.heroItems.filter((_, i) => i !== idx),
                          }))
                        }
                        aria-label="Remove hero item"
                        className="rounded p-1.5 text-muted hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. Trending This Week */}
          <section className="rounded-[20px] bg-white p-5 space-y-4 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#CEDCDA] pb-3">
              <div>
                <h2 className="text-[15.5px] font-bold text-[#243332]">
                  Trending This Week
                </h2>
                <p className="text-[12px] text-[#6C7E7C]">
                  Right-hand top stories column beside the Hero Carousel.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Add trending article"
                  value={addTrendId}
                  onChange={(e) => setAddTrendId(e.target.value)}
                  className="h-9 max-w-[210px] rounded-full bg-[#E3ECEB] px-3.5 text-[12px] font-semibold text-[#243332] focus:outline-none"
                >
                  <option value="">Select article to add...</option>
                  {publishedArticles
                    .filter(
                      (a) => !config.trendingItems.some((t) => t.articleId === a.id)
                    )
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!addTrendId}
                  onClick={() => {
                    if (!addTrendId) return;
                    setConfig((p) => ({
                      ...p,
                      trendingItems: [
                        ...p.trendingItems,
                        { articleId: addTrendId, visible: true },
                      ],
                    }));
                    setAddTrendId("");
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-cobalt-soft px-2.5 text-[12px] font-semibold text-cobalt disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {config.trendingItems.map((slot, idx) => {
                const art = getArticle(slot.articleId);
                if (!art) return null;
                return (
                  <div
                    key={slot.articleId}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-xl border p-2.5",
                      slot.visible
                        ? "border-border bg-white"
                        : "border-border/60 bg-canvas/60 opacity-65"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 text-center font-mono text-[12px] font-bold text-muted">
                        #{idx + 1}
                      </span>
                      <p className="truncate text-[13px] font-semibold text-ink">
                        {art.title}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((p) => ({
                            ...p,
                            trendingItems: moveItem(p.trendingItems, idx, "up"),
                          }))
                        }
                        disabled={idx === 0}
                        className="rounded p-1.5 text-muted hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((p) => ({
                            ...p,
                            trendingItems: moveItem(p.trendingItems, idx, "down"),
                          }))
                        }
                        disabled={idx === config.trendingItems.length - 1}
                        className="rounded p-1.5 text-muted hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((p) => ({
                            ...p,
                            trendingItems: p.trendingItems.map((t, i) =>
                              i === idx ? { ...t, visible: !t.visible } : t
                            ),
                          }))
                        }
                        className="rounded p-1.5 text-muted hover:bg-slate-100 cursor-pointer"
                      >
                        {slot.visible ? (
                          <Eye className="h-3.5 w-3.5 text-success" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((p) => ({
                            ...p,
                            trendingItems: p.trendingItems.filter((_, i) => i !== idx),
                          }))
                        }
                        className="rounded p-1.5 text-muted hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3. Latest Articles + 4. Explore in Depth */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <section className="rounded-[20px] bg-white p-5 space-y-3.5 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
              <h2 className="text-[15.5px] font-bold text-[#243332] border-b border-dashed border-[#CEDCDA] pb-2.5">
                Latest Articles Grid
              </h2>
              <FormField label="Section Title" htmlFor="hp-latest-title">
                <input
                  id="hp-latest-title"
                  type="text"
                  value={config.latestSection.title}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      latestSection: { ...p.latestSection, title: e.target.value },
                    }))
                  }
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
                />
              </FormField>
              <FormField label="Article Count" htmlFor="hp-latest-count">
                <input
                  id="hp-latest-count"
                  type="number"
                  min={4}
                  max={24}
                  step={4}
                  value={config.latestSection.count}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      latestSection: {
                        ...p.latestSection,
                        count: Math.max(4, Math.min(24, Number(e.target.value) || 16)),
                      },
                    }))
                  }
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] tabular-nums focus:outline-none"
                />
              </FormField>
              <label className="flex items-center justify-between rounded-full bg-[#F5F8F8] px-4 py-2.5 text-[12.5px] font-semibold text-[#243332] cursor-pointer">
                <span>Show Category Filter Pills</span>
                <input
                  type="checkbox"
                  checked={config.latestSection.showCategoryTabs}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      latestSection: {
                        ...p.latestSection,
                        showCategoryTabs: e.target.checked,
                      },
                    }))
                  }
                  className="h-4 w-4 accent-[#D49E35]"
                />
              </label>
            </section>

            <section className="rounded-[20px] bg-white p-5 space-y-3.5 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
              <div className="flex items-center justify-between border-b border-dashed border-[#CEDCDA] pb-2.5">
                <h2 className="text-[15.5px] font-bold text-[#243332]">
                  Explore in Depth
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setConfig((p) => ({
                      ...p,
                      exploreInDepth: {
                        ...p.exploreInDepth,
                        visible: !p.exploreInDepth.visible,
                      },
                    }))
                  }
                  className={cn(
                    "rounded-full px-3 py-0.5 text-[11px] font-bold cursor-pointer",
                    config.exploreInDepth.visible
                      ? "bg-[#E5F2EE] text-[#266B62]"
                      : "bg-[#E3ECEB] text-[#6C7E7C]"
                  )}
                >
                  {config.exploreInDepth.visible ? "Visible" : "Hidden"}
                </button>
              </div>
              <div className="space-y-1.5">
                {config.exploreInDepth.categoryOrder.map((slug, idx) => {
                  const cat = getCategory(slug);
                  return (
                    <div
                      key={slug}
                      className="flex items-center justify-between rounded-full bg-[#F5F8F8] px-3.5 py-1.5 text-[12.5px]"
                    >
                      <span className="flex items-center gap-2 font-semibold text-[#243332]">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: cat?.accentHex }}
                        />
                        {cat?.name}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setConfig((p) => ({
                              ...p,
                              exploreInDepth: {
                                ...p.exploreInDepth,
                                categoryOrder: moveItem(
                                  p.exploreInDepth.categoryOrder,
                                  idx,
                                  "up"
                                ),
                              },
                            }))
                          }
                          disabled={idx === 0}
                          className="rounded-full p-1 text-[#6C7E7C] hover:bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfig((p) => ({
                              ...p,
                              exploreInDepth: {
                                ...p.exploreInDepth,
                                categoryOrder: moveItem(
                                  p.exploreInDepth.categoryOrder,
                                  idx,
                                  "down"
                                ),
                              },
                            }))
                          }
                          disabled={
                            idx === config.exploreInDepth.categoryOrder.length - 1
                          }
                          className="rounded-full p-1 text-[#6C7E7C] hover:bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* 5. Category Sections Order & Visibility */}
          <section className="rounded-[20px] bg-white p-5 space-y-3.5 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
            <h2 className="text-[15.5px] font-bold text-[#243332] border-b border-dashed border-[#CEDCDA] pb-2.5">
              Category Sections Display Order
            </h2>
            <div className="space-y-2">
              {config.categorySections.map((sec, idx) => {
                const cat = getCategory(sec.slug);
                return (
                  <div
                    key={sec.slug}
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-3 rounded-[16px] p-3",
                      sec.enabled ? "bg-[#F5F8F8]" : "bg-[#EDF2F2] opacity-60"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-[200px]">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: cat?.accentHex }}
                      />
                      <input
                        type="text"
                        aria-label={`Heading for ${sec.slug}`}
                        value={sec.title}
                        onChange={(e) =>
                          setConfig((p) => ({
                            ...p,
                            categorySections: p.categorySections.map((cs, i) =>
                              i === idx ? { ...cs, title: e.target.value } : cs
                            ),
                          }))
                        }
                        className="h-8 rounded-full bg-white px-3.5 text-[13px] font-semibold text-[#243332] focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-[11.5px] text-[#6C7E7C] flex items-center gap-1.5">
                        Stories:
                        <input
                          type="number"
                          min={2}
                          max={8}
                          value={sec.count}
                          onChange={(e) =>
                            setConfig((p) => ({
                              ...p,
                              categorySections: p.categorySections.map((cs, i) =>
                                i === idx
                                  ? { ...cs, count: Number(e.target.value) || 4 }
                                  : cs
                              ),
                            }))
                          }
                          className="h-7 w-14 rounded-full bg-white px-2 text-center text-[12px] font-semibold text-[#243332] tabular-nums"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((p) => ({
                            ...p,
                            categorySections: moveItem(p.categorySections, idx, "up"),
                          }))
                        }
                        disabled={idx === 0}
                        className="rounded-full p-1.5 text-[#6C7E7C] hover:bg-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((p) => ({
                            ...p,
                            categorySections: moveItem(p.categorySections, idx, "down"),
                          }))
                        }
                        disabled={idx === config.categorySections.length - 1}
                        className="rounded-full p-1.5 text-[#6C7E7C] hover:bg-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((p) => ({
                            ...p,
                            categorySections: p.categorySections.map((cs, i) =>
                              i === idx ? { ...cs, enabled: !cs.enabled } : cs
                            ),
                          }))
                        }
                        className={cn(
                          "rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer",
                          sec.enabled
                            ? "bg-[#E5F2EE] text-[#266B62]"
                            : "bg-white text-[#6C7E7C]"
                        )}
                      >
                        {sec.enabled ? "Enabled" : "Disabled"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 6. Newsletter Banner */}
          <section className="rounded-[20px] bg-white p-5 space-y-3.5 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
            <div className="flex items-center justify-between border-b border-dashed border-[#CEDCDA] pb-2.5">
              <h2 className="text-[15.5px] font-bold text-[#243332]">
                Newsletter Banner
              </h2>
              <button
                type="button"
                onClick={() =>
                  setConfig((p) => ({
                    ...p,
                    newsletterBanner: {
                      ...p.newsletterBanner,
                      enabled: !p.newsletterBanner.enabled,
                    },
                  }))
                }
                className={cn(
                  "rounded-full px-3 py-0.5 text-[11px] font-bold cursor-pointer",
                  config.newsletterBanner.enabled
                    ? "bg-[#E5F2EE] text-[#266B62]"
                    : "bg-[#E3ECEB] text-[#6C7E7C]"
                )}
              >
                {config.newsletterBanner.enabled ? "Enabled" : "Hidden"}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Headline" htmlFor="nl-head">
                <input
                  id="nl-head"
                  type="text"
                  value={config.newsletterBanner.headline}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      newsletterBanner: {
                        ...p.newsletterBanner,
                        headline: e.target.value,
                      },
                    }))
                  }
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
                />
              </FormField>
              <FormField label="CTA Button Label" htmlFor="nl-cta">
                <input
                  id="nl-cta"
                  type="text"
                  value={config.newsletterBanner.ctaLabel}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      newsletterBanner: {
                        ...p.newsletterBanner,
                        ctaLabel: e.target.value,
                      },
                    }))
                  }
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
                />
              </FormField>
            </div>
            <FormField label="Description" htmlFor="nl-desc">
              <input
                id="nl-desc"
                type="text"
                value={config.newsletterBanner.description}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    newsletterBanner: {
                      ...p.newsletterBanner,
                      description: e.target.value,
                    },
                  }))
                }
                className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
              />
            </FormField>
          </section>
        </div>

        {/* Right: Faithful Miniature Public Homepage Preview */}
        <aside className="space-y-4">
          <div className="sticky top-20 overflow-hidden rounded-[20px] bg-white shadow-[0_12px_32px_-12px_rgba(36,51,50,0.2)]">
            <div className="flex items-center justify-between bg-[#3D5251] px-4 py-3.5 text-white">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#D49E35]">
                Live Homepage Wireframe Preview
              </span>
              <span className="text-[11px] text-[#BFD0CE]">klientyora.com</span>
            </div>

            <div className="max-h-[calc(100vh-170px)] overflow-y-auto bg-public-paper p-4 space-y-4 text-public-ink admin-scrollbar">
              {/* Public Masthead */}
              <div className="flex items-center justify-between border-b-2 border-public-ink pb-2">
                <Image
                  src="/images/klientyora-logo.png"
                  alt="Klientyora"
                  width={102}
                  height={22}
                  className="h-4 w-auto object-contain"
                />
                <span className="rounded-full bg-public-vermilion px-2.5 py-0.5 text-[9px] font-bold text-white">
                  Subscribe
                </span>
              </div>

              {/* Hero + Trending Grid */}
              <div className="grid grid-cols-12 gap-2.5">
                <div className="col-span-7 space-y-1.5">
                  {activeHeroArticles[0] ? (
                    <>
                      <div className="relative aspect-[16/9] overflow-hidden rounded-lg bg-slate-900">
                        {activeHeroArticles[0].featuredImage && (
                          <Image
                            src={activeHeroArticles[0].featuredImage}
                            alt={activeHeroArticles[0].title}
                            fill
                            sizes="260px"
                            className="object-cover"
                          />
                        )}
                        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-bold text-white">
                          1/{activeHeroArticles.length}
                        </span>
                      </div>
                      <p className="font-serif text-[12.5px] font-bold leading-snug line-clamp-2">
                        {activeHeroArticles[0].title}
                      </p>
                    </>
                  ) : (
                    <div className="rounded-lg border border-dashed border-slate-400 p-4 text-center text-[11px]">
                      No Hero Slides Enabled
                    </div>
                  )}
                </div>
                <div className="col-span-5 space-y-1.5">
                  <p className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500">
                    Trending ({activeTrendingArticles.length})
                  </p>
                  {activeTrendingArticles.slice(0, 3).map((art) => (
                    <div
                      key={art!.id}
                      className="border-t border-dotted border-slate-400 pt-1 text-[10.5px] font-semibold leading-tight line-clamp-2"
                    >
                      {art!.title}
                    </div>
                  ))}
                </div>
              </div>

              {/* Latest Articles Block */}
              <div className="border-t border-public-ink/25 pt-3">
                <p className="text-center font-serif text-[13px] font-black text-public-crimson">
                  {config.latestSection.title}
                </p>
                <p className="text-center text-[10px] text-slate-600 mt-0.5">
                  Showing {config.latestSection.count} stories
                  {config.latestSection.showCategoryTabs ? " · With category tabs" : ""}
                </p>
              </div>

              {/* Explore in Depth */}
              {config.exploreInDepth.visible && (
                <div className="rounded-xl border border-public-ink bg-white p-3">
                  <p className="text-[9px] font-extrabold uppercase tracking-wider text-public-crimson">
                    Explore in Depth
                  </p>
                  <div className="mt-2 grid grid-cols-6 gap-1">
                    {config.exploreInDepth.categoryOrder.map((slug) => {
                      const c = getCategory(slug);
                      return (
                        <div
                          key={slug}
                          className="h-10 rounded border p-1 flex items-end"
                          style={{
                            borderColor: c?.accentHex,
                            backgroundColor: `${c?.accentHex}18`,
                          }}
                        >
                          <span className="truncate text-[8px] font-bold text-ink">
                            {c?.exploreCardLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Category Sections */}
              <div className="space-y-1.5">
                {config.categorySections
                  .filter((s) => s.enabled)
                  .map((s) => {
                    const cat = getCategory(s.slug);
                    return (
                      <div
                        key={s.slug}
                        className="flex items-center justify-between rounded-lg border border-public-ink/20 bg-white px-3 py-1.5 text-[11px]"
                      >
                        <span
                          className="font-serif font-bold"
                          style={{ color: cat?.accentHex }}
                        >
                          {s.title}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {s.count} stories
                        </span>
                      </div>
                    );
                  })}
              </div>

              {/* Newsletter Banner */}
              {config.newsletterBanner.enabled && (
                <div className="rounded-xl border border-public-ink bg-public-ink p-3 text-white">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-public-vermilion">
                      <Mail className="h-3.5 w-3.5 text-white" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11.5px] font-bold">
                        {config.newsletterBanner.headline}
                      </p>
                      <p className="truncate text-[9.5px] text-slate-300">
                        {config.newsletterBanner.description}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-public-vermilion px-2.5 py-1 text-[9.5px] font-bold text-white">
                      {config.newsletterBanner.ctaLabel}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
