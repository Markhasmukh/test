"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Edit3,
  Eye,
  EyeOff,
  FileText,
  ImagePlus,
  Plus,
  Save,
  X,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { PageHeader } from "@/components/admin/PageHeader";
import { FormField } from "@/components/admin/FormField";
import { ImagePickerModal } from "@/components/admin/ImagePicker";
import { cn, formatNumber } from "@/lib/utils";
import type { AdminCategory } from "@/types/admin";

export default function CategoriesPage() {
  const { categories, articles, updateCategory } = useAdminStore();
  const { showToast } = useToast();

  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [saving, setSaving] = useState(false);
  const [newSubtopic, setNewSubtopic] = useState("");
  const [pickerTarget, setPickerTarget] = useState<"hero" | "explore" | null>(null);

  function getStats(slug: AdminCategory["slug"]) {
    const items = articles.filter((a) => a.categorySlug === slug);
    const views = items.reduce((s, a) => s + a.views, 0);
    return { count: items.length, views };
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || saving) return;
    setSaving(true);
    try {
      await updateCategory(editing.slug, editing);
      showToast({
        title: "Category updated",
        description: `Saved editorial metadata and presentation tokens for ${editing.name}.`,
      });
      setEditing(null);
    } catch (error) {
      showToast({
        title: "Could not save category",
        description: error instanceof Error ? error.message : "Database update failed.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Publication Taxonomy"
        eyebrowColor="#D49E35"
        title="Categories"
        description="Manage Klientyora's six brand-approved editorial verticals, subtopics, presentation colors, and SEO metadata."
        statsStrip={[
          { label: "Permanent Beats", value: categories.length, dotColor: "#D49E35" },
          {
            label: "Visible",
            value: categories.filter((c) => c.visible).length,
            dotColor: "#2F7D75",
          },
        ]}
      />

      {/* Distinct Editorial Category Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {categories.map((cat) => {
          const stats = getStats(cat.slug);
          return (
            <article
              key={cat.slug}
              className="group flex flex-col justify-between overflow-hidden rounded-[20px] bg-white shadow-[0_8px_26px_-10px_rgba(36,51,50,0.13)] transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-12px_rgba(36,51,50,0.2)]"
            >
              <div>
                {/* Hero banner preview */}
                <div className="relative h-36 w-full overflow-hidden bg-[#314342]">
                  {cat.heroImage && (
                    <Image
                      src={cat.heroImage}
                      alt={cat.name}
                      fill
                      sizes="440px"
                      className="object-cover opacity-85 transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#243332]/90 via-[#3D5251]/35 to-transparent"
                  />

                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
                    <div>
                      <span
                        className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-white"
                        style={{ backgroundColor: cat.accentHex }}
                      >
                        {cat.navLabel}
                      </span>
                      <h2 className="mt-1.5 text-[18px] font-bold leading-tight text-white">
                        {cat.name}
                      </h2>
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                        cat.visible
                          ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/30"
                          : "bg-white/15 text-slate-300"
                      )}
                    >
                      {cat.visible ? (
                        <>
                          <Eye className="h-3 w-3" /> Visible
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3 w-3" /> Hidden
                        </>
                      )}
                    </span>
                  </div>
                </div>

                {/* Body */}
                <div className="p-5 space-y-3.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-mono text-[#6C7E7C]">/{cat.slug}</span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#243332]">
                      <span
                        className="h-3 w-3 rounded-full border border-black/10"
                        style={{ backgroundColor: cat.accentHex }}
                      />
                      <span className="font-mono text-[11px]">{cat.accentHex}</span>
                    </span>
                  </div>

                  <p className="text-[13px] leading-relaxed text-[#566A68] line-clamp-3">
                    {cat.description}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {cat.subtopics.map((st) => (
                      <span
                        key={st}
                        className="rounded-full bg-[#E3ECEB] px-2.5 py-0.5 text-[11px] font-semibold text-[#3D5251]"
                      >
                        {st}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-dashed border-[#CEDCDA] bg-[#F7FAFA] px-5 py-3">
                <div className="flex items-center gap-3 text-[12px] text-[#6C7E7C] tabular-nums">
                  <span className="inline-flex items-center gap-1 font-bold text-[#243332]">
                    <FileText className="h-3.5 w-3.5 text-[#D49E35]" />
                    {stats.count} articles
                  </span>
                  <span>·</span>
                  <span>{formatNumber(stats.views)} views</span>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing(structuredClone(cat))}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#D49E35] px-4 text-[11.5px] font-bold uppercase tracking-wider text-white hover:bg-[#BA8726] cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Category
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Edit Category Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-[#243332]/55 p-4 backdrop-blur-[2px]"
          onClick={() => setEditing(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Edit Category: ${editing.name}`}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[22px] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#3D5251] px-6 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <span
                  className="h-4 w-4 rounded-full ring-2 ring-white/30"
                  style={{ backgroundColor: editing.accentHex }}
                />
                <h2 className="text-[16px] font-bold text-white">
                  Edit Category · {editing.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close category modal"
                className="rounded-full p-1.5 text-[#BFD0CE] hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveCategory}
              className="flex-1 overflow-y-auto p-6 space-y-5 admin-scrollbar"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Category Name" htmlFor="cat-name" required>
                  <input
                    id="cat-name"
                    type="text"
                    value={editing.name}
                    onChange={(e) =>
                      setEditing({ ...editing, name: e.target.value })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                  />
                </FormField>
                <FormField label="Slug (Canonical)" htmlFor="cat-slug">
                  <input
                    id="cat-slug"
                    type="text"
                    value={editing.slug}
                    disabled
                    className="h-9 w-full rounded-lg border border-border bg-canvas px-3 font-mono text-[12.5px] text-muted"
                  />
                </FormField>
                <FormField label="Short Name" htmlFor="cat-short">
                  <input
                    id="cat-short"
                    type="text"
                    value={editing.shortName}
                    onChange={(e) =>
                      setEditing({ ...editing, shortName: e.target.value })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                  />
                </FormField>
                <FormField label="Navigation Label" htmlFor="cat-nav">
                  <input
                    id="cat-nav"
                    type="text"
                    value={editing.navLabel}
                    onChange={(e) =>
                      setEditing({ ...editing, navLabel: e.target.value })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                  />
                </FormField>
              </div>

              <FormField label="Description" htmlFor="cat-desc">
                <textarea
                  id="cat-desc"
                  rows={2}
                  value={editing.description}
                  onChange={(e) =>
                    setEditing({ ...editing, description: e.target.value })
                  }
                  className="w-full rounded-lg border border-border px-3 py-2 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>

              <FormField label="Editorial Focus" htmlFor="cat-focus">
                <textarea
                  id="cat-focus"
                  rows={2}
                  value={editing.editorialFocus}
                  onChange={(e) =>
                    setEditing({ ...editing, editorialFocus: e.target.value })
                  }
                  className="w-full rounded-lg border border-border px-3 py-2 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>

              {/* Subtopics */}
              <div className="space-y-2">
                <label className="block text-[12px] font-semibold text-ink">
                  Subtopics
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSubtopic}
                    onChange={(e) => setNewSubtopic(e.target.value)}
                    placeholder="Add subtopic..."
                    className="h-8 flex-1 rounded-lg border border-border px-3 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = newSubtopic.trim();
                      if (!val || editing.subtopics.includes(val)) return;
                      setEditing({
                        ...editing,
                        subtopics: [...editing.subtopics, val],
                      });
                      setNewSubtopic("");
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-canvas px-3 text-[12px] font-semibold text-ink cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {editing.subtopics.map((st) => (
                    <span
                      key={st}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-canvas px-2.5 py-0.5 text-[11.5px] font-semibold text-ink"
                    >
                      {st}
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...editing,
                            subtopics: editing.subtopics.filter((s) => s !== st),
                          })
                        }
                        className="text-muted hover:text-danger cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Images + Accent Color + Visibility */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Hero Image" htmlFor="cat-heroimg">
                  <div className="flex gap-2">
                    <input
                      id="cat-heroimg"
                      type="text"
                      value={editing.heroImage}
                      onChange={(e) =>
                        setEditing({ ...editing, heroImage: e.target.value })
                      }
                      className="h-9 flex-1 rounded-lg border border-border px-2.5 font-mono text-[11.5px] text-ink focus:border-cobalt focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setPickerTarget("hero")}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 text-[12px] font-semibold text-ink cursor-pointer"
                    >
                      <ImagePlus className="h-3.5 w-3.5" /> Pick
                    </button>
                  </div>
                </FormField>

                <FormField label="Explore Card Image" htmlFor="cat-expimg">
                  <div className="flex gap-2">
                    <input
                      id="cat-expimg"
                      type="text"
                      value={editing.exploreCardImage}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          exploreCardImage: e.target.value,
                        })
                      }
                      className="h-9 flex-1 rounded-lg border border-border px-2.5 font-mono text-[11.5px] text-ink focus:border-cobalt focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setPickerTarget("explore")}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 text-[12px] font-semibold text-ink cursor-pointer"
                    >
                      <ImagePlus className="h-3.5 w-3.5" /> Pick
                    </button>
                  </div>
                </FormField>

                <FormField label="Category Presentation Color" htmlFor="cat-color">
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Color picker"
                      value={editing.accentHex}
                      onChange={(e) =>
                        setEditing({ ...editing, accentHex: e.target.value })
                      }
                      className="h-9 w-12 cursor-pointer rounded-lg border border-border bg-white p-1"
                    />
                    <input
                      id="cat-color"
                      type="text"
                      value={editing.accentHex}
                      onChange={(e) =>
                        setEditing({ ...editing, accentHex: e.target.value })
                      }
                      className="h-9 flex-1 rounded-lg border border-border px-3 font-mono text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                    />
                  </div>
                </FormField>

                <FormField label="Navigation Visibility">
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({ ...editing, visible: !editing.visible })
                    }
                    className={cn(
                      "flex h-9 w-full items-center justify-between rounded-lg border px-3 text-[12.5px] font-semibold cursor-pointer",
                      editing.visible
                        ? "border-emerald-200 bg-emerald-50 text-success"
                        : "border-border bg-canvas text-muted"
                    )}
                  >
                    <span>
                      {editing.visible
                        ? "Visible on Public Site"
                        : "Hidden from Public Navigation"}
                    </span>
                    {editing.visible ? (
                      <Eye className="h-4 w-4" />
                    ) : (
                      <EyeOff className="h-4 w-4" />
                    )}
                  </button>
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-border pt-4">
                <FormField label="SEO Title" htmlFor="cat-seotitle">
                  <input
                    id="cat-seotitle"
                    type="text"
                    value={editing.seoTitle}
                    onChange={(e) =>
                      setEditing({ ...editing, seoTitle: e.target.value })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                  />
                </FormField>
                <FormField label="Meta Description" htmlFor="cat-seodesc">
                  <input
                    id="cat-seodesc"
                    type="text"
                    value={editing.metaDescription}
                    onChange={(e) =>
                      setEditing({ ...editing, metaDescription: e.target.value })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                  />
                </FormField>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-dashed border-[#CEDCDA] pt-4">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="h-9 rounded-full bg-[#E3ECEB] px-5 text-[12.5px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#D49E35] px-5 text-[12.5px] font-bold text-white hover:bg-[#BA8726] disabled:opacity-60 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? "Saving..." : "Save Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ImagePickerModal
        open={pickerTarget !== null}
        onClose={() => setPickerTarget(null)}
        onSelect={(media) => {
          if (!editing || !pickerTarget) return;
          setEditing(
            pickerTarget === "hero"
              ? { ...editing, heroImage: media.url }
              : { ...editing, exploreCardImage: media.url }
          );
        }}
        title="Select Category Artwork"
      />
    </div>
  );
}
