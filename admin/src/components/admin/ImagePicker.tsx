"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Check, ImagePlus, Search, X } from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { cn } from "@/lib/utils";
import type { AdminMediaItem } from "@/types/admin";

interface ImagePickerModalProps {
  open: boolean;
  onClose: () => void;
  selectedUrl?: string;
  onSelect: (media: AdminMediaItem) => void;
  title?: string;
}

export function ImagePickerModal({
  open,
  onClose,
  selectedUrl,
  onSelect,
  title = "Select Image from Media Library",
}: ImagePickerModalProps) {
  const { media } = useAdminStore();
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState<string>("all");

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const filtered = media.filter((item) => {
    if (folder !== "all" && item.folder !== folder) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      item.filename.toLowerCase().includes(q) ||
      item.alt.toLowerCase().includes(q) ||
      item.caption.toLowerCase().includes(q)
    );
  });

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-navy/55 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cobalt-soft text-cobalt">
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-[15px] font-bold text-ink">{title}</h2>
              <p className="text-[12px] text-muted">
                Choose a verified Klientyora media asset
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image picker"
            className="rounded-lg p-1.5 text-muted hover:bg-slate-100 hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-b border-border bg-canvas/70 px-5 py-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search filename, alt text, or caption..."
              className="h-9 w-full rounded-lg border border-border bg-white pl-9 pr-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {(["all", "articles", "authors", "brand", "uploads"] as const).map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFolder(tab)}
                  className={cn(
                    "rounded-lg px-2.5 py-1.5 text-[12px] font-semibold capitalize transition-colors cursor-pointer",
                    folder === tab
                      ? "bg-navy text-white"
                      : "bg-white border border-border text-muted hover:text-ink"
                  )}
                >
                  {tab}
                </button>
              )
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 admin-scrollbar">
          {filtered.length === 0 ? (
            <p className="py-12 text-center text-[13px] text-muted">
              No media assets match your search.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4">
              {filtered.map((item) => {
                const isSelected = selectedUrl === item.url;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item);
                      onClose();
                    }}
                    className={cn(
                      "group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all cursor-pointer",
                      isSelected
                        ? "border-cobalt ring-2 ring-cobalt/25 bg-cobalt-soft/30"
                        : "border-border bg-white hover:border-cobalt/50"
                    )}
                  >
                    <div className="relative aspect-[16/10] w-full bg-slate-100">
                      <Image
                        src={item.url}
                        alt={item.alt}
                        fill
                        sizes="220px"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      {isSelected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-cobalt text-white shadow">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                    <div className="p-2.5">
                      <p className="truncate text-[12px] font-semibold text-ink">
                        {item.filename}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted tabular-nums">
                        {item.width}×{item.height} · {item.sizeLabel}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
