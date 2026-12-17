"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  Clock,
  Eye,
  Globe2,
  ImagePlus,
  Loader2,
  Lock,
  Save,
  Send,
  Settings2,
  Sparkles,
  Unlock,
  X,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { FormField } from "@/components/admin/FormField";
import { ImagePickerModal } from "@/components/admin/ImagePicker";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { ArticlePreviewModal } from "@/components/admin/ArticlePreview";
import { cn, estimateReadingMinutes, slugify } from "@/lib/utils";
import type {
  AdminArticle,
  ArticleBlock,
  ArticleStatus,
  CategorySlug,
} from "@/types/admin";

interface ArticleEditorWorkspaceProps {
  articleId?: string;
}

type SidebarTab = "general" | "image" | "seo" | "publishing";
type SaveState = "saved" | "unsaved" | "saving";

function computeWordCount(article: AdminArticle): number {
  const chunks: string[] = [
    article.title,
    article.subtitle,
    article.excerpt,
    ...article.keyTakeaways,
  ];
  for (const block of article.blocks) {
    if ("text" in block) chunks.push(block.text);
    if ("quote" in block) chunks.push(block.quote);
    if ("items" in block) chunks.push(...block.items);
    if ("body" in block) chunks.push(block.title, block.body);
    if ("rows" in block) {
      chunks.push(...block.headers, ...block.rows.flat());
    }
  }
  return chunks
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function buildInitialDraft(): AdminArticle {
  return {
    id: "new-draft",
    slug: "",
    title: "",
    subtitle: "",
    excerpt: "",
    categorySlug: "artificial-intelligence",
    subtopic: "AI Agents",
    authorId: "mark",
    tags: ["ai-agents"],
    status: "draft",
    publishedAt: "2026-12-18",
    publishTime: "09:00",
    timezone: "UTC",
    updatedAt: new Date().toISOString(),
    readingMinutes: 5,
    featured: false,
    featuredImage: "/images/articles/hero-ai-agents.jpg",
    featuredImageAlt: "",
    featuredImageCaption: "",
    views: 0,
    keyTakeaways: [
      "",
    ],
    blocks: [
      { id: "blk-init-1", type: "h2", text: "" },
      { id: "blk-init-2", type: "paragraph", text: "" },
    ],
    faqs: [],
    sources: [],
    seo: {
      seoTitle: "",
      metaDescription: "",
      canonicalUrl: "",
      ogImage: "/images/articles/hero-ai-agents.jpg",
      noIndex: false,
    },
  };
}

export function ArticleEditorWorkspace({ articleId }: ArticleEditorWorkspaceProps) {
  const router = useRouter();
  const {
    articles,
    authors,
    categories,
    tags: allTags,
    getArticleById,
    createArticle,
    updateArticle,
  } = useAdminStore();
  const { showToast } = useToast();

  const existing = articleId ? getArticleById(articleId) : undefined;
  const isEditMode = Boolean(articleId && existing);

  const [draft, setDraft] = useState<AdminArticle>(() =>
    existing ? structuredClone(existing) : buildInitialDraft()
  );
  const [slugLocked, setSlugLocked] = useState<boolean>(Boolean(existing));
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [lastSavedAt, setLastSavedAt] = useState<string>("Just now");
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("general");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [featuredPickerOpen, setFeaturedPickerOpen] = useState(false);
  const [ogPickerOpen, setOgPickerOpen] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleDate, setScheduleDate] = useState(draft.publishedAt);
  const [scheduleTime, setScheduleTime] = useState(draft.publishTime);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState("");

  const activeCategory = categories.find((c) => c.slug === draft.categorySlug);
  const activeAuthor = authors.find((a) => a.id === draft.authorId);

  const wordCount = useMemo(() => computeWordCount(draft), [draft]);
  const estimatedMinutes = useMemo(
    () => estimateReadingMinutes(wordCount),
    [wordCount]
  );

  // Simulated autosave debounce after unsaved edits
  useEffect(() => {
    if (saveState !== "unsaved") return;
    const timer = window.setTimeout(() => {
      setSaveState("saving");
      window.setTimeout(() => {
        setSaveState("saved");
        setLastSavedAt(
          new Intl.DateTimeFormat("en-US", {
            hour: "numeric",
            minute: "2-digit",
          }).format(new Date())
        );
      }, 380);
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [saveState, draft]);

  function patchDraft(patch: Partial<AdminArticle>) {
    setValidationError(null);
    setSaveState("unsaved");
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  function handleTitleChange(title: string) {
    const nextSlug = slugLocked ? draft.slug : slugify(title);
    patchDraft({
      title,
      slug: nextSlug,
      seo: {
        ...draft.seo,
        seoTitle: draft.seo.seoTitle || (title ? `${title} | Klientyora` : ""),
        canonicalUrl: nextSlug
          ? `https://klientyora.com/articles/${nextSlug}`
          : "",
      },
    });
  }

  function handleCategoryChange(slug: CategorySlug) {
    const cat = categories.find((c) => c.slug === slug);
    patchDraft({
      categorySlug: slug,
      subtopic: cat?.subtopics[0] ?? "",
    });
  }

  function validateRequired(): boolean {
    if (!draft.title.trim()) {
      setValidationError("Please enter an article title before saving or publishing.");
      return false;
    }
    if (!draft.slug.trim()) {
      setValidationError("Please provide a valid URL slug.");
      return false;
    }
    return true;
  }

  function persistArticle(statusOverride?: ArticleStatus, note?: string) {
    if (!validateRequired()) return false;
    const normalized: AdminArticle = {
      ...draft,
      status: statusOverride ?? draft.status,
      readingMinutes: draft.readingMinutes || estimatedMinutes,
      seo: {
        ...draft.seo,
        seoTitle: draft.seo.seoTitle || `${draft.title} | Klientyora`,
        metaDescription: draft.seo.metaDescription || draft.excerpt || draft.subtitle,
        canonicalUrl:
          draft.seo.canonicalUrl || `https://klientyora.com/articles/${draft.slug}`,
        ogImage: draft.seo.ogImage || draft.featuredImage,
      },
    };

    if (isEditMode && articleId) {
      updateArticle(articleId, normalized, note);
      setDraft(normalized);
    } else {
      const { id: _ignored, updatedAt: _u, views: _v, ...payload } = normalized;
      void _ignored;
      void _u;
      void _v;
      const created = createArticle(payload);
      router.replace(`/admin/articles/${created.id}/edit`);
    }

    setSaveState("saved");
    setLastSavedAt("Just now");
    return true;
  }

  function toggleTag(tagSlug: string) {
    const exists = draft.tags.includes(tagSlug);
    patchDraft({
      tags: exists
        ? draft.tags.filter((t) => t !== tagSlug)
        : [...draft.tags, tagSlug],
    });
  }

  function addCustomTag(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const s = slugify(tagInput);
    if (!s) return;
    if (!draft.tags.includes(s)) {
      patchDraft({ tags: [...draft.tags, s] });
    }
    setTagInput("");
  }

  if (articleId && !existing) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-border bg-white p-8 text-center">
        <h1 className="text-[18px] font-bold text-ink">Article not found</h1>
        <p className="mt-1 text-[13px] text-muted">
          The requested article ID does not exist in this demo CMS session ({articles.length} total articles loaded).
        </p>
        <Link
          href="/admin/articles"
          className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-cobalt px-4 text-[13px] font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Articles
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Publishing Toolbar */}
      <div className="sticky top-[60px] z-20 -mx-4 sm:-mx-6 lg:-mx-8 border-b border-border bg-white/95 px-4 py-3 sm:px-6 lg:px-8 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/admin/articles"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-[12.5px] font-semibold text-ink hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Back to Articles</span>
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="max-w-[260px] sm:max-w-[360px] truncate text-[14px] font-bold text-ink">
                  {draft.title || "Untitled Article"}
                </p>
                <StatusBadge status={draft.status} />
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                {saveState === "saving" ? (
                  <span className="inline-flex items-center gap-1 text-cobalt font-semibold">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Autosaving...
                  </span>
                ) : saveState === "unsaved" ? (
                  <span className="inline-flex items-center gap-1 text-warning font-semibold">
                    <span className="h-1.5 w-1.5 rounded-full bg-warning" />
                    Unsaved Changes
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-success font-medium">
                    <Check className="h-3 w-3" />
                    Saved ({lastSavedAt})
                  </span>
                )}
                <span>·</span>
                <span className="tabular-nums">{wordCount} words</span>
                <span>·</span>
                <span className="tabular-nums">{estimatedMinutes} min read</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 text-[12.5px] font-semibold text-ink hover:bg-slate-50 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
              <span>Preview</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (persistArticle("draft", "Saved article draft")) {
                  showToast({
                    title: "Draft saved",
                    description: `'${draft.title}' saved to your editorial workspace.`,
                  });
                }
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 text-[12.5px] font-semibold text-ink hover:bg-slate-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
              <span>Save Draft</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!validateRequired()) return;
                setScheduleDate(draft.publishedAt);
                setScheduleTime(draft.publishTime);
                setScheduleModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-cobalt/30 bg-cobalt-soft px-3.5 text-[12.5px] font-semibold text-cobalt hover:bg-cobalt hover:text-white transition-colors cursor-pointer"
            >
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Schedule</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!validateRequired()) return;
                setPublishConfirmOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-cobalt px-4 text-[12.5px] font-semibold text-white shadow-sm hover:bg-cobalt-dark transition-colors cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{draft.status === "published" ? "Update Live" : "Publish"}</span>
            </button>
          </div>
        </div>
      </div>

      {validationError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-medium text-danger"
        >
          {validationError}
        </div>
      )}

      {/* Main Editor Canvas + Settings Sidebar */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left: Comfortable Editorial Writing Column */}
        <div className="mx-auto w-full max-w-[840px] space-y-5">
          {/* Headline & Core Metadata Card */}
          <section className="rounded-2xl border border-border bg-white p-5 sm:p-7 shadow-[0_1px_2px_rgba(17,24,39,0.03)] space-y-5">
            <div className="space-y-3">
              <label htmlFor="article-title" className="sr-only">
                Article Title
              </label>
              <input
                id="article-title"
                type="text"
                value={draft.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Write a clear, authoritative technology headline..."
                className="w-full bg-transparent text-[26px] sm:text-[32px] font-bold leading-tight tracking-tight text-ink placeholder:text-slate-300 focus:outline-none"
              />

              {/* Slug row */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-canvas/70 px-3 py-2 text-[12px]">
                <span className="font-semibold text-muted">URL Slug:</span>
                <span className="font-mono text-muted">klientyora.com/articles/</span>
                <input
                  type="text"
                  aria-label="Article URL slug"
                  value={draft.slug}
                  onChange={(e) => {
                    setSlugLocked(true);
                    patchDraft({ slug: slugify(e.target.value) });
                  }}
                  placeholder="auto-generated-from-title"
                  className="min-w-[180px] flex-1 bg-transparent font-mono font-semibold text-cobalt focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const nextLocked = !slugLocked;
                    setSlugLocked(nextLocked);
                    if (!nextLocked && draft.title) {
                      patchDraft({ slug: slugify(draft.title) });
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-white px-2 py-0.5 text-[11px] font-semibold text-muted hover:text-ink cursor-pointer"
                  title={slugLocked ? "Manual slug locked — click to auto-sync" : "Auto-syncing from title"}
                >
                  {slugLocked ? (
                    <>
                      <Lock className="h-3 w-3" />
                      Manual
                    </>
                  ) : (
                    <>
                      <Unlock className="h-3 w-3 text-cobalt" />
                      Auto-sync
                    </>
                  )}
                </button>
              </div>
            </div>

            <FormField label="Subtitle / Standfirst" htmlFor="article-subtitle">
              <textarea
                id="article-subtitle"
                rows={2}
                value={draft.subtitle}
                onChange={(e) => patchDraft({ subtitle: e.target.value })}
                placeholder="One-to-two sentence deck summarizing the core architectural or market thesis..."
                className="w-full rounded-xl border border-border bg-canvas/40 px-3.5 py-2.5 text-[14px] leading-relaxed text-ink focus:border-cobalt focus:bg-white focus:outline-none"
              />
            </FormField>

            <FormField
              label="Excerpt"
              htmlFor="article-excerpt"
              hint="Shown in homepage hero slides, category grids, and social summaries."
            >
              <textarea
                id="article-excerpt"
                rows={2}
                value={draft.excerpt}
                onChange={(e) => patchDraft({ excerpt: e.target.value })}
                placeholder="Concise summary for cards and search listings..."
                className="w-full rounded-xl border border-border bg-canvas/40 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-ink focus:border-cobalt focus:bg-white focus:outline-none"
              />
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField label="Category" htmlFor="main-category" required>
                <select
                  id="main-category"
                  value={draft.categorySlug}
                  onChange={(e) =>
                    handleCategoryChange(e.target.value as CategorySlug)
                  }
                  className="h-9 w-full rounded-lg border border-border bg-white px-3 text-[13px] font-medium text-ink focus:border-cobalt focus:outline-none"
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Subtopic" htmlFor="main-subtopic">
                <select
                  id="main-subtopic"
                  value={draft.subtopic}
                  onChange={(e) => patchDraft({ subtopic: e.target.value })}
                  className="h-9 w-full rounded-lg border border-border bg-white px-3 text-[13px] font-medium text-ink focus:border-cobalt focus:outline-none"
                >
                  {(activeCategory?.subtopics ?? []).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Author" htmlFor="main-author" required>
                <select
                  id="main-author"
                  value={draft.authorId}
                  onChange={(e) => patchDraft({ authorId: e.target.value })}
                  className="h-9 w-full rounded-lg border border-border bg-white px-3 text-[13px] font-medium text-ink focus:border-cobalt focus:outline-none"
                >
                  {authors.map((au) => (
                    <option key={au.id} value={au.id}>
                      {au.name}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
          </section>

          {/* Rich Structured Content Editor */}
          <RichTextEditor
            blocks={draft.blocks}
            onChangeBlocks={(blocks: ArticleBlock[]) =>
              patchDraft({
                blocks,
                readingMinutes: estimateReadingMinutes(
                  computeWordCount({ ...draft, blocks })
                ),
              })
            }
            keyTakeaways={draft.keyTakeaways}
            onChangeKeyTakeaways={(keyTakeaways) => patchDraft({ keyTakeaways })}
            faqs={draft.faqs}
            onChangeFaqs={(faqs) => patchDraft({ faqs })}
            sources={draft.sources}
            onChangeSources={(sources) => patchDraft({ sources })}
            articleSlug={draft.slug}
          />
        </div>

        {/* Right: Tabbed Article Settings Sidebar */}
        <aside aria-label="Article settings" className="space-y-4">
          <div className="sticky top-[132px] rounded-2xl border border-border bg-white shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-hidden">
            {/* Tabs */}
            <div className="grid grid-cols-4 border-b border-border bg-canvas/80 p-1">
              {(
                [
                  { key: "general", label: "General", icon: Settings2 },
                  { key: "image", label: "Image", icon: ImagePlus },
                  { key: "seo", label: "SEO", icon: Globe2 },
                  { key: "publishing", label: "Publish", icon: Clock },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = sidebarTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setSidebarTab(tab.key)}
                    className={cn(
                      "flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-semibold transition-colors cursor-pointer",
                      active
                        ? "bg-white text-cobalt shadow-xs"
                        : "text-muted hover:text-ink"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-5 space-y-4 max-h-[calc(100vh-220px)] overflow-y-auto admin-scrollbar">
              {sidebarTab === "general" && (
                <>
                  <FormField label="Category" htmlFor="side-cat">
                    <select
                      id="side-cat"
                      value={draft.categorySlug}
                      onChange={(e) =>
                        handleCategoryChange(e.target.value as CategorySlug)
                      }
                      className="h-9 w-full rounded-lg border border-border bg-white px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                    >
                      {categories.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Author" htmlFor="side-author">
                    <select
                      id="side-author"
                      value={draft.authorId}
                      onChange={(e) => patchDraft({ authorId: e.target.value })}
                      className="h-9 w-full rounded-lg border border-border bg-white px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                    >
                      {authors.map((au) => (
                        <option key={au.id} value={au.id}>
                          {au.name} ({au.role})
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Reading Time (minutes)" htmlFor="side-readtime">
                    <input
                      id="side-readtime"
                      type="number"
                      min={1}
                      max={60}
                      value={draft.readingMinutes}
                      onChange={(e) =>
                        patchDraft({
                          readingMinutes: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink tabular-nums focus:border-cobalt focus:outline-none"
                    />
                  </FormField>

                  <div className="flex items-center justify-between rounded-xl border border-border bg-canvas/60 px-3.5 py-2.5">
                    <div>
                      <p className="text-[12.5px] font-semibold text-ink">
                        Featured Article
                      </p>
                      <p className="text-[11px] text-muted">
                        Eligible for Homepage Hero rotation
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={draft.featured}
                      onClick={() => patchDraft({ featured: !draft.featured })}
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer",
                        draft.featured ? "bg-cobalt" : "bg-slate-300"
                      )}
                    >
                      <span
                        className={cn(
                          "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                          draft.featured ? "translate-x-6" : "translate-x-1"
                        )}
                      />
                    </button>
                  </div>

                  {/* Tags picker */}
                  <div className="space-y-2">
                    <label className="block text-[12px] font-semibold text-ink">
                      Tags ({draft.tags.length})
                    </label>
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={addCustomTag}
                      placeholder="Type tag & press Enter..."
                      className="h-8 w-full rounded-lg border border-border px-3 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {allTags.slice(0, 14).map((t) => {
                        const active = draft.tags.includes(t.slug);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => toggleTag(t.slug)}
                            className={cn(
                              "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer",
                              active
                                ? "border-cobalt bg-cobalt-soft text-cobalt"
                                : "border-border bg-white text-muted hover:text-ink"
                            )}
                          >
                            {t.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {sidebarTab === "image" && (
                <>
                  <div className="space-y-2">
                    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-border bg-slate-100">
                      {draft.featuredImage ? (
                        <Image
                          src={draft.featuredImage}
                          alt={draft.featuredImageAlt || "Featured preview"}
                          fill
                          sizes="340px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-muted">
                          No featured image
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setFeaturedPickerOpen(true)}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-cobalt/30 bg-cobalt-soft text-[12.5px] font-semibold text-cobalt hover:bg-cobalt hover:text-white transition-colors cursor-pointer"
                    >
                      <ImagePlus className="h-4 w-4" />
                      Select from Media Library
                    </button>
                  </div>

                  <FormField label="Alt Text" htmlFor="feat-alt">
                    <textarea
                      id="feat-alt"
                      rows={2}
                      value={draft.featuredImageAlt}
                      onChange={(e) =>
                        patchDraft({ featuredImageAlt: e.target.value })
                      }
                      placeholder="Descriptive alt text for screen readers and SEO..."
                      className="w-full rounded-lg border border-border px-3 py-2 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                    />
                  </FormField>

                  <FormField label="Caption" htmlFor="feat-caption">
                    <input
                      id="feat-caption"
                      type="text"
                      value={draft.featuredImageCaption}
                      onChange={(e) =>
                        patchDraft({ featuredImageCaption: e.target.value })
                      }
                      placeholder="Editorial caption under featured photo..."
                      className="h-9 w-full rounded-lg border border-border px-3 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                    />
                  </FormField>
                </>
              )}

              {sidebarTab === "seo" && (
                <>
                  {/* Live Google Search Snippet Preview */}
                  <div className="rounded-xl border border-border bg-canvas/70 p-3.5">
                    <p className="mb-1.5 flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-muted">
                      <Sparkles className="h-3 w-3 text-cobalt" />
                      Search Snippet Preview
                    </p>
                    <p className="truncate text-[11px] text-emerald-700">
                      klientyora.com › articles › {draft.slug || "article-slug"}
                    </p>
                    <p className="mt-0.5 text-[14.5px] font-semibold leading-snug text-[#1A0DAB] line-clamp-2">
                      {draft.seo.seoTitle || draft.title || "Article Title | Klientyora"}
                    </p>
                    <p className="mt-1 text-[12px] leading-snug text-slate-600 line-clamp-2">
                      {draft.seo.metaDescription ||
                        draft.excerpt ||
                        draft.subtitle ||
                        "Meta description preview appears here as you edit."}
                    </p>
                  </div>

                  <FormField
                    label="SEO Title"
                    htmlFor="seo-title"
                    rightLabel={
                      <span className="text-[11px] text-muted tabular-nums">
                        {(draft.seo.seoTitle || draft.title).length}/65
                      </span>
                    }
                  >
                    <input
                      id="seo-title"
                      type="text"
                      value={draft.seo.seoTitle}
                      onChange={(e) =>
                        patchDraft({
                          seo: { ...draft.seo, seoTitle: e.target.value },
                        })
                      }
                      placeholder={draft.title || "SEO page title..."}
                      className="h-9 w-full rounded-lg border border-border px-3 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                    />
                  </FormField>

                  <FormField
                    label="Meta Description"
                    htmlFor="seo-desc"
                    rightLabel={
                      <span className="text-[11px] text-muted tabular-nums">
                        {draft.seo.metaDescription.length}/160
                      </span>
                    }
                  >
                    <textarea
                      id="seo-desc"
                      rows={3}
                      value={draft.seo.metaDescription}
                      onChange={(e) =>
                        patchDraft({
                          seo: { ...draft.seo, metaDescription: e.target.value },
                        })
                      }
                      placeholder="Concise search summary..."
                      className="w-full rounded-lg border border-border px-3 py-2 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                    />
                  </FormField>

                  <FormField label="Canonical URL" htmlFor="seo-canon">
                    <input
                      id="seo-canon"
                      type="url"
                      value={draft.seo.canonicalUrl}
                      onChange={(e) =>
                        patchDraft({
                          seo: { ...draft.seo, canonicalUrl: e.target.value },
                        })
                      }
                      placeholder={`https://klientyora.com/articles/${draft.slug}`}
                      className="h-9 w-full rounded-lg border border-border px-3 font-mono text-[11.5px] text-ink focus:border-cobalt focus:outline-none"
                    />
                  </FormField>

                  <div className="space-y-1.5">
                    <label className="block text-[12px] font-semibold text-ink">
                      Open Graph Image
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={draft.seo.ogImage}
                        onChange={(e) =>
                          patchDraft({
                            seo: { ...draft.seo, ogImage: e.target.value },
                          })
                        }
                        className="h-8 flex-1 rounded-lg border border-border px-2.5 font-mono text-[11.5px] text-ink focus:border-cobalt focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setOgPickerOpen(true)}
                        className="h-8 rounded-lg border border-border bg-canvas px-2.5 text-[11.5px] font-semibold text-ink hover:bg-slate-100 cursor-pointer"
                      >
                        Pick
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-border bg-canvas/60 px-3.5 py-2.5">
                    <div>
                      <p className="text-[12.5px] font-semibold text-ink">
                        Search Indexing
                      </p>
                      <p className="text-[11px] text-muted">
                        {draft.seo.noIndex ? "noindex (hidden)" : "index, follow (public)"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        patchDraft({
                          seo: { ...draft.seo, noIndex: !draft.seo.noIndex },
                        })
                      }
                      className={cn(
                        "rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer",
                        draft.seo.noIndex
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-50 text-success"
                      )}
                    >
                      {draft.seo.noIndex ? "Noindex" : "Indexed"}
                    </button>
                  </div>
                </>
              )}

              {sidebarTab === "publishing" && (
                <>
                  <FormField label="Workflow State" htmlFor="pub-status">
                    <select
                      id="pub-status"
                      value={draft.status}
                      onChange={(e) =>
                        patchDraft({ status: e.target.value as ArticleStatus })
                      }
                      className="h-9 w-full rounded-lg border border-border bg-white px-3 text-[13px] font-medium text-ink focus:border-cobalt focus:outline-none"
                    >
                      <option value="draft">Draft</option>
                      <option value="in_review">In Review</option>
                      <option value="scheduled">Scheduled</option>
                      <option value="published">Published</option>
                      <option value="archived">Archived</option>
                    </select>
                  </FormField>

                  <FormField label="Publication Date" htmlFor="pub-date">
                    <input
                      id="pub-date"
                      type="date"
                      value={draft.publishedAt}
                      onChange={(e) => patchDraft({ publishedAt: e.target.value })}
                      className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink tabular-nums focus:border-cobalt focus:outline-none"
                    />
                  </FormField>

                  <div className="grid grid-cols-2 gap-3">
                    <FormField label="Time" htmlFor="pub-time">
                      <input
                        id="pub-time"
                        type="time"
                        value={draft.publishTime}
                        onChange={(e) =>
                          patchDraft({ publishTime: e.target.value })
                        }
                        className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink tabular-nums focus:border-cobalt focus:outline-none"
                      />
                    </FormField>
                    <FormField label="Timezone" htmlFor="pub-tz">
                      <select
                        id="pub-tz"
                        value={draft.timezone}
                        onChange={(e) => patchDraft({ timezone: e.target.value })}
                        className="h-9 w-full rounded-lg border border-border bg-white px-2.5 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                      >
                        {["UTC", "America/New_York", "Europe/London", "Europe/Berlin", "Asia/Kolkata"].map(
                          (tz) => (
                            <option key={tz} value={tz}>
                              {tz}
                            </option>
                          )
                        )}
                      </select>
                    </FormField>
                  </div>
                </>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Article Preview Modal */}
      <ArticlePreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        article={draft}
        category={activeCategory}
        author={activeAuthor}
      />

      {/* Media Library Pickers */}
      <ImagePickerModal
        open={featuredPickerOpen}
        onClose={() => setFeaturedPickerOpen(false)}
        selectedUrl={draft.featuredImage}
        onSelect={(media) =>
          patchDraft({
            featuredImage: media.url,
            featuredImageAlt: draft.featuredImageAlt || media.alt,
            featuredImageCaption: draft.featuredImageCaption || media.caption,
          })
        }
        title="Select Featured Article Image"
      />
      <ImagePickerModal
        open={ogPickerOpen}
        onClose={() => setOgPickerOpen(false)}
        selectedUrl={draft.seo.ogImage}
        onSelect={(media) =>
          patchDraft({
            seo: { ...draft.seo, ogImage: media.url },
          })
        }
        title="Select Open Graph Social Image"
      />

      {/* Confirm Publish Dialog */}
      {publishConfirmOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[2px]"
          onClick={() => setPublishConfirmOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Publication"
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-success">
                  Ready to Publish (Demo)
                </span>
                <h2 className="mt-2 text-[17px] font-bold text-ink">
                  Confirm Article Publication
                </h2>
                <p className="mt-1 text-[12.5px] text-muted">
                  Review editorial details before marking this article published in the demo workspace.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPublishConfirmOpen(false)}
                className="rounded-lg p-1 text-muted hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 divide-y divide-border rounded-xl border border-border bg-canvas/70 px-3.5 py-1 text-[12.5px]">
              <div className="flex justify-between gap-3 py-2">
                <dt className="text-muted">Article Title</dt>
                <dd className="font-semibold text-ink text-right max-w-[240px] truncate">
                  {draft.title}
                </dd>
              </div>
              <div className="flex justify-between gap-3 py-2">
                <dt className="text-muted">Author</dt>
                <dd className="font-semibold text-ink">
                  {activeAuthor?.name ?? "Klientyora Staff"}
                </dd>
              </div>
              <div className="flex justify-between gap-3 py-2">
                <dt className="text-muted">Category</dt>
                <dd className="font-semibold text-ink">
                  {activeCategory?.name ?? draft.categorySlug}
                </dd>
              </div>
              <div className="flex justify-between gap-3 py-2">
                <dt className="text-muted">Publication Time</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {draft.publishedAt} · {draft.publishTime} {draft.timezone}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPublishConfirmOpen(false)}
                className="h-9 rounded-lg border border-border px-4 text-[12.5px] font-semibold text-ink hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setPublishConfirmOpen(false);
                  if (persistArticle("published", "Published article")) {
                    showToast({
                      title: "Article published (Demo)",
                      description: `'${draft.title}' is now marked Published in the CMS.`,
                    });
                  }
                }}
                className="h-9 rounded-lg bg-success px-4 text-[12.5px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              >
                Confirm Publish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Schedule Modal */}
      {scheduleModalOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[2px]"
          onClick={() => setScheduleModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Schedule Article Publication"
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-bold text-ink">
                  Schedule Publication
                </h2>
                <p className="mt-1 text-[12.5px] text-muted">
                  Choose when &ldquo;{draft.title}&rdquo; should appear in the scheduled queue.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                className="rounded-lg p-1 text-muted hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <FormField label="Date" htmlFor="sched-date">
                <input
                  id="sched-date"
                  type="date"
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>
              <FormField label="Time" htmlFor="sched-time">
                <input
                  id="sched-time"
                  type="time"
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>
            </div>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                className="h-9 rounded-lg border border-border px-4 text-[12.5px] font-semibold text-ink hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setScheduleModalOpen(false);
                  const nextDraft: AdminArticle = {
                    ...draft,
                    publishedAt: scheduleDate,
                    publishTime: scheduleTime,
                    status: "scheduled",
                  };
                  setDraft(nextDraft);
                  if (isEditMode && articleId) {
                    updateArticle(articleId, nextDraft, "Scheduled article");
                  } else {
                    const { id: _i, updatedAt: _u, views: _v, ...rest } = nextDraft;
                    void _i;
                    void _u;
                    void _v;
                    const created = createArticle(rest);
                    router.replace(`/admin/articles/${created.id}/edit`);
                  }
                  setSaveState("saved");
                  showToast({
                    title: "Article scheduled (Demo)",
                    description: `Queued for ${scheduleDate} at ${scheduleTime} ${draft.timezone}.`,
                  });
                }}
                className="h-9 rounded-lg bg-cobalt px-4 text-[12.5px] font-semibold text-white hover:bg-cobalt-dark cursor-pointer"
              >
                Confirm Schedule
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
