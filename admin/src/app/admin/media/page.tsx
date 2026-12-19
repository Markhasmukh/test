"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  FileImage,
  Grid2X2,
  ImagePlus,
  Link2,
  List,
  Loader2,
  RefreshCw,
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
import {
  deleteMediaAsset,
  describeDeleteOutcome,
  formatBytes,
  uploadMediaFile,
  validateClientImageFile,
} from "@/lib/media-client";
import { cn, formatDisplayDate } from "@/lib/utils";
import type {
  AdminMediaItem,
  MediaEncodingPreference,
  MediaFolder,
} from "@/types/admin";

interface QueuedUpload {
  localId: string;
  file: File;
  previewUrl: string;
  alt: string;
  caption: string;
  status: "queued" | "uploading" | "processing" | "done" | "error";
  progress: number;
  error?: string;
  result?: AdminMediaItem;
}

const ACCEPTED_TYPES =
  ".jpg,.jpeg,.png,.webp,.avif,.gif,image/jpeg,image/png,image/webp,image/avif,image/gif";

export default function MediaLibraryPage() {
  const {
    media,
    mediaLoading,
    mediaError,
    cdnConfigured,
    refreshMedia,
    articles,
    categories,
    authors,
    liveBlogs,
    registerUploadedMedia,
    updateMediaItem,
    deleteMediaItem,
  } = useAdminStore();
  const { showToast } = useToast();

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "name" | "largest">(
    "newest"
  );
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedId, setSelectedId] = useState<string | null>(
    media[0]?.id ?? null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminMediaItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [savingMeta, setSavingMeta] = useState(false);
  const [invalidationWarnings, setInvalidationWarnings] = useState<
    Array<{ id: string; filename: string; code: string; message: string }>
  >([]);
  const [retryingInvalidationId, setRetryingInvalidationId] = useState<string | null>(null);

  // Drag-and-drop multi-file uploader state
  const [uploadPanelOpen, setUploadPanelOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadFolder, setUploadFolder] = useState<MediaFolder>("uploads");
  const [encodingPreference, setEncodingPreference] =
    useState<MediaEncodingPreference>("auto");
  const [queue, setQueue] = useState<QueuedUpload[]>([]);
  const [uploadingBatch, setUploadingBatch] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = media.filter((m) => {
      if (typeFilter === "s3") {
        if (m.storageSource !== "s3") return false;
      } else if (
        typeFilter === "AVIF" ||
        typeFilter === "PNG" ||
        typeFilter === "JPG" ||
        typeFilter === "WEBP" ||
        typeFilter === "GIF"
      ) {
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
      if (sortBy === "largest") return b.sizeBytes - a.sizeBytes;
      return b.uploadedAt.localeCompare(a.uploadedAt);
    });
  }, [media, query, typeFilter, sortBy]);

  const selected = useMemo(
    () => media.find((m) => m.id === selectedId) ?? filtered[0] ?? null,
    [media, selectedId, filtered]
  );

  // Editable draft for inspector
  const [editAlt, setEditAlt] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [editFolder, setEditFolder] = useState<MediaFolder>("uploads");
  const [editingMetaId, setEditingMetaId] = useState<string | null>(null);

  function selectItem(item: AdminMediaItem) {
    setSelectedId(item.id);
    setEditingMetaId(item.id);
    setEditAlt(item.alt);
    setEditCaption(item.caption);
    setEditFolder(item.folder);
  }

  function getUsage(item: AdminMediaItem) {
    const candidates = new Set([item.url, item.cdnUrl ?? ""].filter(Boolean));
    const matches = (val: string | undefined) => Boolean(val && candidates.has(val));
    const usedInArticles = articles.filter((a) => matches(a.featuredImage));
    const usedInCategories = categories.filter(
      (c) => matches(c.heroImage) || matches(c.exploreCardImage)
    );
    const usedInAuthors = authors.filter((au) => matches(au.avatar));
    const usedInLive = liveBlogs.filter((lb) => matches(lb.coverImage));
    return { usedInArticles, usedInCategories, usedInAuthors, usedInLive };
  }

  async function copyUrl(item: AdminMediaItem) {
    const targetUrl = item.cdnUrl ?? item.url;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopiedId(item.id);
      showToast({
        title: item.cdnUrl ? "CDN URL copied" : "Preview URL copied",
        description: targetUrl,
        variant: "info",
      });
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      showToast({
        title: "Clipboard unavailable",
        description: `Asset path: ${targetUrl}`,
        variant: "info",
      });
    }
  }

  function enqueueFiles(files: FileList | File[]) {
    const list = Array.from(files);
    if (!list.length) return;
    setUploadPanelOpen(true);

    const added: QueuedUpload[] = list.map((file) => {
      const validationError = validateClientImageFile(file);
      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);
      const defaultAlt = file.name
        .replace(/\.[^.]+$/, "")
        .replace(/[-_]+/g, " ")
        .trim();

      return {
        localId: `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        previewUrl,
        alt: defaultAlt,
        caption: "",
        status: validationError ? "error" : "queued",
        progress: 0,
        error: validationError ?? undefined,
      };
    });

    setQueue((prev) => [...prev, ...added]);
  }

  function removeQueuedItem(localId: string) {
    setQueue((prev) => {
      const target = prev.find((q) => q.localId === localId);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((q) => q.localId !== localId);
    });
  }

  function clearFinishedQueue() {
    setQueue((prev) => {
      const keep: QueuedUpload[] = [];
      for (const item of prev) {
        if (item.status === "done") {
          URL.revokeObjectURL(item.previewUrl);
          previewUrlsRef.current.delete(item.previewUrl);
        } else {
          keep.push(item);
        }
      }
      return keep;
    });
  }

  async function processUploadQueue() {
    const pending = queue.filter((q) => q.status === "queued" || q.status === "error");
    const validPending = pending.filter((q) => !validateClientImageFile(q.file));
    if (!validPending.length || uploadingBatch) return;

    setUploadingBatch(true);
    let successCount = 0;
    let failCount = 0;
    let lastUploaded: AdminMediaItem | null = null;

    for (const item of validPending) {
      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? { ...q, status: "uploading", progress: 0, error: undefined }
            : q
        )
      );

      try {
        const uploaded = await uploadMediaFile(
          item.file,
          {
            alt: item.alt,
            caption: item.caption,
            folder: uploadFolder,
            uploadedBy: "Mark",
            encodingPreference,
          },
          (ev) => {
            setQueue((prev) =>
              prev.map((q) =>
                q.localId === item.localId
                  ? {
                      ...q,
                      status: ev.phase === "processing" ? "processing" : "uploading",
                      progress: ev.percent,
                    }
                  : q
              )
            );
          }
        );

        registerUploadedMedia(uploaded);
        lastUploaded = uploaded;
        successCount += 1;

        setQueue((prev) =>
          prev.map((q) =>
            q.localId === item.localId
              ? { ...q, status: "done", progress: 100, result: uploaded }
              : q
          )
        );
      } catch (error) {
        failCount += 1;
        const msg = error instanceof Error ? error.message : "Upload failed.";
        setQueue((prev) =>
          prev.map((q) =>
            q.localId === item.localId
              ? { ...q, status: "error", progress: 0, error: msg }
              : q
          )
        );
      }
    }

    setUploadingBatch(false);
    if (lastUploaded) {
      selectItem(lastUploaded);
    }

    if (successCount > 0 && failCount === 0) {
      showToast({
        title: `Optimized & uploaded ${successCount} image${successCount > 1 ? "s" : ""}`,
        description: "Converted to verified AVIF, uploaded to S3, and saved to PostgreSQL.",
      });
    } else if (successCount > 0 && failCount > 0) {
      showToast({
        title: `${successCount} uploaded, ${failCount} failed`,
        description: "Review individual upload errors in the queue.",
        variant: "info",
      });
    } else if (failCount > 0) {
      showToast({
        title: "Upload failed",
        description: "Fix or remove failed files in the queue.",
        variant: "error",
      });
    }
  }

  async function handleSaveMetadata() {
    if (!selected) return;
    setSavingMeta(true);
    try {
      await updateMediaItem(selected.id, {
        alt: activeAlt,
        caption: activeCaption,
        folder: activeFolder,
      });
      showToast({
        title: "Media metadata saved",
        description: `Updated alt text, caption, and folder for ${selected.filename}.`,
      });
    } catch (error) {
      showToast({
        title: "Failed to save metadata",
        description: error instanceof Error ? error.message : "Unexpected error.",
        variant: "error",
      });
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const result = await deleteMediaItem(deleteTarget.id);
      if (selectedId === deleteTarget.id) setSelectedId(null);
      const notice = describeDeleteOutcome(result);
      showToast({
        title: notice.title,
        description: notice.description,
        variant: notice.variant,
      });
      if (result.cdn.status === "failed") {
        const failedCdn = result.cdn;
        setInvalidationWarnings((prev) => [
          {
            id: deleteTarget.id,
            filename: deleteTarget.filename,
            code: failedCdn.code,
            message: failedCdn.message,
          },
          ...prev.filter((w) => w.id !== deleteTarget.id),
        ]);
      } else {
        setInvalidationWarnings((prev) => prev.filter((w) => w.id !== deleteTarget.id));
      }
      setDeleteTarget(null);
    } catch (error) {
      showToast({
        title: "Delete failed",
        description: error instanceof Error ? error.message : "Could not delete asset.",
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  }

  async function handleRetryInvalidation(warning: {
    id: string;
    filename: string;
    code: string;
    message: string;
  }) {
    setRetryingInvalidationId(warning.id);
    try {
      const result = await deleteMediaAsset(warning.id);
      const notice = describeDeleteOutcome(result);
      showToast({
        title: notice.title,
        description: notice.description,
        variant: notice.variant,
      });
      if (result.cdn.status === "failed") {
        const failedCdn = result.cdn;
        setInvalidationWarnings((prev) =>
          prev.map((item) =>
            item.id === warning.id
              ? { ...item, code: failedCdn.code, message: failedCdn.message }
              : item
          )
        );
      } else {
        setInvalidationWarnings((prev) => prev.filter((item) => item.id !== warning.id));
      }
    } catch (error) {
      showToast({
        title: "Invalidation retry failed",
        description: error instanceof Error ? error.message : "Could not retry CDN invalidation.",
        variant: "error",
      });
    } finally {
      setRetryingInvalidationId(null);
    }
  }

  const activeAlt = editingMetaId === selected?.id ? editAlt : (selected?.alt ?? "");
  const activeCaption =
    editingMetaId === selected?.id ? editCaption : (selected?.caption ?? "");
  const activeFolder =
    editingMetaId === selected?.id ? editFolder : (selected?.folder ?? "uploads");
  const usage = selected ? getUsage(selected) : null;
  const s3Count = media.filter((m) => m.storageSource === "s3").length;
  const avifCount = media.filter((m) => m.format === "AVIF").length;
  const readyToUploadCount = queue.filter(
    (q) => (q.status === "queued" || q.status === "error") && !validateClientImageFile(q.file)
  ).length;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Visual Assets"
        eyebrowColor="#D49E35"
        title="Media Library"
        description="Upload, validate, optimize to AVIF, and manage S3-backed editorial images."
        statsStrip={[
          { label: "Total Assets", value: media.length, dotColor: "#D49E35" },
          { label: "S3 Uploaded", value: s3Count, dotColor: "#2F7D75" },
          { label: "AVIF", value: avifCount, dotColor: "#3D5251" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshMedia()}
              disabled={mediaLoading}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#E3ECEB] px-4 text-[12px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", mediaLoading && "animate-spin")}
                aria-hidden="true"
              />
              <span>Sync</span>
            </button>
            <button
              type="button"
              onClick={() => setUploadPanelOpen((v) => !v)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#BA8726] cursor-pointer"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{uploadPanelOpen ? "Hide Uploader" : "Upload Images"}</span>
            </button>
          </div>
        }
      />

      {/* CDN / Backend status banners */}
      {!cdnConfigured && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-[#D49E35]/35 bg-[#FBF4E4] px-4 py-3 text-[12.5px] text-[#5B4310]">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 shrink-0 text-[#B7821B]" aria-hidden="true" />
            <span>
              <strong>CDN domain pending:</strong> Set{" "}
              <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11.5px]">
                MEDIA_CDN_URL
              </code>{" "}
              once CloudFront is configured. Uploaded AVIF previews currently render through the
              authenticated admin proxy (<code className="font-mono text-[11.5px]">/api/media/[id]/file</code>), never Base64 or raw S3 URLs.
            </span>
          </div>
        </div>
      )}

      {mediaError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#C95D4E]/35 bg-[#FBECE9] px-4 py-3 text-[12.5px] text-[#8E3528]">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Backend Media API notice:</strong> {mediaError}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void refreshMedia()}
            className="rounded-full bg-white px-3 py-1 text-[11.5px] font-bold text-[#8E3528] shadow-xs hover:bg-[#F5D6D0] cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {invalidationWarnings.map((warning) => (
        <div
          key={warning.id}
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#C95D4E]/45 bg-[#FBECE9] px-4 py-3 text-[12.5px] text-[#8E3528]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>CDN invalidation failed for {warning.filename}:</strong>{" "}
              {warning.message} ({warning.code}). S3 objects are deleted, but the old CDN URL may still serve the image.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={retryingInvalidationId === warning.id}
              onClick={() => void handleRetryInvalidation(warning)}
              className="rounded-full bg-white px-3 py-1 text-[11.5px] font-bold text-[#8E3528] shadow-xs hover:bg-[#F5D6D0] cursor-pointer disabled:opacity-60"
            >
              {retryingInvalidationId === warning.id ? "Retrying..." : "Retry Invalidation"}
            </button>
            <button
              type="button"
              aria-label={`Dismiss CDN warning for ${warning.filename}`}
              onClick={() =>
                setInvalidationWarnings((prev) => prev.filter((item) => item.id !== warning.id))
              }
              className="rounded-full p-1 text-[#8E3528] hover:bg-[#F5D6D0] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      ))}

      {/* Multi-file Drag & Drop Upload Engine */}
      {uploadPanelOpen && (
        <section
          aria-label="Image Upload Engine"
          className="rounded-[22px] bg-white p-5 shadow-[0_10px_30px_-12px_rgba(36,51,50,0.16)] space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15.5px] font-bold text-[#243332]">
                Upload &amp; Optimize Images to AVIF
              </h2>
              <p className="text-[12px] text-[#6C7E7C]">
                Validates signature &amp; pixels, corrects EXIF orientation, converts to verified AVIF + thumbnail, and stores in S3 + PostgreSQL.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <FilterDropdown
                ariaLabel="Upload folder"
                value={uploadFolder}
                onChange={(v) => setUploadFolder(v as MediaFolder)}
                options={[
                  { value: "uploads", label: "Folder: Uploads" },
                  { value: "articles", label: "Folder: Articles" },
                  { value: "authors", label: "Folder: Authors" },
                  { value: "categories", label: "Folder: Categories" },
                  { value: "brand", label: "Folder: Brand (Lossless)" },
                ]}
              />
              <FilterDropdown
                ariaLabel="AVIF encoding mode"
                value={encodingPreference}
                onChange={(v) =>
                  setEncodingPreference(v as MediaEncodingPreference)
                }
                options={[
                  { value: "auto", label: "Quality: Smart Auto" },
                  { value: "visually_lossless", label: "Quality: Visually Lossless" },
                  { value: "lossless", label: "Quality: Lossless AVIF" },
                ]}
              />
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setDragActive(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (e.dataTransfer.files?.length) {
                enqueueFiles(e.dataTransfer.files);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center rounded-[18px] border-2 border-dashed px-6 py-8 text-center transition-colors",
              dragActive
                ? "border-[#D49E35] bg-[#FBF4E4]"
                : "border-[#CEDCDA] bg-[#F5F8F8] hover:bg-[#E3ECEB]"
            )}
          >
            <Upload className="h-7 w-7 text-[#D49E35]" aria-hidden="true" />
            <p className="mt-2.5 text-[13.5px] font-bold text-[#243332]">
              Drag &amp; drop images here, or click to browse multiple files
            </p>
            <p className="mt-1 text-[11.5px] text-[#6C7E7C]">
              JPEG, PNG, WebP, AVIF, or GIF · Max 10 MB per file · SVG &amp; invalid files blocked
            </p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPTED_TYPES}
              onChange={(e) => {
                if (e.target.files?.length) enqueueFiles(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
          </div>

          {queue.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12px] font-bold text-[#243332]">
                  Upload Queue ({queue.length})
                </p>
                <div className="flex items-center gap-2">
                  {queue.some((q) => q.status === "done") && (
                    <button
                      type="button"
                      onClick={clearFinishedQueue}
                      className="h-8 rounded-full bg-[#E3ECEB] px-3.5 text-[11.5px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
                    >
                      Clear Completed
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={readyToUploadCount === 0 || uploadingBatch}
                    onClick={() => void processUploadQueue()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#D49E35] px-4 text-[11.5px] font-bold uppercase tracking-wider text-white hover:bg-[#BA8726] disabled:opacity-50 cursor-pointer"
                  >
                    {uploadingBatch ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5" />
                        Upload {readyToUploadCount || ""} to S3
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {queue.map((item) => {
                  const savings =
                    item.result?.originalSizeBytes && item.result.sizeBytes
                      ? Math.round(
                          ((item.result.originalSizeBytes - item.result.sizeBytes) /
                            item.result.originalSizeBytes) *
                            100
                        )
                      : null;

                  return (
                    <div
                      key={item.localId}
                      className="flex gap-3 rounded-[16px] border border-[#DCE6E5] bg-[#FAFBFB] p-3"
                    >
                      <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-[#E3ECEB]">
                        {/* Local object URL preview (never Base64) */}
                        <Image
                          src={item.previewUrl}
                          alt={item.alt || item.file.name}
                          fill
                          unoptimized
                          sizes="96px"
                          className="object-cover"
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-[12.5px] font-bold text-[#243332]">
                              {item.file.name}
                            </p>
                            <p className="text-[11px] text-[#6C7E7C] tabular-nums">
                              Source: {formatBytes(item.file.size)}
                              {item.result && (
                                <>
                                  {" → "}
                                  <strong className="text-[#2F7D75]">
                                    AVIF {item.result.sizeLabel}
                                  </strong>
                                  {savings !== null && ` (${savings >= 0 ? `-${savings}%` : `+${Math.abs(savings)}%`})`}
                                  {` · ${item.result.width}×${item.result.height}`}
                                </>
                              )}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={item.status === "uploading" || item.status === "processing"}
                            onClick={() => removeQueuedItem(item.localId)}
                            aria-label={`Remove ${item.file.name}`}
                            className="rounded-full p-1 text-[#6C7E7C] hover:bg-[#E3ECEB] disabled:opacity-40 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {item.status === "queued" && (
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              value={item.alt}
                              onChange={(e) =>
                                setQueue((prev) =>
                                  prev.map((q) =>
                                    q.localId === item.localId
                                      ? { ...q, alt: e.target.value }
                                      : q
                                  )
                                )
                              }
                              placeholder="Alt text..."
                              className="h-7 rounded-full bg-white px-2.5 text-[11.5px] text-[#243332] border border-[#DCE6E5] focus:outline-none"
                            />
                            <input
                              type="text"
                              value={item.caption}
                              onChange={(e) =>
                                setQueue((prev) =>
                                  prev.map((q) =>
                                    q.localId === item.localId
                                      ? { ...q, caption: e.target.value }
                                      : q
                                  )
                                )
                              }
                              placeholder="Caption (optional)..."
                              className="h-7 rounded-full bg-white px-2.5 text-[11.5px] text-[#243332] border border-[#DCE6E5] focus:outline-none"
                            />
                          </div>
                        )}

                        {(item.status === "uploading" || item.status === "processing") && (
                          <div className="space-y-1">
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DCE6E5]">
                              <div
                                className="h-full bg-[#D49E35] transition-all"
                                style={{ width: `${item.progress}%` }}
                              />
                            </div>
                            <p className="text-[10.5px] font-semibold text-[#6C7E7C]">
                              {item.status === "processing"
                                ? "Decoding, converting to AVIF & uploading to S3..."
                                : `Uploading ${item.progress}%`}
                            </p>
                          </div>
                        )}

                        {item.status === "done" && item.result && (
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#2F7D75]">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              Ready ({item.result.encodingMode === "lossless" ? "Lossless AVIF" : "Visually Lossless AVIF"})
                            </span>
                          </div>
                        )}

                        {item.status === "error" && (
                          <div className="flex items-start gap-1.5 text-[11px] font-semibold text-[#C95D4E]">
                            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>{item.error}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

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
            { value: "s3", label: "S3 Uploaded Only" },
            { value: "AVIF", label: "AVIF Images" },
            { value: "PNG", label: "PNG Images" },
            { value: "JPG", label: "JPG Images" },
            { value: "WEBP", label: "WEBP Images" },
            { value: "articles", label: "Folder: Articles" },
            { value: "authors", label: "Folder: Authors" },
            { value: "categories", label: "Folder: Categories" },
            { value: "brand", label: "Folder: Brand" },
            { value: "uploads", label: "Folder: Uploads" },
          ]}
        />
        <FilterDropdown
          ariaLabel="Sort media"
          value={sortBy}
          onChange={(v) =>
            setSortBy(v as "newest" | "oldest" | "name" | "largest")
          }
          options={[
            { value: "newest", label: "Sort: Newest" },
            { value: "oldest", label: "Sort: Oldest" },
            { value: "name", label: "Sort: Name (A–Z)" },
            { value: "largest", label: "Sort: Largest Size" },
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
              description="Clear search or filter options, or upload new images above."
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
                        src={item.thumbnailUrl ?? item.url}
                        alt={item.alt || item.filename}
                        fill
                        unoptimized
                        sizes="280px"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <span
                        className={cn(
                          "absolute right-2.5 top-2.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold text-white shadow",
                          item.format === "AVIF"
                            ? "bg-[#2F7D75]"
                            : item.format === "PNG"
                              ? "bg-[#3D5251]"
                              : item.format === "JPG"
                                ? "bg-[#D49E35]"
                                : "bg-[#566A68]"
                        )}
                      >
                        {item.format}
                      </span>
                      {item.storageSource === "s3" && (
                        <span className="absolute left-2.5 top-2.5 rounded-full bg-[#243332]/85 px-2 py-0.5 text-[9.5px] font-bold text-[#F4D078]">
                          S3
                        </span>
                      )}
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
                                src={item.thumbnailUrl ?? item.url}
                                alt={item.alt || item.filename}
                                fill
                                unoptimized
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
                                {item.storageSource === "s3" ? " · S3" : ""}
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
                    alt={selected.alt || selected.filename}
                    fill
                    unoptimized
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
                      {selected.originalSizeBytes ? (
                        <span className="block text-[10.5px] font-medium text-[#6C7E7C]">
                          from {formatBytes(selected.originalSizeBytes)} ({selected.originalFormat ?? "SRC"})
                        </span>
                      ) : null}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6C7E7C]">Uploaded</dt>
                    <dd className="font-bold text-[#243332]">
                      {formatDisplayDate(selected.uploadedAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6C7E7C]">Encoding</dt>
                    <dd className="font-bold text-[#243332]">
                      {selected.encodingMode === "lossless"
                        ? "Lossless AVIF"
                        : selected.encodingMode === "visually_lossless"
                          ? "Visually Lossless"
                          : selected.format}
                    </dd>
                  </div>
                </dl>

                {selected.storageSource === "s3" && (
                  <div className="rounded-[12px] border border-[#DCE6E5] bg-[#F7FAFA] p-2.5 text-[11px] text-[#3D5251]">
                    <div className="flex items-center gap-1.5 font-bold">
                      <FileImage className="h-3.5 w-3.5 text-[#2F7D75]" />
                      {selected.cdnUrl ? "CDN URL Ready" : "Stored in S3 (CDN domain pending)"}
                    </div>
                    <p className="mt-1 truncate font-mono text-[10.5px] text-[#6C7E7C]">
                      {selected.cdnUrl ?? selected.url}
                    </p>
                  </div>
                )}

                <FormField label="Alt Text" htmlFor="med-alt">
                  <textarea
                    id="med-alt"
                    rows={2}
                    value={activeAlt}
                    onChange={(e) => {
                      setEditingMetaId(selected.id);
                      if (editingMetaId !== selected.id) {
                        setEditCaption(selected.caption);
                        setEditFolder(selected.folder);
                      }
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
                      if (editingMetaId !== selected.id) {
                        setEditAlt(selected.alt);
                        setEditFolder(selected.folder);
                      }
                      setEditCaption(e.target.value);
                    }}
                    className="h-9 w-full rounded-full bg-[#E3ECEB] px-3.5 text-[12.5px] text-[#243332] focus:outline-none"
                  />
                </FormField>

                {selected.storageSource === "s3" && (
                  <FormField label="Folder" htmlFor="med-folder">
                    <select
                      id="med-folder"
                      value={activeFolder}
                      onChange={(e) => {
                        setEditingMetaId(selected.id);
                        if (editingMetaId !== selected.id) {
                          setEditAlt(selected.alt);
                          setEditCaption(selected.caption);
                        }
                        setEditFolder(e.target.value as MediaFolder);
                      }}
                      className="h-9 w-full rounded-full bg-[#E3ECEB] px-3.5 text-[12.5px] text-[#243332] focus:outline-none"
                    >
                      <option value="uploads">uploads</option>
                      <option value="articles">articles</option>
                      <option value="authors">authors</option>
                      <option value="categories">categories</option>
                      <option value="brand">brand</option>
                    </select>
                  </FormField>
                )}

                <button
                  type="button"
                  disabled={savingMeta}
                  onClick={() => void handleSaveMetadata()}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-[#D49E35] text-[12px] font-bold uppercase tracking-wider text-white hover:bg-[#BA8726] transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingMeta ? "Saving..." : "Save Metadata"}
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
                    onClick={() => void copyUrl(selected)}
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
                        {selected.cdnUrl ? "Copy CDN URL" : "Copy URL"}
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

      <ConfirmationDialog
        open={deleteTarget !== null}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleConfirmDelete()}
        title={
          deleteTarget?.storageSource === "s3"
            ? "Delete media from S3 & database?"
            : "Remove catalog item from view?"
        }
        description={
          deleteTarget?.storageSource === "s3"
            ? "Deletes the AVIF image and thumbnail from your S3 bucket and marks the PostgreSQL record deleted."
            : "Removes this static catalog item from the current view."
        }
        confirmLabel={deleting ? "Deleting..." : "Delete Asset"}
        variant="danger"
      />
    </div>
  );
}
