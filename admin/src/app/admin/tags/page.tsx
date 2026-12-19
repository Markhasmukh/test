"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Edit3, FileText, Plus, Tag as TagIcon, Trash2, X } from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { PageHeader } from "@/components/admin/PageHeader";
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formName.trim()) return;
    try {
      if (modalMode === "create") {
        const created = await createTag({
          name: formName.trim(),
          slug: formSlug || slugify(formName),
          description: formDesc.trim(),
        });
        showToast({
          title: "Tag created",
          description: `Added #${created.slug} to taxonomy.`,
        });
      } else if (modalMode === "edit" && editingId) {
        const updated = await updateTag(editingId, {
          name: formName.trim(),
          slug: slugify(formSlug || formName),
          description: formDesc.trim(),
        });
        if (selectedTag?.id === editingId) setSelectedTag(updated);
        showToast({
          title: "Tag updated",
          description: `Saved changes for ${updated.name}.`,
        });
      }
      setModalMode(null);
    } catch (error) {
      showToast({
        title: "Tag operation failed",
        description: error instanceof Error ? error.message : "Could not save tag.",
        variant: "error",
      });
    }
  }

  const inspectedArticles = selectedTag ? articlesForTag(selectedTag.slug) : [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Topic Taxonomy"
        eyebrowColor="#D49E35"
        title="Tags"
        description="Organize cross-category topics, maintain canonical slugs, and inspect associated editorial coverage."
        statsStrip={[
          { label: "Active Tags", value: tags.length, dotColor: "#D49E35" },
          { label: "Linked Articles", value: articles.length, dotColor: "#2F7D75" },
        ]}
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#BA8726] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Tag</span>
          </button>
        }
      />

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-[18px] bg-white p-4 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search tags by name or slug..."
              className="w-full sm:w-80"
            />
            <span className="rounded-full bg-[#E3ECEB] px-3 py-1 text-[12px] font-bold text-[#3D5251] tabular-nums">
              {filtered.length} tags
            </span>
          </div>

          <div className="overflow-hidden rounded-[18px] bg-white shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
            <div className="overflow-x-auto admin-scrollbar">
              <table className="w-full min-w-[560px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-dashed border-[#CEDCDA] bg-[#F7FAFA] text-[10.5px] font-bold uppercase tracking-[0.11em] text-[#6C7E7C]">
                    <th className="px-5 py-3.5">Tag Name</th>
                    <th className="px-5 py-3.5">Slug</th>
                    <th className="px-5 py-3.5 text-right">Articles</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dashed divide-[#CEDCDA]">
                  {filtered.map((tag) => {
                    const count = articlesForTag(tag.slug).length;
                    const active = selectedTag?.id === tag.id;
                    return (
                      <tr
                        key={tag.id}
                        onClick={() => setSelectedTag(tag)}
                        className={
                          active
                            ? "bg-[#FBF4E4]/65 cursor-pointer"
                            : "hover:bg-[#F5F9F8] cursor-pointer"
                        }
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E3ECEB] text-[#3D5251]">
                              <TagIcon className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-[13px] font-bold text-[#243332]">
                                {tag.name}
                              </p>
                              {tag.description && (
                                <p className="truncate text-[11.5px] text-[#6C7E7C] max-w-[260px]">
                                  {tag.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 font-mono text-[12px] text-[#6C7E7C]">
                          #{tag.slug}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span className="inline-flex items-center rounded-full bg-[#E3ECEB] px-2.5 py-0.5 text-[11.5px] font-bold text-[#3D5251] tabular-nums">
                            {count}
                          </span>
                        </td>
                        <td
                          className="px-5 py-3.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEdit(tag)}
                              aria-label={`Edit ${tag.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#E3ECEB] text-[#3D5251] hover:bg-[#D49E35] hover:text-white cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(tag)}
                              aria-label={`Delete ${tag.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#E3ECEB] text-[#566A68] hover:bg-[#FBECE9] hover:text-[#C95D4E] cursor-pointer"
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
        <aside className="overflow-hidden rounded-[20px] bg-white h-fit lg:sticky lg:top-20 shadow-[0_10px_28px_-12px_rgba(36,51,50,0.16)]">
          <div className="bg-[#3D5251] px-5 py-3.5 text-white flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#D49E35]">
              Tag Inspector
            </span>
            {selectedTag && (
              <span className="rounded-full bg-[#314342] px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-[#F4D078]">
                #{selectedTag.slug}
              </span>
            )}
          </div>
          <div className="p-5">
          {!selectedTag ? (
            <div className="py-10 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#E3ECEB] text-[#3D5251]">
                <FileText className="h-5 w-5" />
              </div>
              <h2 className="mt-3 text-[14.5px] font-bold text-[#243332]">
                Select a Tag to Inspect
              </h2>
              <p className="mt-1 text-[12.5px] text-[#6C7E7C]">
                Click any tag row to see every associated article in the publication.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="border-b border-dashed border-[#CEDCDA] pb-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#FBF4E4] px-3 py-0.5 font-mono text-[11px] font-bold text-[#9A6F18]">
                    #{selectedTag.slug}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEdit(selectedTag)}
                    className="text-[12px] font-bold text-[#BA8726] hover:underline cursor-pointer"
                  >
                    Edit Tag
                  </button>
                </div>
                <h2 className="mt-2 text-[17px] font-bold text-[#243332]">
                  {selectedTag.name}
                </h2>
                {selectedTag.description && (
                  <p className="mt-1 text-[12.5px] text-[#6C7E7C]">
                    {selectedTag.description}
                  </p>
                )}
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C7E7C] mb-2.5">
                  Associated Articles ({inspectedArticles.length})
                </p>
                {inspectedArticles.length === 0 ? (
                  <p className="rounded-[14px] border border-dashed border-[#CEDCDA] p-4 text-center text-[12.5px] text-[#6C7E7C]">
                    No articles currently tagged with #{selectedTag.slug}.
                  </p>
                ) : (
                  <ul className="divide-y divide-dashed divide-[#CEDCDA]">
                    {inspectedArticles.map((art) => (
                      <li key={art.id} className="py-1.5 first:pt-0 last:pb-0">
                        <Link
                          href={`/admin/articles/${art.id}/edit`}
                          className="flex items-center justify-between gap-2 rounded-[12px] p-2 hover:bg-[#F5F8F8]"
                        >
                          <span className="text-[12.5px] font-semibold text-[#243332] line-clamp-2">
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
          </div>
        </aside>
      </div>

      {/* Add/Edit Tag Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-[#243332]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setModalMode(null)}
          role="dialog"
          aria-modal="true"
          aria-label={modalMode === "create" ? "Add Tag" : "Edit Tag"}
        >
          <div
            className="w-full max-w-md rounded-[22px] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-dashed border-[#CEDCDA]">
              <h2 className="text-[16px] font-bold text-[#243332]">
                {modalMode === "create" ? "Add New Tag" : "Edit Tag"}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-full p-1.5 text-[#6C7E7C] hover:bg-[#E3ECEB] cursor-pointer"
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
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
                />
              </FormField>
              <FormField label="Slug" htmlFor="tag-slug" required>
                <input
                  id="tag-slug"
                  type="text"
                  value={formSlug}
                  onChange={(e) => setFormSlug(slugify(e.target.value))}
                  placeholder="webassembly"
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 font-mono text-[12.5px] font-bold text-[#3D5251] focus:outline-none"
                />
              </FormField>
              <FormField label="Description" htmlFor="tag-desc">
                <textarea
                  id="tag-desc"
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Short editorial note about what this tag covers..."
                  className="w-full rounded-[14px] bg-[#E3ECEB] px-4 py-2.5 text-[13px] text-[#243332] focus:outline-none"
                />
              </FormField>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="h-9 rounded-full bg-[#E3ECEB] px-5 text-[12.5px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[#D49E35] px-5 text-[12.5px] font-bold text-white hover:bg-[#BA8726] cursor-pointer"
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
          const target = deleteTarget;
          void deleteTag(target.id)
            .then(() => {
              if (selectedTag?.id === target.id) setSelectedTag(null);
              showToast({
                title: "Tag deleted",
                description: `Removed #${target.slug} and detached it from articles.`,
                variant: "info",
              });
            })
            .catch((error) => {
              showToast({
                title: "Could not delete tag",
                description: error instanceof Error ? error.message : "Delete failed.",
                variant: "error",
              });
            });
        }}
        title="Delete this tag?"
        description="Deleting a tag removes it from PostgreSQL and detaches it from associated articles."
        confirmLabel="Delete Tag"
        variant="danger"
      />
    </div>
  );
}
