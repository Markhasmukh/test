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
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-ink">
            Media Library
          </h1>
          <p className="mt-0.5 text-[13.5px] text-muted">
            Editorial imagery, author portraits, and brand assets ({media.length} items · local demo assets).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-cobalt px-4 text-[12.5px] font-semibold text-white shadow-sm hover:bg-cobalt-dark self-start sm:self-auto cursor-pointer"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>Upload Media (Demo)</span>
        </button>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-border bg-white p-3.5">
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

        <div className="ml-auto inline-flex rounded-xl border border-border bg-canvas p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            aria-label="Grid view"
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer",
              viewMode === "grid"
                ? "bg-white text-cobalt shadow-xs"
                : "text-muted hover:text-ink"
            )}
          >
            <Grid2X2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-label="List view"
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer",
              viewMode === "list"
                ? "bg-white text-cobalt shadow-xs"
                : "text-muted hover:text-ink"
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
                      "group flex flex-col overflow-hidden rounded-2xl border bg-white text-left transition-all cursor-pointer",
                      active
                        ? "border-cobalt ring-2 ring-cobalt/20 shadow-md"
                        : "border-border hover:border-slate-300"
                    )}
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                      <Image
                        src={item.url}
                        alt={item.alt}
                        fill
                        sizes="280px"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <span className="absolute right-2 top-2 rounded bg-navy/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {item.format}
                      </span>
                    </div>
                    <div className="p-3">
                      <p className="truncate text-[12.5px] font-semibold text-ink">
                        {item.filename}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted tabular-nums">
                        {item.width}×{item.height} · {item.sizeLabel}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-muted/80">
                        {formatDisplayDate(item.uploadedAt)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border bg-white">
              <div className="overflow-x-auto admin-scrollbar">
                <table className="w-full min-w-[600px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border bg-canvas/80 text-[11px] font-bold uppercase tracking-wider text-muted">
                      <th className="px-4 py-3">Asset</th>
                      <th className="px-4 py-3">Dimensions</th>
                      <th className="px-4 py-3">Size</th>
                      <th className="px-4 py-3">Uploaded</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/80">
                    {filtered.map((item) => (
                      <tr
                        key={item.id}
                        onClick={() => selectItem(item)}
                        className={cn(
                          "cursor-pointer transition-colors",
                          selected?.id === item.id
                            ? "bg-cobalt-soft/40"
                            : "hover:bg-cobalt-soft/20"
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
        <aside className="rounded-2xl border border-border bg-white p-5 h-fit xl:sticky xl:top-20">
          {!selected ? (
            <p className="py-12 text-center text-[13px] text-muted">
              Select an image thumbnail to inspect metadata, usage, and URL.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                <h2 className="truncate text-[15px] font-bold text-ink">
                  {selected.filename}
                </h2>
                <span className="rounded bg-canvas px-2 py-0.5 font-mono text-[10.5px] font-bold text-ink border border-border">
                  {selected.format}
                </span>
              </div>

              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-slate-100">
                <Image
                  src={selected.url}
                  alt={selected.alt}
                  fill
                  sizes="340px"
                  className="object-cover"
                />
              </div>

              <dl className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-canvas/60 p-3 text-[12px]">
                <div>
                  <dt className="text-muted">Dimensions</dt>
                  <dd className="font-semibold text-ink tabular-nums">
                    {selected.width} × {selected.height}px
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">File Size</dt>
                  <dd className="font-semibold text-ink tabular-nums">
                    {selected.sizeLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Uploaded</dt>
                  <dd className="font-semibold text-ink">
                    {formatDisplayDate(selected.uploadedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Uploaded By</dt>
                  <dd className="font-semibold text-ink">{selected.uploadedBy}</dd>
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
                  className="w-full rounded-lg border border-border px-3 py-2 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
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
                  className="h-9 w-full rounded-lg border border-border px-3 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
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
                className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-cobalt/30 bg-cobalt-soft text-[12px] font-semibold text-cobalt hover:bg-cobalt hover:text-white transition-colors cursor-pointer"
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

              <div className="flex items-center gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => copyUrl(selected)}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-white text-[12.5px] font-semibold text-ink hover:bg-slate-50 cursor-pointer"
                >
                  {copiedId === selected.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-success" />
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
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-[12.5px] font-semibold text-danger hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Simulated Upload Modal */}
      {uploadOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[2px]"
          onClick={() => setUploadOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Simulated Media Upload"
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold text-ink">
                  Upload Media (Frontend Demo)
                </h2>
                <p className="mt-0.5 text-[12px] text-muted">
                  Simulates adding an image to your editorial session (no remote storage upload occurs).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="rounded-lg p-1 text-muted hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="mt-4 space-y-3.5">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-cobalt/35 bg-cobalt-soft/25 px-4 py-6 text-center hover:bg-cobalt-soft/45 transition-colors"
              >
                <Upload className="h-6 w-6 text-cobalt" />
                <p className="mt-2 text-[13px] font-semibold text-ink">
                  Choose local image preview or use demo sample
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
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
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>

              <FormField label="Alt Text" htmlFor="up-alt">
                <input
                  id="up-alt"
                  type="text"
                  value={uploadAlt}
                  onChange={(e) => setUploadAlt(e.target.value)}
                  placeholder="Describe the image for accessibility..."
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>

              <FormField label="Caption" htmlFor="up-cap">
                <input
                  id="up-cap"
                  type="text"
                  value={uploadCaption}
                  onChange={(e) => setUploadCaption(e.target.value)}
                  placeholder="Optional editorial caption..."
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="h-9 rounded-lg border border-border px-4 text-[12.5px] font-semibold text-ink hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-cobalt px-4 text-[12.5px] font-semibold text-white hover:bg-cobalt-dark cursor-pointer"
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
