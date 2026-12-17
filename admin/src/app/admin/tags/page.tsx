"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Edit3, FileText, Plus, Tag as TagIcon, Trash2, X } from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { SearchInput } from "@/components/admin/SearchInput";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ConfirmationDialog } from "@/components/admin/ConfirmationDialog";
import { FormField } from "@/components/admin/FormField";
import { slugify } from "@/lib/utils";
import type { AdminTag } from "@/types/admin";

export default function TagsPage() {
  const { tags, articles, createTag, updateTag, deleteTag } = useAdminStore();
  const { showToast } = useToast();

  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<AdminTag | null>(null);
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formSlug, setFormSlug] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AdminTag | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tags.filter((t) => {
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [tags, query]);

  function articlesForTag(slug: string) {
    return articles.filter((a) => a.tags.includes(slug));
  }

  function openCreate() {
    setModalMode("create");
    setEditingId(null);
    setFormName("");
    setFormSlug("");
    setFormDesc("");
  }

  function openEdit(tag: AdminTag) {
    setModalMode("edit");
    setEditingId(tag.id);
    setFormName(tag.name);
    setFormSlug(tag.slug);
    setFormDesc(tag.description);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formName.trim()) return;
    if (modalMode === "create") {
      const created = createTag({
        name: formName,
        slug: formSlug || slugify(formName),
        description: formDesc,
      });
      showToast({
        title: "Tag created",
        description: `Added #${created.slug} to taxonomy.`,
      });
    } else if (modalMode === "edit" && editingId) {
      updateTag(editingId, {
        name: formName.trim(),
        slug: slugify(formSlug || formName),
        description: formDesc.trim(),
      });
      showToast({
        title: "Tag updated",
        description: `Saved changes for ${formName.trim()}.`,
      });
    }
    setModalMode(null);
  }

  const inspectedArticles = selectedTag ? articlesForTag(selectedTag.slug) : [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-ink">
            Tags
          </h1>
          <p className="mt-0.5 text-[13.5px] text-muted">
            Organize cross-category topics and inspect associated editorial coverage.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-cobalt px-4 text-[12.5px] font-semibold text-white shadow-sm hover:bg-cobalt-dark self-start sm:self-auto cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add Tag</span>
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-white p-3.5">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search tags by name or slug..."
              className="w-full sm:w-80"
            />
            <span className="text-[12px] font-semibold text-muted tabular-nums">
              {filtered.length} tags
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border bg-white">
            <div className="overflow-x-auto admin-scrollbar">
              <table className="w-full min-w-[560px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-border bg-canvas/80 text-[11px] font-bold uppercase tracking-[0.06em] text-muted">
                    <th className="px-4 py-3">Tag Name</th>
                    <th className="px-4 py-3">Slug</th>
                    <th className="px-4 py-3 text-right">Articles</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {filtered.map((tag) => {
                    const count = articlesForTag(tag.slug).length;
                    const active = selectedTag?.id === tag.id;
                    return (
                      <tr
                        key={tag.id}
                        onClick={() => setSelectedTag(tag)}
                        className={
                          active
                            ? "bg-cobalt-soft/45 cursor-pointer"
                            : "hover:bg-cobalt-soft/20 cursor-pointer"
                        }
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cobalt-soft text-cobalt">
                              <TagIcon className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-[13px] font-semibold text-ink">
                                {tag.name}
                              </p>
                              {tag.description && (
                                <p className="truncate text-[11.5px] text-muted max-w-[260px]">
                                  {tag.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px] text-muted">
                          #{tag.slug}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="inline-flex items-center rounded-full bg-canvas px-2.5 py-0.5 text-[11.5px] font-bold text-ink tabular-nums">
                            {count}
                          </span>
                        </td>
                        <td
                          className="px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(tag)}
                              aria-label={`Edit ${tag.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white text-muted hover:text-cobalt cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(tag)}
                              aria-label={`Delete ${tag.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white text-muted hover:bg-rose-50 hover:text-danger cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Associated Articles Inspector */}
        <aside className="rounded-2xl border border-border bg-white p-5 h-fit lg:sticky lg:top-20">
          {!selectedTag ? (
            <div className="py-10 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-cobalt-soft text-cobalt">
                <FileText className="h-5 w-5" />
              </div>
              <h2 className="mt-3 text-[14.5px] font-bold text-ink">
                Select a Tag to Inspect
              </h2>
              <p className="mt-1 text-[12.5px] text-muted">
                Click any tag row to see every associated article in the publication.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="border-b border-border pb-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-cobalt-soft px-2.5 py-0.5 font-mono text-[11px] font-bold text-cobalt">
                    #{selectedTag.slug}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEdit(selectedTag)}
                    className="text-[12px] font-semibold text-cobalt hover:underline cursor-pointer"
                  >
                    Edit Tag
                  </button>
                </div>
                <h2 className="mt-2 text-[17px] font-bold text-ink">
                  {selectedTag.name}
                </h2>
                {selectedTag.description && (
                  <p className="mt-1 text-[12.5px] text-muted">
                    {selectedTag.description}
                  </p>
                )}
              </div>

              <div>
                <p className="text-[11.5px] font-bold uppercase tracking-wider text-muted mb-2.5">
                  Associated Articles ({inspectedArticles.length})
                </p>
                {inspectedArticles.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border p-4 text-center text-[12.5px] text-muted">
                    No articles currently tagged with #{selectedTag.slug}.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {inspectedArticles.map((art) => (
                      <li key={art.id}>
                        <Link
                          href={`/admin/articles/${art.id}/edit`}
                          className="flex items-center justify-between gap-2 rounded-xl border border-border p-2.5 hover:border-cobalt/40 hover:bg-cobalt-soft/20"
                        >
                          <span className="text-[12.5px] font-semibold text-ink line-clamp-2">
                            {art.title}
                          </span>
                          <StatusBadge status={art.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Add/Edit Tag Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[2px]"
          onClick={() => setModalMode(null)}
          role="dialog"
          aria-modal="true"
          aria-label={modalMode === "create" ? "Add Tag" : "Edit Tag"}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h2 className="text-[16px] font-bold text-ink">
                {modalMode === "create" ? "Add New Tag" : "Edit Tag"}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1 text-muted hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              <FormField label="Tag Name" htmlFor="tag-name" required>
                <input
                  id="tag-name"
                  type="text"
                  value={formName}
                  onChange={(e) => {
                    setFormName(e.target.value);
                    if (modalMode === "create") setFormSlug(slugify(e.target.value));
                  }}
                  placeholder="e.g. WebAssembly"
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>
              <FormField label="Slug" htmlFor="tag-slug" required>
                <input
                  id="tag-slug"
                  type="text"
                  value={formSlug}
                  onChange={(e) => setFormSlug(slugify(e.target.value))}
                  placeholder="webassembly"
                  className="h-9 w-full rounded-lg border border-border px-3 font-mono text-[12.5px] text-cobalt focus:border-cobalt focus:outline-none"
                />
              </FormField>
              <FormField label="Description" htmlFor="tag-desc">
                <textarea
                  id="tag-desc"
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Short editorial note about what this tag covers..."
                  className="w-full rounded-lg border border-border px-3 py-2 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="h-9 rounded-lg border border-border px-4 text-[12.5px] font-semibold text-ink hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-cobalt px-4 text-[12.5px] font-semibold text-white hover:bg-cobalt-dark cursor-pointer"
                >
                  {modalMode === "create" ? "Create Tag" : "Save Tag"}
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
          deleteTag(deleteTarget.id);
          if (selectedTag?.id === deleteTarget.id) setSelectedTag(null);
          showToast({
            title: "Tag deleted",
            description: `Removed #${deleteTarget.slug} and detached it from articles.`,
            variant: "info",
          });
        }}
        title="Delete this tag?"
        description="Deleting a tag detaches it from associated articles in your current demo session."
        confirmLabel="Delete Tag"
        variant="danger"
      />
    </div>
  );
}
