"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  MoreHorizontal,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { PageHeader } from "@/components/admin/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { SearchInput } from "@/components/admin/SearchInput";
import { FilterDropdown } from "@/components/admin/FilterDropdown";
import { Pagination } from "@/components/admin/Pagination";
import { ArticleThumbnail } from "@/components/admin/ArticleThumbnail";
import { AuthorAvatar } from "@/components/admin/AuthorAvatar";
import { ConfirmationDialog } from "@/components/admin/ConfirmationDialog";
import { ArticlePreviewModal } from "@/components/admin/ArticlePreview";
import { cn, formatDisplayDate, formatNumber, slugify } from "@/lib/utils";
import type { AdminArticle, ArticleStatus, CategorySlug } from "@/types/admin";

type StatusTab = "all" | ArticleStatus;

export default function ArticlesListPage() {
  const router = useRouter();
  const {
    articles,
    authors,
    categories,
    createArticle,
    updateArticleStatus,
    duplicateArticle,
    deleteArticle,
  } = useAdminStore();
  const { showToast } = useToast();

  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [authorFilter, setAuthorFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "views">("newest");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [previewArticle, setPreviewArticle] = useState<AdminArticle | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminArticle | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<AdminArticle | null>(null);

  // Import Articles UI Demonstration Modal
  const [importOpen, setImportOpen] = useState(false);
  const [importTitle, setImportTitle] = useState("");
  const [importCategory, setImportCategory] =
    useState<CategorySlug>("artificial-intelligence");
  const [importFormat, setImportFormat] = useState<"json" | "markdown">("json");
  const [importing, setImporting] = useState(false);

  const counts = useMemo(
    () => ({
      all: articles.length,
      published: articles.filter((a) => a.status === "published").length,
      draft: articles.filter((a) => a.status === "draft").length,
      scheduled: articles.filter((a) => a.status === "scheduled").length,
      in_review: articles.filter((a) => a.status === "in_review").length,
      archived: articles.filter((a) => a.status === "archived").length,
    }),
    [articles]
  );

  const filtered = useMemo(() => {
    const list = articles.filter((art) => {
      if (statusTab !== "all" && art.status !== statusTab) return false;
      if (categoryFilter !== "all" && art.categorySlug !== categoryFilter)
        return false;
      if (authorFilter !== "all" && art.authorId !== authorFilter) return false;
      if (dateFilter === "dec2026" && !art.publishedAt.startsWith("2026-12"))
        return false;
      if (dateFilter === "nov2026" && !art.publishedAt.startsWith("2026-11"))
        return false;
      if (dateFilter === "last7") {
        const ts = art.publishedAt ? new Date(`${art.publishedAt}T12:00:00Z`).getTime() : 0;
        const cutoff = Date.now() - 7 * 86_400_000;
        if (ts < cutoff) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !art.title.toLowerCase().includes(q) &&
          !art.slug.toLowerCase().includes(q) &&
          !art.subtopic.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "views") return b.views - a.views;
      if (sortBy === "oldest") return a.publishedAt.localeCompare(b.publishedAt);
      return b.publishedAt.localeCompare(a.publishedAt);
    });
  }, [articles, statusTab, categoryFilter, authorFilter, dateFilter, search, sortBy]);

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page]);

  function resetPage() {
    setPage(1);
  }

  async function handleImportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (importing) return;
    if (!authors[0]) {
      showToast({
        title: "Create an author first",
        description: "Articles require an existing author in PostgreSQL.",
        variant: "error",
      });
      return;
    }
    const title =
      importTitle.trim() || "Imported Technical Briefing: Edge Inference Benchmarks";
    const slug = slugify(title);
    setImporting(true);
    try {
      const created = await createArticle({
        slug,
        title,
        subtitle:
          "Imported via structured editorial import utility — ready for editorial review and image pairing.",
        excerpt:
          "Structured briefing imported into the Klientyora Studio draft workspace.",
        categorySlug: importCategory,
        subtopic: categories.find((c) => c.slug === importCategory)?.subtopics[0] ?? "Overview",
        authorId: authors[0].id,
        tags: [],
        status: "draft",
        publishedAt: new Date().toISOString().slice(0, 10),
        publishTime: "09:00",
        timezone: "UTC",
        readingMinutes: 5,
        featured: false,
        featuredImage: "",
        featuredImageAlt: title,
        featuredImageCaption: "",
        keyTakeaways: [],
        blocks: [
          { id: "imp-1", type: "h2", text: "Executive Summary" },
          {
            id: "imp-2",
            type: "paragraph",
            text: `Imported from ${importFormat.toUpperCase()} bundle into Klientyora Studio draft queue.`,
          },
        ],
        faqs: [],
        sources: [],
        seo: {
          seoTitle: `${title} | Klientyora`,
          metaDescription: "",
          canonicalUrl: `https://klientyora.com/articles/${slug}`,
          ogImage: "",
          noIndex: false,
        },
      });
      setImportOpen(false);
      setImportTitle("");
      showToast({
        title: "Draft created",
        description: `Saved '${created.title}' to PostgreSQL Drafts.`,
      });
    } catch (error) {
      showToast({
        title: "Import failed",
        description: error instanceof Error ? error.message : "Could not create draft.",
        variant: "error",
      });
    } finally {
      setImporting(false);
    }
  }

  const columns: DataTableColumn<AdminArticle>[] = [
    {
      key: "article",
      header: "Article",
      render: (art) => (
        <div className="flex items-center gap-3 min-w-[260px] max-w-[380px]">
          <ArticleThumbnail
            src={art.featuredImage}
            alt={art.featuredImageAlt}
            size="md"
          />
          <div className="min-w-0">
            <Link
              href={`/admin/articles/${art.id}/edit`}
              className="block truncate text-[13.5px] font-semibold text-ink hover:text-cobalt"
            >
              {art.title}
            </Link>
            <p className="mt-0.5 truncate font-mono text-[11px] text-muted">
              /{art.slug}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (art) => {
        const cat = categories.find((c) => c.slug === art.categorySlug);
        return (
          <div className="space-y-0.5">
            <span
              className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white whitespace-nowrap"
              style={{ backgroundColor: cat?.accentHex ?? "#315BFF" }}
            >
              {cat?.shortName ?? art.categorySlug}
            </span>
            <p className="text-[11px] text-muted whitespace-nowrap">
              {art.subtopic}
            </p>
          </div>
        );
      },
    },
    {
      key: "author",
      header: "Author",
      render: (art) => {
        const author = authors.find((a) => a.id === art.authorId);
        return (
          <div className="flex items-center gap-2 whitespace-nowrap">
            <AuthorAvatar
              name={author?.name ?? "Staff"}
              avatar={author?.avatar}
              size="xs"
            />
            <span className="text-[12.5px] font-medium text-ink">
              {author?.name ?? "Klientyora Staff"}
            </span>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (art) => <StatusBadge status={art.status} />,
    },
    {
      key: "date",
      header: "Published Date",
      render: (art) => (
        <span className="text-[12.5px] text-muted whitespace-nowrap tabular-nums">
          {formatDisplayDate(art.publishedAt)}
        </span>
      ),
    },
    {
      key: "views",
      header: "Views",
      align: "right",
      render: (art) => (
        <span className="font-semibold text-ink tabular-nums">
          {art.views > 0 ? formatNumber(art.views) : "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (art) => {
        const menuOpen = openMenuId === art.id;
        return (
          <div className="relative inline-flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => router.push(`/admin/articles/${art.id}/edit`)}
              title="Open & Edit"
              className="inline-flex h-8 items-center gap-1 rounded-full bg-[#D49E35] px-3.5 text-[11px] font-bold uppercase tracking-wider text-white hover:bg-[#BA8726] cursor-pointer"
            >
              <Edit3 className="h-3 w-3" aria-hidden="true" />
              <span className="hidden xl:inline">Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewArticle(art)}
              title="Preview article"
              aria-label={`Preview ${art.title}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#E3ECEB] text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setOpenMenuId(menuOpen ? null : art.id)}
              aria-label={`More actions for ${art.title}`}
              aria-expanded={menuOpen}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#E3ECEB] text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div
                onMouseLeave={() => setOpenMenuId(null)}
                className="absolute right-0 top-[calc(100%+4px)] z-30 w-44 rounded-[16px] bg-white p-1.5 text-left shadow-[0_14px_30px_-8px_rgba(36,51,50,0.22)] ring-1 ring-[#D3DFDD]"
              >
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenuId(null);
                    router.push(`/admin/articles/${art.id}/edit`);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-ink hover:bg-slate-100 cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-muted" />
                  Open in Editor
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenuId(null);
                    setPreviewArticle(art);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-ink hover:bg-slate-100 cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5 text-muted" />
                  Preview Layout
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenuId(null);
                    void duplicateArticle(art.id)
                      .then((copy) => {
                        showToast({
                          title: "Article duplicated",
                          description: `Created draft '${copy.title}'.`,
                        });
                      })
                      .catch((error) => {
                        showToast({
                          title: "Could not duplicate article",
                          description: error instanceof Error ? error.message : "Request failed.",
                          variant: "error",
                        });
                      });
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-ink hover:bg-slate-100 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5 text-muted" />
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenuId(null);
                    setArchiveTarget(art);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-ink hover:bg-slate-100 cursor-pointer"
                >
                  <Archive className="h-3.5 w-3.5 text-muted" />
                  {art.status === "archived" ? "Restore to Draft" : "Archive"}
                </button>
                <div className="my-1 h-px bg-border" />
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenuId(null);
                    setDeleteTarget(art);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-danger hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            )}
          </div>
        );
      },
    },
  ];

  const tabs: Array<{ key: StatusTab; label: string; count: number }> = [
    { key: "all", label: "All Articles", count: counts.all },
    { key: "published", label: "Published", count: counts.published },
    { key: "draft", label: "Drafts", count: counts.draft },
    { key: "scheduled", label: "Scheduled", count: counts.scheduled },
    { key: "in_review", label: "In Review", count: counts.in_review },
    { key: "archived", label: "Archived", count: counts.archived },
  ];

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <PageHeader
        eyebrow="Editorial Queue"
        eyebrowColor="#D49E35"
        title="Articles"
        description="Create, organize, schedule, and review Klientyora publication stories."
        statsStrip={[
          { label: "Published", value: counts.published, dotColor: "#2F7D75" },
          { label: "Drafts", value: counts.draft, dotColor: "#7A8E8C" },
          { label: "Scheduled", value: counts.scheduled, dotColor: "#D49E35" },
          { label: "In Review", value: counts.in_review, dotColor: "#BA8726" },
        ]}
        actions={
          <>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#E3ECEB] px-4 text-[12px] font-bold text-[#3D5251] hover:bg-[#D4E2E0] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Import Articles</span>
            </button>
            <Link
              href="/admin/articles/new"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#BA8726] transition-colors"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create Article</span>
            </Link>
          </>
        }
      />

      {/* Status Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-white p-1.5 shadow-[0_6px_18px_-8px_rgba(36,51,50,0.12)]">
        {tabs.map((tab) => {
          const active = statusTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setStatusTab(tab.key);
                resetPage();
              }}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[11.5px] font-bold uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer",
                active
                  ? "bg-[#3D5251] text-white"
                  : "text-[#566A68] hover:text-[#243332]"
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                  active ? "bg-[#D49E35] text-white" : "bg-[#E3ECEB] text-[#3D5251]"
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-[18px] bg-white p-4 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            resetPage();
          }}
          placeholder="Search by article title, slug, or subtopic..."
          className="w-full sm:w-64 lg:w-72"
        />
        <FilterDropdown
          ariaLabel="Category filter"
          value={categoryFilter}
          onChange={(v) => {
            setCategoryFilter(v);
            resetPage();
          }}
          options={[
            { value: "all", label: "All Categories" },
            ...categories.map((c) => ({ value: c.slug, label: c.name })),
          ]}
        />
        <FilterDropdown
          ariaLabel="Author filter"
          value={authorFilter}
          onChange={(v) => {
            setAuthorFilter(v);
            resetPage();
          }}
          options={[
            { value: "all", label: "All Authors" },
            ...authors.map((a) => ({ value: a.id, label: a.name })),
          ]}
        />
        <FilterDropdown
          ariaLabel="Publication date filter"
          value={dateFilter}
          onChange={(v) => {
            setDateFilter(v);
            resetPage();
          }}
          options={[
            { value: "all", label: "All Dates" },
            { value: "last7", label: "Dec 10+ (Recent)" },
            { value: "dec2026", label: "December 2026" },
            { value: "nov2026", label: "November 2026" },
          ]}
        />
        <FilterDropdown
          ariaLabel="Sort order"
          value={sortBy}
          onChange={(v) => setSortBy(v as "newest" | "oldest" | "views")}
          options={[
            { value: "newest", label: "Sort: Newest" },
            { value: "oldest", label: "Sort: Oldest" },
            { value: "views", label: "Sort: Most Viewed" },
          ]}
          className="sm:ml-auto"
        />
      </div>

      {/* Articles Table */}
      <DataTable
        columns={columns}
        data={paginated}
        getRowKey={(a) => a.id}
        emptyTitle="No articles match your filters"
        emptyDescription="Clear search keywords or switch status tabs to see all editorial items."
        emptyAction={
          <button
            type="button"
            onClick={() => {
              setStatusTab("all");
              setSearch("");
              setCategoryFilter("all");
              setAuthorFilter("all");
              setDateFilter("all");
              setPage(1);
            }}
            className="h-9 rounded-lg border border-border bg-white px-4 text-[12.5px] font-semibold text-ink hover:bg-slate-50 cursor-pointer"
          >
            Reset Filters
          </button>
        }
        footer={
          <Pagination
            page={page}
            pageSize={pageSize}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        }
      />

      {/* Preview Modal */}
      <ArticlePreviewModal
        open={previewArticle !== null}
        onClose={() => setPreviewArticle(null)}
        article={previewArticle}
        category={categories.find((c) => c.slug === previewArticle?.categorySlug)}
        author={authors.find((a) => a.id === previewArticle?.authorId)}
      />

      {/* Archive Confirmation */}
      <ConfirmationDialog
        open={archiveTarget !== null}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (!archiveTarget) return;
          const target = archiveTarget;
          const next = target.status === "archived" ? "draft" : "archived";
          void updateArticleStatus(target.id, next)
            .then(() => {
              showToast({
                title:
                  next === "archived"
                    ? "Article archived"
                    : "Article restored to Drafts",
                description: target.title,
              });
            })
            .catch((error) => {
              showToast({
                title: "Could not update status",
                description: error instanceof Error ? error.message : "Request failed.",
                variant: "error",
              });
            });
        }}
        title={
          archiveTarget?.status === "archived"
            ? "Restore article to drafts?"
            : "Archive this article?"
        }
        description={
          archiveTarget?.status === "archived"
            ? "This article will move back to the Drafts queue so editors can revise and republish it."
            : "Archived stories remain saved in the CMS but are hidden from active publication schedules."
        }
        confirmLabel={
          archiveTarget?.status === "archived" ? "Restore Draft" : "Archive Article"
        }
        variant="primary"
      />

      {/* Delete Confirmation */}
      <ConfirmationDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          void deleteArticle(target.id)
            .then(() => {
              showToast({
                title: "Article deleted",
                description: `'${target.title}' removed from PostgreSQL.`,
                variant: "info",
              });
            })
            .catch((error) => {
              showToast({
                title: "Could not delete article",
                description: error instanceof Error ? error.message : "Delete failed.",
                variant: "error",
              });
            });
        }}
        title="Delete article?"
        description="This permanently deletes the article from PostgreSQL and removes it from homepage curation slots."
        confirmLabel="Delete Article"
        variant="danger"
        details={
          deleteTarget
            ? [
                { label: "Title", value: deleteTarget.title },
                { label: "Status", value: deleteTarget.status },
              ]
            : undefined
        }
      />

      {/* Import Articles Demo Modal */}
      {importOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[2px]"
          onClick={() => setImportOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Import Articles (Demo)"
        >
          <div
            className="w-full max-w-md rounded-[22px] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold text-[#243332]">
                  Import Article Bundle
                </h2>
                <p className="mt-0.5 text-[12px] text-[#6C7E7C]">
                  Create a structured draft record directly in PostgreSQL.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                aria-label="Close import modal"
                className="rounded-full p-1.5 text-[#6C7E7C] hover:bg-[#E3ECEB] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleImportSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-[12px] font-semibold text-[#243332] mb-1.5">
                  Source Format
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(["json", "markdown"] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setImportFormat(fmt)}
                      className={cn(
                        "rounded-full px-3 py-2 text-[12px] font-bold uppercase tracking-wider cursor-pointer transition-colors",
                        importFormat === fmt
                          ? "bg-[#3D5251] text-white"
                          : "bg-[#E3ECEB] text-[#566A68] hover:text-[#243332]"
                      )}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label
                  htmlFor="import-title"
                  className="block text-[12px] font-semibold text-[#243332] mb-1.5"
                >
                  Article Headline
                </label>
                <input
                  id="import-title"
                  type="text"
                  value={importTitle}
                  onChange={(e) => setImportTitle(e.target.value)}
                  placeholder="e.g. Evaluating Inference Latency Across Edge Clusters"
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="import-category"
                  className="block text-[12px] font-semibold text-[#243332] mb-1.5"
                >
                  Target Category
                </label>
                <select
                  id="import-category"
                  value={importCategory}
                  onChange={(e) => setImportCategory(e.target.value as CategorySlug)}
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] font-semibold text-[#243332] focus:outline-none"
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="h-9 rounded-full bg-[#E3ECEB] px-5 text-[12.5px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="h-9 rounded-full bg-[#D49E35] px-5 text-[12.5px] font-bold text-white hover:bg-[#BA8726] disabled:opacity-60 cursor-pointer"
                >
                  {importing ? "Creating..." : "Import as Draft"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
