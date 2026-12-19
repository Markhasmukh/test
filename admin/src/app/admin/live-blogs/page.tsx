"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  FileText,
  ImagePlus,
  Plus,
  Radio,
  Save,
  Send,
  StopCircle,
  Trash2,
  X,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { FormField } from "@/components/admin/FormField";
import { ImagePickerModal } from "@/components/admin/ImagePicker";
import { ConfirmationDialog } from "@/components/admin/ConfirmationDialog";
import { cn, formatDateTime, formatDisplayDate, slugify } from "@/lib/utils";
import type { AdminLiveBlog, AdminLiveUpdate, CategorySlug } from "@/types/admin";

export default function LiveBlogsPage() {
  const {
    liveBlogs,
    articles,
    categories,
    createLiveBlog,
    updateLiveBlog,
    deleteLiveBlog,
    addLiveUpdate,
    editLiveUpdate,
    deleteLiveUpdate,
    reorderLiveUpdate,
  } = useAdminStore();
  const { showToast } = useToast();

  const [selectedId, setSelectedId] = useState<string>(liveBlogs[0]?.id ?? "");
  const activeBlog = liveBlogs.find((b) => b.id === selectedId) ?? liveBlogs[0];
  const [deleteBlogTarget, setDeleteBlogTarget] = useState<AdminLiveBlog | null>(null);

  // Create live blog modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newSummary, setNewSummary] = useState("");
  const [newCategory, setNewCategory] =
    useState<CategorySlug>("artificial-intelligence");
  const [newCover, setNewCover] = useState("/images/articles/hero-ai-agents.jpg");
  const [newStatus, setNewStatus] = useState<"live" | "ended">("live");

  // Edit blog modal
  const [editBlogOpen, setEditBlogOpen] = useState(false);
  const [blogDraft, setBlogDraft] = useState<AdminLiveBlog | null>(null);
  const [coverPickerTarget, setCoverPickerTarget] = useState<
    "create" | "edit" | null
  >(null);

  // Composer for new live update
  const [updateTitle, setUpdateTitle] = useState("");
  const [updateBody, setUpdateBody] = useState("");
  const [updateTimestamp, setUpdateTimestamp] = useState("2026-12-17T16:30");
  const [updateRelatedId, setUpdateRelatedId] = useState("");

  // Edit existing update modal
  const [editingUpdate, setEditingUpdate] = useState<AdminLiveUpdate | null>(null);
  const [deleteUpdateTarget, setDeleteUpdateTarget] =
    useState<AdminLiveUpdate | null>(null);

  async function handleCreateBlog(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    if (!newCover.trim()) {
      showToast({
        title: "Cover image required",
        description: "Select or enter a cover image URL.",
        variant: "error",
      });
      return;
    }
    try {
      const created = await createLiveBlog({
        slug: slugify(newSlug || newTitle),
        title: newTitle.trim(),
        summary:
          newSummary.trim() || "Running editorial coverage desk in Klientyora Studio.",
        categorySlug: newCategory,
        coverImage: newCover.trim(),
        coverImageAlt: newTitle.trim(),
        status: newStatus,
        startedAt: new Date().toISOString(),
      });
      setSelectedId(created.id);
      setCreateOpen(false);
      setNewTitle("");
      setNewSlug("");
      setNewSummary("");
      showToast({
        title: "Live blog created",
        description: `'${created.title}' saved to PostgreSQL.`,
      });
    } catch (error) {
      showToast({
        title: "Could not create live blog",
        description: error instanceof Error ? error.message : "Request failed.",
        variant: "error",
      });
    }
  }

  async function handlePostUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBlog || !updateTitle.trim() || !updateBody.trim()) return;
    try {
      await addLiveUpdate(activeBlog.id, {
        title: updateTitle.trim(),
        body: updateBody.trim(),
        timestamp: updateTimestamp
          ? new Date(updateTimestamp).toISOString()
          : new Date().toISOString(),
        relatedArticleId: updateRelatedId || undefined,
      });
      setUpdateTitle("");
      setUpdateBody("");
      setUpdateRelatedId("");
      showToast({
        title: "Live update posted",
        description: `Saved timeline update to '${activeBlog.title}'.`,
      });
    } catch (error) {
      showToast({
        title: "Could not post update",
        description: error instanceof Error ? error.message : "Request failed.",
        variant: "error",
      });
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Live Desk"
        eyebrowColor="#D49E35"
        title="Live Blogs"
        description="Manage running editorial desks, timestamped timeline updates, and linked deep-dive stories."
        statsStrip={[
          {
            label: "Active Live",
            value: liveBlogs.filter((b) => b.status === "live").length,
            dotColor: "#C95D4E",
          },
          {
            label: "Archived",
            value: liveBlogs.filter((b) => b.status === "ended").length,
            dotColor: "#7A8E8C",
          },
        ]}
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#BA8726] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Create Live Blog</span>
          </button>
        }
      />

      {/* Split Layout: Live Blogs List + Timeline Editor */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        {/* Left List */}
        <aside className="space-y-3">
          {liveBlogs.map((blog) => {
            const cat = categories.find((c) => c.slug === blog.categorySlug);
            const active = activeBlog?.id === blog.id;
            const lastUpdate = blog.updates[0]?.timestamp ?? blog.startedAt;
            return (
              <button
                key={blog.id}
                type="button"
                onClick={() => setSelectedId(blog.id)}
                className={cn(
                  "w-full overflow-hidden rounded-[18px] bg-white text-left transition-all cursor-pointer shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]",
                  active
                    ? "ring-2 ring-[#D49E35] shadow-[0_12px_28px_-10px_rgba(212,158,53,0.3)]"
                    : "hover:-translate-y-0.5"
                )}
              >
                <div className="relative h-28 w-full bg-[#314342]">
                  {blog.coverImage && (
                    <Image
                      src={blog.coverImage}
                      alt={blog.coverImageAlt}
                      fill
                      sizes="360px"
                      className="object-cover opacity-85"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#243332]/90 via-[#3D5251]/35 to-transparent" />
                  <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: cat?.accentHex ?? "#3D5251" }}
                    >
                      {cat?.shortName}
                    </span>
                    <StatusBadge status={blog.status} />
                  </div>
                  <p className="absolute bottom-2.5 left-3 right-3 text-[13.5px] font-bold leading-snug text-white line-clamp-2">
                    {blog.title}
                  </p>
                </div>
                <div className="flex items-center justify-between px-4 py-3 text-[11.5px] text-[#6C7E7C]">
                  <span>Started {formatDisplayDate(blog.startedAt)}</span>
                  <span className="font-bold text-[#243332] tabular-nums">
                    {blog.updates.length} updates · {formatDisplayDate(lastUpdate)}
                  </span>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Right: Active Live Blog Workspace */}
        {activeBlog && (
          <div className="space-y-5">
            {/* Stream Header Bar */}
            <section className="rounded-[20px] bg-[#3D5251] p-6 text-white shadow-[0_14px_34px_-12px_rgba(36,51,50,0.42)]">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={activeBlog.status} />
                    <span className="font-mono text-[11.5px] text-[#F4D078]">
                      /live/{activeBlog.slug}
                    </span>
                  </div>
                  <h2 className="text-[19px] font-bold text-white">
                    {activeBlog.title}
                  </h2>
                  <p className="text-[13px] leading-relaxed text-[#BFD0CE]">
                    {activeBlog.summary}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setBlogDraft(structuredClone(activeBlog));
                      setEditBlogOpen(true);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#314342] px-4 text-[12px] font-bold text-white hover:bg-white/15 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-[#D49E35]" />
                    Edit Stream
                  </button>
                  {activeBlog.status === "live" ? (
                    <button
                      type="button"
                      onClick={() => {
                        void updateLiveBlog(activeBlog.id, { status: "ended" })
                          .then(() => {
                            showToast({
                              title: "Marked coverage as ended",
                              description: "Live stream transitioned to archive state.",
                              variant: "info",
                            });
                          })
                          .catch((error) => {
                            showToast({
                              title: "Could not update stream",
                              description: error instanceof Error ? error.message : "Request failed.",
                              variant: "error",
                            });
                          });
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#FBECE9] px-4 text-[12px] font-bold text-[#B84739] hover:bg-white cursor-pointer"
                    >
                      <StopCircle className="h-3.5 w-3.5" />
                      Mark Ended
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        void updateLiveBlog(activeBlog.id, { status: "live" })
                          .then(() => {
                            showToast({
                              title: "Marked coverage live",
                              description: "Live badge reactivated on timeline.",
                            });
                          })
                          .catch((error) => {
                            showToast({
                              title: "Could not update stream",
                              description: error instanceof Error ? error.message : "Request failed.",
                              variant: "error",
                            });
                          });
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#D49E35] px-4 text-[12px] font-bold text-white hover:bg-[#BA8726] cursor-pointer"
                    >
                      <Radio className="h-3.5 w-3.5" />
                      Mark Live
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteBlogTarget(activeBlog)}
                    aria-label={`Delete ${activeBlog.title}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#314342] text-[#F2B5AA] hover:bg-[#B84739] hover:text-white cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </section>

            {/* Add Live Update Composer */}
            <section className="rounded-[20px] bg-white p-5 sm:p-6 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
              <h3 className="flex items-center gap-2 text-[14.5px] font-bold text-[#243332]">
                <Send className="h-4 w-4 text-[#D49E35]" />
                Post New Timeline Update
              </h3>
              <form onSubmit={handlePostUpdate} className="mt-4 space-y-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField label="Update Headline" htmlFor="lbu-title" required>
                    <input
                      id="lbu-title"
                      type="text"
                      value={updateTitle}
                      onChange={(e) => setUpdateTitle(e.target.value)}
                      placeholder="e.g. Benchmark latency tables published"
                      className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
                    />
                  </FormField>
                  <FormField label="Timestamp" htmlFor="lbu-time">
                    <input
                      id="lbu-time"
                      type="datetime-local"
                      value={updateTimestamp}
                      onChange={(e) => setUpdateTimestamp(e.target.value)}
                      className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[12.5px] text-[#243332] tabular-nums focus:outline-none"
                    />
                  </FormField>
                </div>

                <FormField label="Update Content" htmlFor="lbu-body" required>
                  <textarea
                    id="lbu-body"
                    rows={3}
                    value={updateBody}
                    onChange={(e) => setUpdateBody(e.target.value)}
                    placeholder="Concise, verified newsroom update..."
                    className="w-full rounded-[16px] bg-[#E3ECEB] px-4 py-3 text-[13.5px] text-[#243332] focus:outline-none"
                  />
                </FormField>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <FormField
                    label="Optional Related Article"
                    htmlFor="lbu-rel"
                    className="flex-1"
                  >
                    <select
                      id="lbu-rel"
                      value={updateRelatedId}
                      onChange={(e) => setUpdateRelatedId(e.target.value)}
                      className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[12.5px] font-semibold text-[#243332] focus:outline-none"
                    >
                      <option value="">None (standalone update)</option>
                      {articles
                        .filter((a) => a.status === "published")
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.title}
                          </option>
                        ))}
                    </select>
                  </FormField>
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white hover:bg-[#BA8726] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    Add Update
                  </button>
                </div>
              </form>
            </section>

            {/* Timeline Entries */}
            <section className="rounded-[20px] bg-white p-5 sm:p-6 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
              <h3 className="text-[14.5px] font-bold text-[#243332] border-b border-dashed border-[#CEDCDA] pb-3">
                Published Timeline Updates ({activeBlog.updates.length})
              </h3>
              <ol className="mt-4 divide-y divide-dashed divide-[#CEDCDA]">
                {activeBlog.updates.map((upd, idx) => {
                  const related = upd.relatedArticleId
                    ? articles.find((a) => a.id === upd.relatedArticleId)
                    : undefined;
                  return (
                    <li
                      key={upd.id}
                      className="relative py-4 first:pt-1 last:pb-1"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#BA8726] tabular-nums">
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#D49E35]" />
                            {formatDateTime(upd.timestamp)}
                          </span>
                          <h4 className="mt-1 text-[15px] font-bold text-[#243332]">
                            {upd.title}
                          </h4>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              void reorderLiveUpdate(activeBlog.id, upd.id, "up").catch((error) => {
                                showToast({
                                  title: "Could not reorder update",
                                  description: error instanceof Error ? error.message : "Request failed.",
                                  variant: "error",
                                });
                              });
                            }}
                            disabled={idx === 0}
                            aria-label="Move update up"
                            className="rounded-full p-1.5 text-[#6C7E7C] hover:bg-[#E3ECEB] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void reorderLiveUpdate(activeBlog.id, upd.id, "down").catch((error) => {
                                showToast({
                                  title: "Could not reorder update",
                                  description: error instanceof Error ? error.message : "Request failed.",
                                  variant: "error",
                                });
                              });
                            }}
                            disabled={idx === activeBlog.updates.length - 1}
                            aria-label="Move update down"
                            className="rounded-full p-1.5 text-[#6C7E7C] hover:bg-[#E3ECEB] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingUpdate({ ...upd })}
                            aria-label="Edit update"
                            className="rounded-full p-1.5 text-[#6C7E7C] hover:bg-[#E3ECEB] hover:text-[#3D5251] cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteUpdateTarget(upd)}
                            aria-label="Delete update"
                            className="rounded-full p-1.5 text-[#6C7E7C] hover:bg-[#FBECE9] hover:text-[#C95D4E] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-2 text-[13.5px] leading-relaxed text-[#566A68]">
                        {upd.body}
                      </p>
                      {related && (
                        <Link
                          href={`/admin/articles/${related.id}/edit`}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#E3ECEB] px-3 py-1 text-[12px] font-bold text-[#3D5251] hover:bg-[#D49E35] hover:text-white transition-colors"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Related: {related.title}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>
        )}
      </div>

      {/* Create Live Blog Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[2px]"
          onClick={() => setCreateOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Create Live Blog"
        >
          <div
            className="w-full max-w-lg rounded-lg border border-border bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-[16px] font-bold text-ink">
                Create Live Coverage Stream
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded p-1 text-muted hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateBlog} className="mt-4 space-y-3.5">
              <FormField label="Title" htmlFor="nlb-title" required>
                <input
                  id="nlb-title"
                  type="text"
                  value={newTitle}
                  onChange={(e) => {
                    setNewTitle(e.target.value);
                    setNewSlug(slugify(e.target.value));
                  }}
                  placeholder="e.g. Cloud Infrastructure Briefing LIVE"
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>
              <FormField label="Slug" htmlFor="nlb-slug">
                <input
                  id="nlb-slug"
                  type="text"
                  value={newSlug}
                  onChange={(e) => setNewSlug(slugify(e.target.value))}
                  className="h-9 w-full rounded-lg border border-border px-3 font-mono text-[12px] text-cobalt focus:border-cobalt focus:outline-none"
                />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Category" htmlFor="nlb-cat">
                  <select
                    id="nlb-cat"
                    value={newCategory}
                    onChange={(e) =>
                      setNewCategory(e.target.value as CategorySlug)
                    }
                    className="h-9 w-full rounded-lg border border-border bg-white px-2.5 text-[12.5px] text-ink"
                  >
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Initial Status" htmlFor="nlb-status">
                  <select
                    id="nlb-status"
                    value={newStatus}
                    onChange={(e) =>
                      setNewStatus(e.target.value as "live" | "ended")
                    }
                    className="h-9 w-full rounded-lg border border-border bg-white px-2.5 text-[12.5px] text-ink"
                  >
                    <option value="live">Live</option>
                    <option value="ended">Ended</option>
                  </select>
                </FormField>
              </div>
              <FormField label="Summary" htmlFor="nlb-sum">
                <textarea
                  id="nlb-sum"
                  rows={2}
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  className="w-full rounded-lg border border-border px-3 py-2 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>
              <FormField label="Cover Image">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCover}
                    onChange={(e) => setNewCover(e.target.value)}
                    className="h-9 flex-1 rounded-lg border border-border px-2.5 font-mono text-[12px] text-ink"
                  />
                  <button
                    type="button"
                    onClick={() => setCoverPickerTarget("create")}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-canvas px-3 text-[12px] font-semibold cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5" /> Pick
                  </button>
                </div>
              </FormField>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-9 rounded-lg border border-border px-4 text-[12.5px] font-semibold text-ink cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-cobalt px-4 text-[12.5px] font-semibold text-white cursor-pointer"
                >
                  Create Stream
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Live Blog Settings Modal */}
      {editBlogOpen && blogDraft && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[2px]"
          onClick={() => setEditBlogOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Edit Live Blog"
        >
          <div
            className="w-full max-w-lg rounded-lg border border-border bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-[16px] font-bold text-ink">
                Edit Live Blog Details
              </h2>
              <button
                type="button"
                onClick={() => setEditBlogOpen(false)}
                className="rounded p-1 text-muted hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3.5">
              <FormField label="Title" htmlFor="elb-title">
                <input
                  id="elb-title"
                  type="text"
                  value={blogDraft.title}
                  onChange={(e) =>
                    setBlogDraft({ ...blogDraft, title: e.target.value })
                  }
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                />
              </FormField>
              <FormField label="Slug" htmlFor="elb-slug">
                <input
                  id="elb-slug"
                  type="text"
                  value={blogDraft.slug}
                  onChange={(e) =>
                    setBlogDraft({ ...blogDraft, slug: slugify(e.target.value) })
                  }
                  className="h-9 w-full rounded-lg border border-border px-3 font-mono text-[12px] text-cobalt"
                />
              </FormField>
              <FormField label="Summary" htmlFor="elb-sum">
                <textarea
                  id="elb-sum"
                  rows={2}
                  value={blogDraft.summary}
                  onChange={(e) =>
                    setBlogDraft({ ...blogDraft, summary: e.target.value })
                  }
                  className="w-full rounded-lg border border-border px-3 py-2 text-[13px] text-ink"
                />
              </FormField>
              <FormField label="Cover Image">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={blogDraft.coverImage}
                    onChange={(e) =>
                      setBlogDraft({ ...blogDraft, coverImage: e.target.value })
                    }
                    className="h-9 flex-1 rounded-lg border border-border px-2.5 font-mono text-[12px] text-ink"
                  />
                  <button
                    type="button"
                    onClick={() => setCoverPickerTarget("edit")}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-canvas px-3 text-[12px] font-semibold cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5" /> Pick
                  </button>
                </div>
              </FormField>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditBlogOpen(false)}
                  className="h-9 rounded-lg border border-border px-4 text-[12.5px] font-semibold text-ink cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const draft = blogDraft;
                    void updateLiveBlog(draft.id, draft)
                      .then(() => {
                        setEditBlogOpen(false);
                        showToast({
                          title: "Live blog updated",
                          description: `Saved details for '${draft.title}'.`,
                        });
                      })
                      .catch((error) => {
                        showToast({
                          title: "Could not update live blog",
                          description: error instanceof Error ? error.message : "Request failed.",
                          variant: "error",
                        });
                      });
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-cobalt px-4 text-[12.5px] font-semibold text-white cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" /> Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Single Timeline Update Modal */}
      {editingUpdate && activeBlog && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[2px]"
          onClick={() => setEditingUpdate(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Edit Live Update"
        >
          <div
            className="w-full max-w-md rounded-lg border border-border bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-[16px] font-bold text-ink">Edit Timeline Update</h2>
            <div className="mt-4 space-y-3">
              <FormField label="Headline" htmlFor="eu-title">
                <input
                  id="eu-title"
                  type="text"
                  value={editingUpdate.title}
                  onChange={(e) =>
                    setEditingUpdate({ ...editingUpdate, title: e.target.value })
                  }
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                />
              </FormField>
              <FormField label="Body" htmlFor="eu-body">
                <textarea
                  id="eu-body"
                  rows={4}
                  value={editingUpdate.body}
                  onChange={(e) =>
                    setEditingUpdate({ ...editingUpdate, body: e.target.value })
                  }
                  className="w-full rounded-lg border border-border px-3 py-2 text-[13px] text-ink"
                />
              </FormField>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUpdate(null)}
                  className="h-9 rounded-lg border border-border px-4 text-[12.5px] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const upd = editingUpdate;
                    void editLiveUpdate(activeBlog.id, upd.id, upd)
                      .then(() => {
                        setEditingUpdate(null);
                        showToast({ title: "Timeline update edited" });
                      })
                      .catch((error) => {
                        showToast({
                          title: "Could not edit update",
                          description: error instanceof Error ? error.message : "Request failed.",
                          variant: "error",
                        });
                      });
                  }}
                  className="h-9 rounded-lg bg-cobalt px-4 text-[12.5px] font-semibold text-white cursor-pointer"
                >
                  Save Update
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ImagePickerModal
        open={coverPickerTarget !== null}
        onClose={() => setCoverPickerTarget(null)}
        onSelect={(media) => {
          if (coverPickerTarget === "create") setNewCover(media.url);
          if (coverPickerTarget === "edit" && blogDraft) {
            setBlogDraft({ ...blogDraft, coverImage: media.url });
          }
        }}
        title="Select Live Blog Cover Image"
      />

      <ConfirmationDialog
        open={deleteUpdateTarget !== null}
        onClose={() => setDeleteUpdateTarget(null)}
        onConfirm={() => {
          if (!deleteUpdateTarget || !activeBlog) return;
          const upd = deleteUpdateTarget;
          void deleteLiveUpdate(activeBlog.id, upd.id)
            .then(() => {
              showToast({
                title: "Live update deleted",
                variant: "info",
              });
            })
            .catch((error) => {
              showToast({
                title: "Could not delete update",
                description: error instanceof Error ? error.message : "Delete failed.",
                variant: "error",
              });
            });
        }}
        title="Delete timeline update?"
        description="Removes this entry from the live blog feed in PostgreSQL."
        confirmLabel="Delete Update"
        variant="danger"
      />

      <ConfirmationDialog
        open={deleteBlogTarget !== null}
        onClose={() => setDeleteBlogTarget(null)}
        onConfirm={() => {
          if (!deleteBlogTarget) return;
          const target = deleteBlogTarget;
          void deleteLiveBlog(target.id)
            .then(() => {
              if (selectedId === target.id) setSelectedId("");
              showToast({
                title: "Live blog deleted",
                description: `Removed '${target.title}' and its updates.`,
                variant: "info",
              });
            })
            .catch((error) => {
              showToast({
                title: "Could not delete live blog",
                description: error instanceof Error ? error.message : "Delete failed.",
                variant: "error",
              });
            });
        }}
        title="Delete this live blog?"
        description="Permanently deletes this live blog stream and all of its timeline updates from PostgreSQL."
        confirmLabel="Delete Live Blog"
        variant="danger"
      />
    </div>
  );
}
