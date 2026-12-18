"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Check,
  Copy,
  Grid2X2,
  ImagePlus,
  Link2,
  List,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { PageHeader } from "@/components/admin/PageHeader";
import { SearchInput } from "@/components/admin/SearchInput";
import { FilterDropdown } from "@/components/admin/FilterDropdown";
import { FormField } from "@/components/admin/FormField";
import { ConfirmationDialog } from "@/components/admin/ConfirmationDialog";
import { EmptyState } from "@/components/admin/EmptyState";
import { cn, formatDisplayDate } from "@/lib/utils";
import type { AdminMediaItem, MediaFormat } from "@/types/admin";

export default function MediaLibraryPage() {
  const {
    media,
    articles,
    categories,
    authors,
    liveBlogs,
    addMediaItem,
    updateMediaItem,
    deleteMediaItem,
  } = useAdminStore();
  const { showToast } = useToast();

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "name">("newest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedId, setSelectedId] = useState<string | null>(media[0]?.id ?? null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminMediaItem | null>(null);

  // Simulated Upload Modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFilename, setUploadFilename] = useState("");
  const [uploadAlt, setUploadAlt] = useState("");
  const [uploadCaption, setUploadCaption] = useState("");
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState(
    "/images/articles/hero-dev-architecture.jpg"
  );
  const [uploadFormat, setUploadFormat] = useState<MediaFormat>("PNG");
  const [uploadSizeLabel, setUploadSizeLabel] = useState("245 KB");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = media.filter((m) => {
      if (typeFilter === "PNG" || typeFilter === "JPG" || typeFilter === "WEBP") {
        if (m.format !== typeFilter) return false;
      } else if (typeFilter !== "all") {
        if (m.folder !== typeFilter) return false;
      }
      if (!q) return true;
      return (
        m.filename.toLowerCase().includes(q) ||
        m.alt.toLowerCase().includes(q) ||
        m.caption.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name") return a.filename.localeCompare(b.filename);
      if (sortBy === "oldest") return a.uploadedAt.localeCompare(b.uploadedAt);
      return b.uploadedAt.localeCompare(a.uploadedAt);
    });
  }, [media, query, typeFilter, sortBy]);

  const selected = useMemo(
    () => media.find((m) => m.id === selectedId) ?? null,
    [media, selectedId]
  );

  // Editable draft for inspector
  const [editAlt, setEditAlt] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [editingMetaId, setEditingMetaId] = useState<string | null>(null);

  function selectItem(item: AdminMediaItem) {
    setSelectedId(item.id);
    setEditingMetaId(item.id);
    setEditAlt(item.alt);
    setEditCaption(item.caption);
  }

  function getUsage(url: string) {
    const usedInArticles = articles.filter((a) => a.featuredImage === url);
    const usedInCategories = categories.filter(
      (c) => c.heroImage === url || c.exploreCardImage === url
    );
    const usedInAuthors = authors.filter((au) => au.avatar === url);
    const usedInLive = liveBlogs.filter((lb) => lb.coverImage === url);
    return { usedInArticles, usedInCategories, usedInAuthors, usedInLive };
  }

  async function copyUrl(item: AdminMediaItem) {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      showToast({
        title: "Asset URL copied",
        description: item.url,
        variant: "info",
      });
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      showToast({
        title: "Clipboard unavailable",
        description: `Asset path: ${item.url}`,
        variant: "info",
      });
    }
  }

  function handleFileChoose(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadFilename(file.name);
    const ext = file.name.split(".").pop()?.toUpperCase();
    if (ext === "JPG" || ext === "JPEG") setUploadFormat("JPG");
    else if (ext === "WEBP") setUploadFormat("WEBP");
    else setUploadFormat("PNG");
    setUploadSizeLabel(`${Math.max(12, Math.round(file.size / 1024))} KB`);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setUploadPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    const filename =
      uploadFilename.trim() || `editorial-feature-${Date.now().toString().slice(-4)}.png`;
    const created = addMediaItem({
      filename,
      url: uploadPreviewUrl,
      alt: uploadAlt.trim() || filename.replace(/\.[^.]+$/, "").replace(/[-_]/g, " "),
      caption: uploadCaption.trim() || "Simulated demo media upload.",
      width: 1280,
      height: 720,
      sizeBytes: 250000,
      sizeLabel: uploadSizeLabel,
      format: uploadFormat,
      folder: "uploads",
      uploadedBy: "Mark",
    });
    setUploadOpen(false);
    setUploadFilename("");
    setUploadAlt("");
    setUploadCaption("");
    selectItem(created);
    showToast({
      title: "Media added to demo gallery",
      description: `'${created.filename}' is now selectable across editors (local demo only).`,
    });
  }

  const activeAlt = editingMetaId === selected?.id ? editAlt : (selected?.alt ?? "");
  const activeCaption =
    editingMetaId === selected?.id ? editCaption : (selected?.caption ?? "");
  const usage = selected ? getUsage(selected.url) : null;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Visual Assets"
        eyebrowColor="#D49E35"
        title="Media Library"
        description="Manage editorial photography, author portraits, and brand assets (local demo asset catalog)."
        statsStrip={[
          { label: "Total Assets", value: media.length, dotColor: "#D49E35" },
          {
            label: "PNG",
            value: media.filter((m) => m.format === "PNG").length,
            dotColor: "#3D5251",
          },
          {
            label: "JPG",
            value: media.filter((m) => m.format === "JPG").length,
            dotColor: "#2F7D75",
          },
        ]}
        actions={
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#BA8726] cursor-pointer"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Upload Media (Demo)</span>
          </button>
        }
      />

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-[18px] bg-white p-4 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search filename, alt text, or caption..."
          className="w-full sm:w-72"
        />
        <FilterDropdown
          ariaLabel="Filter by type or folder"
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { value: "all", label: "All Media" },
            { value: "PNG", label: "PNG Images" },
            { value: "JPG", label: "JPG Images" },
            { value: "articles", label: "Folder: Articles" },
            { value: "authors", label: "Folder: Authors" },
            { value: "brand", label: "Folder: Brand" },
            { value: "uploads", label: "Folder: Demo Uploads" },
          ]}
        />
        <FilterDropdown
          ariaLabel="Sort media"
          value={sortBy}
          onChange={(v) => setSortBy(v as "newest" | "oldest" | "name")}
          options={[
            { value: "newest", label: "Sort: Newest" },
            { value: "oldest", label: "Sort: Oldest" },
            { value: "name", label: "Sort: Name (A–Z)" },
          ]}
        />

        <div className="ml-auto inline-flex rounded-full bg-[#E3ECEB] p-1">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            aria-label="Grid view"
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-full cursor-pointer transition-colors",
              viewMode === "grid"
                ? "bg-[#3D5251] text-[#D49E35] shadow-xs"
                : "text-[#566A68] hover:text-[#243332]"
            )}
          >
            <Grid2X2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-label="List view"
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-full cursor-pointer transition-colors",
              viewMode === "list"
                ? "bg-[#3D5251] text-[#D49E35] shadow-xs"
                : "text-[#566A68] hover:text-[#243332]"
            )}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Split: Gallery + Inspector */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          {filtered.length === 0 ? (
            <EmptyState
              icon={ImagePlus}
              title="No matching media assets"
              description="Clear search or filter options, or simulate uploading a new editorial image."
            />
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {filtered.map((item) => {
                const active = selected?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectItem(item)}
                    className={cn(
                      "group flex flex-col overflow-hidden rounded-[18px] bg-white text-left transition-all cursor-pointer shadow-[0_6px_20px_-8px_rgba(36,51,50,0.12)]",
                      active
                        ? "ring-2 ring-[#D49E35] shadow-[0_12px_28px_-10px_rgba(212,158,53,0.35)]"
                        : "hover:-translate-y-0.5 hover:shadow-[0_12px_26px_-10px_rgba(36,51,50,0.18)]"
                    )}
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#E3ECEB]">
                      <Image
                        src={item.url}
                        alt={item.alt}
                        fill
                        sizes="280px"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <span
                        className={cn(
                          "absolute right-2.5 top-2.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold text-white shadow",
                          item.format === "PNG"
                            ? "bg-[#3D5251]"
                            : item.format === "JPG"
                              ? "bg-[#D49E35]"
                              : "bg-[#2F7D75]"
                        )}
                      >
                        {item.format}
                      </span>
                    </div>
                    <div className="p-3.5">
                      <p className="truncate text-[12.5px] font-bold text-[#243332]">
                        {item.filename}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#6C7E7C] tabular-nums">
                        {item.width}×{item.height} · {item.sizeLabel}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-[#6C7E7C]/80">
                        {formatDisplayDate(item.uploadedAt)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="overflow-hidden rounded-[18px] bg-white shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
              <div className="overflow-x-auto admin-scrollbar">
                <table className="w-full min-w-[600px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-dashed border-[#CEDCDA] bg-[#F7FAFA] text-[10.5px] font-bold uppercase tracking-wider text-[#6C7E7C]">
                      <th className="px-4 py-3.5">Asset</th>
                      <th className="px-4 py-3.5">Dimensions</th>
                      <th className="px-4 py-3.5">Size</th>
                      <th className="px-4 py-3.5">Uploaded</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-dashed divide-[#CEDCDA]">
                    {filtered.map((item) => (
                      <tr
                        key={item.id}
                        onClick={() => selectItem(item)}
                        className={cn(
                          "cursor-pointer transition-colors",
                          selected?.id === item.id
                            ? "bg-[#FBF4E4]/65"
                            : "hover:bg-[#F5F9F8]"
                        )}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="relative h-10 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-slate-100">
                              <Image
                                src={item.url}
                                alt={item.alt}
                                fill
                                sizes="80px"
                                className="object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-semibold text-ink max-w-[240px]">
                                {item.filename}
                              </p>
                              <p className="truncate text-[11px] text-muted max-w-[240px]">
                                {item.folder} · {item.format}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[12px] text-ink tabular-nums">
                          {item.width}×{item.height}
                        </td>
                        <td className="px-4 py-3 text-[12px] text-muted tabular-nums">
                          {item.sizeLabel}
                        </td>
                        <td className="px-4 py-3 text-[12px] text-muted">
                          {formatDisplayDate(item.uploadedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Details Panel */}
        <aside className="overflow-hidden rounded-[20px] bg-white h-fit xl:sticky xl:top-20 shadow-[0_10px_28px_-12px_rgba(36,51,50,0.16)]">
          <div className="flex items-center justify-between bg-[#3D5251] px-5 py-3.5 text-white">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#D49E35]">
              Asset Inspector
            </span>
            {selected && (
              <span className="rounded-full bg-[#314342] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#F4D078]">
                {selected.format}
              </span>
            )}
          </div>
          <div className="p-5">
          {!selected ? (
            <p className="py-12 text-center text-[13px] text-[#6C7E7C]">
              Select an image thumbnail to inspect metadata, usage, and URL.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-dashed border-[#CEDCDA] pb-3">
                <h2 className="truncate text-[15px] font-bold text-[#243332]">
                  {selected.filename}
                </h2>
                <span className="rounded-full bg-[#E3ECEB] px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-[#3D5251]">
                  {selected.folder}
                </span>
              </div>

              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[14px] bg-[#E3ECEB]">
                <Image
                  src={selected.url}
                  alt={selected.alt}
                  fill
                  sizes="340px"
                  className="object-cover"
                />
              </div>

              <dl className="grid grid-cols-2 gap-2.5 rounded-[14px] bg-[#F5F8F8] p-3 text-[12px]">
                <div>
                  <dt className="text-[#6C7E7C]">Dimensions</dt>
                  <dd className="font-bold text-[#243332] tabular-nums">
                    {selected.width} × {selected.height}px
                  </dd>
                </div>
                <div>
                  <dt className="text-[#6C7E7C]">File Size</dt>
                  <dd className="font-bold text-[#243332] tabular-nums">
                    {selected.sizeLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#6C7E7C]">Uploaded</dt>
                  <dd className="font-bold text-[#243332]">
                    {formatDisplayDate(selected.uploadedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#6C7E7C]">Uploaded By</dt>
                  <dd className="font-bold text-[#243332]">{selected.uploadedBy}</dd>
                </div>
              </dl>

              <FormField label="Alt Text" htmlFor="med-alt">
                <textarea
                  id="med-alt"
                  rows={2}
                  value={activeAlt}
                  onChange={(e) => {
                    setEditingMetaId(selected.id);
                    setEditAlt(e.target.value);
                  }}
                  className="w-full rounded-[14px] bg-[#E3ECEB] px-3.5 py-2 text-[12.5px] text-[#243332] focus:outline-none"
                />
              </FormField>

              <FormField label="Caption" htmlFor="med-cap">
                <input
                  id="med-cap"
                  type="text"
                  value={activeCaption}
                  onChange={(e) => {
                    setEditingMetaId(selected.id);
                    setEditCaption(e.target.value);
                  }}
                  className="h-9 w-full rounded-full bg-[#E3ECEB] px-3.5 text-[12.5px] text-[#243332] focus:outline-none"
                />
              </FormField>

              <button
                type="button"
                onClick={() => {
                  updateMediaItem(selected.id, {
                    alt: activeAlt,
                    caption: activeCaption,
                  });
                  showToast({
                    title: "Media metadata updated",
                    description: `Saved alt text and caption for ${selected.filename}.`,
                  });
                }}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-[#D49E35] text-[12px] font-bold uppercase tracking-wider text-white hover:bg-[#BA8726] transition-colors cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                Save Metadata
              </button>

              {/* Usage Information */}
              {usage && (
                <div className="rounded-xl border border-border bg-canvas/50 p-3 space-y-2">
                  <p className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-muted">
                    <Link2 className="h-3.5 w-3.5 text-cobalt" />
                    Used In
                  </p>
                  {usage.usedInArticles.length === 0 &&
                  usage.usedInCategories.length === 0 &&
                  usage.usedInAuthors.length === 0 &&
                  usage.usedInLive.length === 0 ? (
                    <p className="text-[12px] text-muted">
                      Unused in current editorial slots.
                    </p>
                  ) : (
                    <ul className="space-y-1 text-[12px]">
                      {usage.usedInArticles.map((art) => (
                        <li key={art.id}>
                          <Link
                            href={`/admin/articles/${art.id}/edit`}
                            className="block truncate font-semibold text-cobalt hover:underline"
                          >
                            Article: {art.title}
                          </Link>
                        </li>
                      ))}
                      {usage.usedInCategories.map((cat) => (
                        <li key={cat.slug} className="truncate font-medium text-ink">
                          Category: {cat.name}
                        </li>
                      ))}
                      {usage.usedInAuthors.map((au) => (
                        <li key={au.id} className="truncate font-medium text-ink">
                          Author Portrait: {au.name}
                        </li>
                      ))}
                      {usage.usedInLive.map((lb) => (
                        <li key={lb.id} className="truncate font-medium text-ink">
                          Live Blog: {lb.title}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2 pt-3 border-t border-dashed border-[#CEDCDA]">
                <button
                  type="button"
                  onClick={() => copyUrl(selected)}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#E3ECEB] text-[12px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
                >
                  {copiedId === selected.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#2F7D75]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy URL
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(selected)}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#FBECE9] px-4 text-[12px] font-bold text-[#C95D4E] hover:bg-[#F5D6D0] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          )}
          </div>
        </aside>
      </div>

      {/* Simulated Upload Modal */}
      {uploadOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-[#243332]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setUploadOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Simulated Media Upload"
        >
          <div
            className="w-full max-w-md rounded-[22px] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold text-[#243332]">
                  Upload Media (Frontend Demo)
                </h2>
                <p className="mt-0.5 text-[12px] text-[#6C7E7C]">
                  Simulates adding an image to your editorial session (no remote storage upload occurs).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="rounded-full p-1.5 text-[#6C7E7C] hover:bg-[#E3ECEB] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="mt-4 space-y-3.5">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="flex cursor-pointer flex-col items-center justify-center rounded-[16px] border-2 border-dashed border-[#CEDCDA] bg-[#F5F8F8] px-4 py-6 text-center hover:bg-[#E3ECEB] transition-colors"
              >
                <Upload className="h-6 w-6 text-[#D49E35]" />
                <p className="mt-2 text-[13px] font-bold text-[#243332]">
                  Choose local image preview or use demo sample
                </p>
                <p className="mt-0.5 text-[11px] text-[#6C7E7C]">
                  PNG, JPG, or WEBP · Kept strictly in browser memory
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChoose}
                  className="hidden"
                />
              </div>

              <FormField label="Filename" htmlFor="up-fn">
                <input
                  id="up-fn"
                  type="text"
                  value={uploadFilename}
                  onChange={(e) => setUploadFilename(e.target.value)}
                  placeholder="e.g. distributed-tracing-diagram.png"
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
                />
              </FormField>

              <FormField label="Alt Text" htmlFor="up-alt">
                <input
                  id="up-alt"
                  type="text"
                  value={uploadAlt}
                  onChange={(e) => setUploadAlt(e.target.value)}
                  placeholder="Describe the image for accessibility..."
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
                />
              </FormField>

              <FormField label="Caption" htmlFor="up-cap">
                <input
                  id="up-cap"
                  type="text"
                  value={uploadCaption}
                  onChange={(e) => setUploadCaption(e.target.value)}
                  placeholder="Optional editorial caption..."
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
                />
              </FormField>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="h-9 rounded-full bg-[#E3ECEB] px-5 text-[12.5px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[#D49E35] px-5 text-[12.5px] font-bold text-white hover:bg-[#BA8726] cursor-pointer"
                >
                  Add to Library
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteMediaItem(deleteTarget.id);
          if (selectedId === deleteTarget.id) setSelectedId(null);
          showToast({
            title: "Media asset deleted (Demo)",
            description: `Removed '${deleteTarget.filename}' from demo gallery.`,
            variant: "info",
          });
        }}
        title="Remove media item?"
        description="Removes this asset from your local Media Library gallery."
        confirmLabel="Delete Asset"
        variant="danger"
      />
    </div>
  );
}
