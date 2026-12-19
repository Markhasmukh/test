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
import { PageHeader } from "@/components/admin/PageHeader";
import { AuthorAvatar } from "@/components/admin/AuthorAvatar";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { SearchInput } from "@/components/admin/SearchInput";
import { FilterDropdown } from "@/components/admin/FilterDropdown";
import { ConfirmationDialog } from "@/components/admin/ConfirmationDialog";
import { EmptyState } from "@/components/admin/EmptyState";
import { formatCompactNumber } from "@/lib/utils";
import type { AdminAuthor } from "@/types/admin";

const CARD_ACCENTS = ["#3D5251", "#2F7D75", "#D49E35"];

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

  function getAuthorMetrics(authorId: string) {
    const items = articles.filter((a) => a.authorId === authorId);
    const views = items.reduce((s, a) => s + a.views, 0);
    return { count: items.length, views };
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Editorial Roster"
        eyebrowColor="#D49E35"
        title="Authors & Contributors"
        description="Manage publication journalists, technical editors, domain expertise, and verified bylines."
        statsStrip={[
          {
            label: "Active Staff",
            value: authors.filter((a) => a.status === "active").length,
            dotColor: "#2F7D75",
          },
          {
            label: "Guest Contributors",
            value: authors.filter((a) => a.status === "guest").length,
            dotColor: "#D49E35",
          },
        ]}
        actions={
          <Link
            href="/admin/authors/new"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#BA8726]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Author</span>
          </Link>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-[18px] bg-white p-4 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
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
        <span className="ml-auto rounded-full bg-canvas px-3 py-1 text-[12px] font-bold text-ink tabular-nums">
          {filtered.length} {filtered.length === 1 ? "author" : "authors"}
        </span>
      </div>

      {/* Rich Profile Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No authors match your search"
          description="Clear your search filter or add a new author profile."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((author, idx) => {
            const metrics = getAuthorMetrics(author.id);
            const accent = CARD_ACCENTS[idx % CARD_ACCENTS.length];
            return (
              <article
                key={author.id}
                className="flex flex-col justify-between overflow-hidden rounded-[20px] bg-white shadow-[0_8px_26px_-10px_rgba(36,51,50,0.13)] transition-transform duration-150 hover:-translate-y-0.5"
              >
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <AuthorAvatar
                        name={author.name}
                        avatar={author.avatar}
                        size="lg"
                        className="ring-2 ring-offset-2 ring-[#D49E35]/55"
                      />
                      <div className="min-w-0">
                        <h2 className="truncate text-[16.5px] font-extrabold text-[#243332]">
                          {author.name}
                        </h2>
                        <p className="truncate text-[12px] font-bold text-[#BA8726]">
                          {author.role}
                        </p>
                        {author.location && (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#6C7E7C]">
                            <MapPin className="h-3 w-3" aria-hidden="true" />
                            {author.location}
                          </p>
                        )}
                      </div>
                    </div>
                    <StatusBadge status={author.status} />
                  </div>

                  <p className="mt-3.5 text-[13px] leading-relaxed text-[#566A68] line-clamp-3">
                    {author.bio}
                  </p>

                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {author.expertise.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#E3ECEB] px-2.5 py-0.5 text-[11px] font-semibold text-[#3D5251]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-dashed border-[#CEDCDA] bg-[#F7FAFA] px-5 py-3">
                  <div className="flex items-center gap-3 text-[12px] tabular-nums">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#243332]">
                      <FileText className="h-3.5 w-3.5" style={{ color: accent }} />
                      {metrics.count} articles
                    </span>
                    <span className="text-[#6C7E7C]">·</span>
                    <span className="font-semibold text-[#6C7E7C]">
                      {formatCompactNumber(metrics.views)} views
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInspectAuthor(author)}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-[#E3ECEB] px-3 text-[11.5px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </button>
                    <Link
                      href={`/admin/authors/${author.id}/edit`}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-[#D49E35] px-3.5 text-[11.5px] font-bold text-white transition-colors hover:bg-[#BA8726]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(author)}
                      aria-label={`Delete ${author.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#E3ECEB] text-[#566A68] hover:bg-[#FBECE9] hover:text-[#C95D4E] cursor-pointer"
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
          className="fixed inset-0 z-[85] flex items-center justify-center bg-navy/55 p-4 backdrop-blur-[2px]"
          onClick={() => setInspectAuthor(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Author profile: ${inspectAuthor.name}`}
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-[22px] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#3D5251] px-5 py-3.5 text-white">
              <span className="text-[12px] font-bold uppercase tracking-wider text-[#D49E35]">
                Author Profile · /{inspectAuthor.slug}
              </span>
              <button
                type="button"
                onClick={() => setInspectAuthor(null)}
                className="rounded-full p-1 text-[#BFD0CE] hover:bg-white/10 hover:text-white cursor-pointer"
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
                      <h2 className="text-[20px] font-bold text-[#243332]">
                        {inspectAuthor.name}
                      </h2>
                      <StatusBadge status={inspectAuthor.status} />
                    </div>
                    <p className="text-[13.5px] font-bold text-[#D49E35]">
                      {inspectAuthor.role}
                    </p>
                    <p className="text-[12px] text-[#6C7E7C]">{inspectAuthor.location}</p>
                  </div>
                </div>
                <Link
                  href={`/admin/authors/${inspectAuthor.id}/edit`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#D49E35] px-4 text-[12px] font-bold uppercase tracking-wider text-white hover:bg-[#BA8726]"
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
                  Published &amp; Draft Articles ({getAuthorMetrics(inspectAuthor.id).count})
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

      <ConfirmationDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          void deleteAuthor(target.id)
            .then(() => {
              showToast({
                title: "Author removed",
                description: `${target.name} removed from PostgreSQL.`,
                variant: "info",
              });
            })
            .catch((error) => {
              showToast({
                title: "Could not delete author",
                description: error instanceof Error ? error.message : "Delete failed.",
                variant: "error",
              });
            });
        }}
        title="Remove author profile?"
        description="Authors with assigned articles cannot be deleted until their articles are reassigned or removed."
        confirmLabel="Remove Author"
        variant="danger"
        details={
          deleteTarget
            ? [
                { label: "Author", value: deleteTarget.name },
                { label: "Assigned Articles", value: `${getAuthorMetrics(deleteTarget.id).count}` },
              ]
            : undefined
        }
      />
    </div>
  );
}
