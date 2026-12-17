"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  MapPin,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { AuthorAvatar } from "@/components/admin/AuthorAvatar";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { SearchInput } from "@/components/admin/SearchInput";
import { FilterDropdown } from "@/components/admin/FilterDropdown";
import { ConfirmationDialog } from "@/components/admin/ConfirmationDialog";
import { EmptyState } from "@/components/admin/EmptyState";
import type { AdminAuthor } from "@/types/admin";

export default function AuthorsPage() {
  const { authors, articles, deleteAuthor } = useAdminStore();
  const { showToast } = useToast();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [inspectAuthor, setInspectAuthor] = useState<AdminAuthor | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminAuthor | null>(null);

  const filtered = useMemo(() => {
    return authors.filter((au) => {
      if (statusFilter !== "all" && au.status !== statusFilter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          au.name.toLowerCase().includes(q) ||
          au.role.toLowerCase().includes(q) ||
          au.expertise.some((e) => e.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [authors, query, statusFilter]);

  function getAuthorArticleCount(authorId: string) {
    return articles.filter((a) => a.authorId === authorId).length;
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-ink">
            Authors &amp; Contributors
          </h1>
          <p className="mt-0.5 text-[13.5px] text-muted">
            Manage publication journalists, technical editors, domain expertise, and bylines.
          </p>
        </div>
        <Link
          href="/admin/authors/new"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-cobalt px-4 text-[12.5px] font-semibold text-white shadow-sm hover:bg-cobalt-dark self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Author</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-white p-3.5">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search authors by name, role, or expertise..."
          className="w-full sm:w-80"
        />
        <FilterDropdown
          ariaLabel="Filter authors by status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "all", label: "All Profiles" },
            { value: "active", label: "Active Staff" },
            { value: "guest", label: "Guest Contributors" },
            { value: "inactive", label: "Inactive" },
          ]}
        />
        <span className="ml-auto text-[12px] font-semibold text-muted tabular-nums">
          {filtered.length} {filtered.length === 1 ? "author" : "authors"}
        </span>
      </div>

      {/* Profile-oriented Editorial Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No authors match your search"
          description="Clear your search filter or add a new author profile."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((author) => {
            const count = getAuthorArticleCount(author.id);
            return (
              <article
                key={author.id}
                className="flex flex-col justify-between rounded-2xl border border-border bg-white p-5 transition-shadow hover:shadow-[0_10px_24px_-14px_rgba(17,24,39,0.2)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <AuthorAvatar
                        name={author.name}
                        avatar={author.avatar}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <h2 className="truncate text-[16px] font-bold text-ink">
                          {author.name}
                        </h2>
                        <p className="truncate text-[12.5px] font-medium text-cobalt">
                          {author.role}
                        </p>
                        {author.location && (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted">
                            <MapPin className="h-3 w-3" aria-hidden="true" />
                            {author.location}
                          </p>
                        )}
                      </div>
                    </div>
                    <StatusBadge status={author.status} />
                  </div>

                  <p className="mt-3.5 text-[13px] leading-relaxed text-slate-600 line-clamp-3">
                    {author.bio}
                  </p>

                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {author.expertise.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-border bg-canvas px-2 py-0.5 text-[11px] font-semibold text-ink"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-border pt-3.5">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink tabular-nums">
                    <FileText className="h-3.5 w-3.5 text-cobalt" aria-hidden="true" />
                    {count} {count === 1 ? "article" : "articles"}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInspectAuthor(author)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-[12px] font-semibold text-ink hover:bg-slate-50 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5 text-muted" />
                      View
                    </button>
                    <Link
                      href={`/admin/authors/${author.id}/edit`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-cobalt-soft px-2.5 text-[12px] font-semibold text-cobalt hover:bg-cobalt hover:text-white transition-colors"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(author)}
                      aria-label={`Delete ${author.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted hover:border-rose-200 hover:bg-rose-50 hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Author Profile Quick View Modal */}
      {inspectAuthor && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[2px]"
          onClick={() => setInspectAuthor(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Author profile: ${inspectAuthor.name}`}
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border bg-navy px-5 py-3.5 text-white">
              <span className="text-[12px] font-bold uppercase tracking-wider text-cyan">
                Author Profile · /{inspectAuthor.slug}
              </span>
              <button
                type="button"
                onClick={() => setInspectAuthor(null)}
                className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-y-auto p-6 space-y-5 admin-scrollbar">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <AuthorAvatar
                    name={inspectAuthor.name}
                    avatar={inspectAuthor.avatar}
                    size="xl"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-[20px] font-bold text-ink">
                        {inspectAuthor.name}
                      </h2>
                      <StatusBadge status={inspectAuthor.status} />
                    </div>
                    <p className="text-[13.5px] font-semibold text-cobalt">
                      {inspectAuthor.role}
                    </p>
                    <p className="text-[12px] text-muted">{inspectAuthor.location}</p>
                  </div>
                </div>
                <Link
                  href={`/admin/authors/${inspectAuthor.id}/edit`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-cobalt px-3.5 text-[12.5px] font-semibold text-white"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Profile
                </Link>
              </div>

              <p className="text-[13.5px] leading-relaxed text-slate-700">
                {inspectAuthor.bio}
              </p>

              <div className="flex flex-wrap gap-2">
                {Object.entries(inspectAuthor.socialLinks)
                  .filter(([, url]) => Boolean(url))
                  .map(([network, url]) => (
                    <a
                      key={network}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-canvas px-3 py-1.5 text-[12px] font-semibold capitalize text-ink hover:border-cobalt/40"
                    >
                      <ExternalLink className="h-3 w-3 text-cobalt" />
                      {network}
                    </a>
                  ))}
              </div>

              <div className="border-t border-border pt-4">
                <h3 className="text-[13px] font-bold uppercase tracking-wider text-muted mb-2.5">
                  Published &amp; Draft Articles ({getAuthorArticleCount(inspectAuthor.id)})
                </h3>
                <ul className="space-y-2">
                  {articles
                    .filter((a) => a.authorId === inspectAuthor.id)
                    .map((art) => (
                      <li key={art.id}>
                        <Link
                          href={`/admin/articles/${art.id}/edit`}
                          onClick={() => setInspectAuthor(null)}
                          className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 hover:bg-cobalt-soft/25"
                        >
                          <span className="text-[13px] font-semibold text-ink truncate">
                            {art.title}
                          </span>
                          <StatusBadge status={art.status} />
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Author Confirmation */}
      <ConfirmationDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteAuthor(deleteTarget.id);
          showToast({
            title: "Author removed (Demo)",
            description: `${deleteTarget.name} removed from directory.`,
            variant: "info",
          });
        }}
        title="Remove author profile?"
        description="This removes the contributor from the demo author directory. Existing articles keep their local state until reassigned."
        confirmLabel="Remove Author"
        variant="danger"
        details={
          deleteTarget
            ? [
                { label: "Author", value: deleteTarget.name },
                { label: "Assigned Articles", value: `${getAuthorArticleCount(deleteTarget.id)}` },
              ]
            : undefined
        }
      />
    </div>
  );
}
