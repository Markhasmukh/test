"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Save } from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ConfirmationDialog } from "@/components/admin/ConfirmationDialog";
import { LoadingState } from "@/components/admin/LoadingState";
import type { ArticleStatus } from "@/types/admin";
import { StepSidebar } from "./article-wizard/StepSidebar";
import { Step01SelectCategory } from "./article-wizard/Step01SelectCategory";
import { Step02Heading } from "./article-wizard/Step02Heading";
import { Step03Content } from "./article-wizard/Step03Content";
import { Step04Images } from "./article-wizard/Step04Images";
import { Step05SummaryReferences } from "./article-wizard/Step05SummaryReferences";
import { Step06GoogleSnippet } from "./article-wizard/Step06GoogleSnippet";
import { Step07TagsInfo } from "./article-wizard/Step07TagsInfo";
import { Step08TechnicalSeo } from "./article-wizard/Step08TechnicalSeo";
import { Step09PreviewPublish } from "./article-wizard/Step09PreviewPublish";
import {
  WIZARD_STEPS,
  articleToDraftState,
  computeStepVisualState,
  computeWordCountAndMinutes,
  createBlankArticleDraft,
  draftToSavePayload,
  validateArticleForPublish,
  validateStepBeforeContinue,
  type ArticleDraftState,
  type StepVisualState,
  type WizardStepNumber,
} from "./article-wizard/wizardTypes";
import {
  wizardPrimaryButtonClass,
  wizardSecondaryButtonClass,
} from "./article-wizard/sharedStyles";

interface ArticleEditorWorkspaceProps {
  articleId?: string;
}

export function ArticleEditorWorkspace({
  articleId,
}: ArticleEditorWorkspaceProps) {
  const {
    hydrated,
    categories,
    authors,
    getArticleById,
    createArticle,
    updateArticle,
  } = useAdminStore();
  const { showToast } = useToast();

  const existingArticle = articleId ? getArticleById(articleId) : undefined;
  const [savedArticleId, setSavedArticleId] = useState<string | undefined>(
    articleId
  );
  const isEditMode = Boolean(savedArticleId);

  const [draft, setDraft] = useState<ArticleDraftState>(() =>
    existingArticle
      ? articleToDraftState(existingArticle)
      : createBlankArticleDraft()
  );
  const [initializedFromStore, setInitializedFromStore] = useState(
    !articleId || Boolean(existingArticle)
  );

  const [currentStep, setCurrentStep] = useState<WizardStepNumber>(1);
  const [visitedSteps, setVisitedSteps] = useState<Set<WizardStepNumber>>(
    () => new Set([1])
  );
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(
    Boolean(existingArticle)
  );
  const [canonicalManuallyEdited, setCanonicalManuallyEdited] = useState(() => {
    if (!existingArticle) return false;
    const expected = `https://klientyora.com/articles/${existingArticle.slug}`;
    return Boolean(
      existingArticle.seo.canonicalUrl &&
        existingArticle.seo.canonicalUrl !== expected
    );
  });
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const workspaceTopRef = useRef<HTMLDivElement | null>(null);

  // Hydrate edit state once the backend bootstrap finishes loading in AdminStoreProvider
  useEffect(() => {
    if (!articleId || initializedFromStore || !hydrated) return;
    const found = getArticleById(articleId);
    if (found) {
      setDraft(articleToDraftState(found));
      setSlugManuallyEdited(true);
      const expected = `https://klientyora.com/articles/${found.slug}`;
      setCanonicalManuallyEdited(
        Boolean(found.seo.canonicalUrl && found.seo.canonicalUrl !== expected)
      );
    }
    setInitializedFromStore(true);
  }, [articleId, hydrated, initializedFromStore, getArticleById]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.slug === draft.categorySlug),
    [categories, draft.categorySlug]
  );

  const selectedAuthor = useMemo(
    () => authors.find((a) => a.id === draft.authorId),
    [authors, draft.authorId]
  );

  const liveWordStats = useMemo(
    () => computeWordCountAndMinutes(draft.blocks),
    [draft.blocks]
  );

  const stepStates = useMemo(() => {
    const map = {} as Record<WizardStepNumber, StepVisualState>;
    for (const def of WIZARD_STEPS) {
      map[def.number] = computeStepVisualState(
        def.number,
        currentStep,
        draft,
        visitedSteps,
        isEditMode
      );
    }
    return map;
  }, [currentStep, draft, visitedSteps, isEditMode]);

  if (articleId && !hydrated) {
    return <LoadingState label="Loading article workspace..." />;
  }

  if (articleId && hydrated && !existingArticle && !savedArticleId) {
    return (
      <div className="mx-auto max-w-lg rounded-[14px] border border-[#D3DFDD] bg-white p-8 text-center">
        <h1 className="text-[18px] font-bold text-[#243332]">
          Article not found
        </h1>
        <p className="mt-1.5 text-[13px] text-[#6C7E7C]">
          This article could not be found in your current editorial session.
        </p>
        <Link
          href="/admin/articles"
          className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#3D5251] px-4 text-[13px] font-semibold text-white hover:bg-[#314342]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Articles
        </Link>
      </div>
    );
  }

  const activeDef = WIZARD_STEPS.find((s) => s.number === currentStep)!;

  function updateDraft(patch: Partial<ArticleDraftState>) {
    setDraft((prev) => ({ ...prev, ...patch }));
    setStepErrors({});
  }

  function goToStep(step: WizardStepNumber) {
    setStepErrors({});
    setVisitedSteps((prev) => {
      const next = new Set(prev);
      next.add(step);
      return next;
    });
    setCurrentStep(step);
    workspaceTopRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }

  function handleContinue() {
    const errors = validateStepBeforeContinue(currentStep, draft);
    if (Object.keys(errors).length > 0) {
      setStepErrors(errors);
      return;
    }
    if (currentStep < 9) {
      goToStep((currentStep + 1) as WizardStepNumber);
    }
  }

  function handlePrevious() {
    if (currentStep > 1) {
      goToStep((currentStep - 1) as WizardStepNumber);
    }
  }

  async function persistArticle(targetStatus: ArticleStatus) {
    const payload = draftToSavePayload(draft, targetStatus);

    if (savedArticleId) {
      const updated = await updateArticle(savedArticleId, payload);
      setDraft((prev) => ({
        ...prev,
        id: savedArticleId,
        status: updated.status,
        slug: updated.slug,
      }));
      return updated;
    }
    const created = await createArticle(payload);
    setSavedArticleId(created.id);
    setDraft((prev) => ({
      ...prev,
      id: created.id,
      status: created.status,
      slug: created.slug,
    }));
    if (typeof window !== "undefined") {
      window.history.replaceState(
        null,
        "",
        `/admin/articles/${created.id}/edit`
      );
    }
    return created;
  }

  async function handleSaveDraft() {
    if (saving) return;
    setSaving(true);
    try {
      const saved = await persistArticle("draft");
      showToast({
        title: "Draft saved",
        description: `'${saved.title}' saved to PostgreSQL.`,
      });
    } catch (error) {
      showToast({
        title: "Could not save draft",
        description: error instanceof Error ? error.message : "Save failed.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  function handleRequestPublish() {
    const issues = validateArticleForPublish(draft);
    if (issues.length > 0) {
      showToast({
        title: "Missing required details",
        description: issues[0].message,
        variant: "error",
      });
      return;
    }
    setPublishConfirmOpen(true);
  }

  async function handleConfirmPublish() {
    if (saving) return;
    setSaving(true);
    try {
      const saved = await persistArticle("published");
      showToast({
        title: "Article published",
        description: `'${saved.title}' is now published in PostgreSQL.`,
      });
    } catch (error) {
      showToast({
        title: "Could not publish article",
        description: error instanceof Error ? error.message : "Publish failed.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSchedulePublish() {
    const issues = validateArticleForPublish(draft);
    if (issues.length > 0) {
      showToast({
        title: "Missing required details",
        description: issues[0].message,
        variant: "error",
      });
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      const saved = await persistArticle("scheduled");
      showToast({
        title: "Publication scheduled",
        description: `Scheduled for ${saved.publishedAt} at ${saved.publishTime} (${saved.timezone}).`,
      });
    } catch (error) {
      showToast({
        title: "Could not schedule article",
        description: error instanceof Error ? error.message : "Schedule failed.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div ref={workspaceTopRef} className="space-y-4">
      {/* Compact Workspace Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#C2D2D0] bg-white px-4 py-3 shadow-[0_4px_16px_-10px_rgba(36,51,50,0.1)]">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/admin/articles"
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[#A9BDBB] bg-[#F5F8F8] px-3 text-[13px] font-semibold text-[#111C1B] hover:border-[#3D5251] hover:bg-[#E4ECEB] shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Articles
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="truncate text-[17px] sm:text-[18px] font-bold text-[#111C1B]">
                {draft.title.trim() ||
                  (isEditMode ? "Edit Article" : "Create New Article")}
              </h1>
              <StatusBadge status={draft.status} />
            </div>
            <p className="text-[12.5px] font-medium text-[#374847] truncate">
              Step {activeDef.code} of 09 · {activeDef.shortTitle} ·{" "}
              <span className="tabular-nums">
                {liveWordStats.wordCount} words ({liveWordStats.readingMinutes} min read)
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSaveDraft}
          className="inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-[#A9BDBB] bg-white px-3.5 text-[13px] font-semibold text-[#111C1B] hover:border-[#3D5251] hover:bg-[#EDF3F2] cursor-pointer shrink-0"
        >
          <Save className="h-3.5 w-3.5 text-[#3D5251]" />
          Save Draft
        </button>
      </div>

      {/* Main 2-Column 9-Step Workspace: Compact LEFT Step Nav + Maximum-Width RIGHT Work Area */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <StepSidebar
          currentStep={currentStep}
          stepStates={stepStates}
          onSelectStep={goToStep}
        />

        <section className="min-w-0 flex-1 rounded-[14px] border border-[#C2D2D0] bg-white shadow-[0_6px_22px_-12px_rgba(36,51,50,0.12)]">
          {/* Step Header */}
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#CBD8D6] px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="shrink-0 whitespace-nowrap rounded-[6px] bg-[#3D5251] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#F4D078] tabular-nums">
                  Step {activeDef.code} / 09
                </span>
                <h2 className="text-[19px] sm:text-[21px] font-bold tracking-tight text-[#111C1B]">
                  {activeDef.title}
                </h2>
              </div>
              <p className="mt-1.5 text-[13.5px] font-medium text-[#374847]">
                {activeDef.description}
              </p>
            </div>
            {(currentStep === 1 || currentStep === 2 || currentStep === 4) && (
              <span className="text-[12.5px] font-semibold text-[#374847] shrink-0">
                <span className="text-[#C81E1E] font-bold">*</span> Required fields
              </span>
            )}
          </header>

          {/* Step Working Area */}
          <div className="p-5 sm:p-6">
            {currentStep === 1 && (
              <Step01SelectCategory
                draft={draft}
                categories={categories}
                authors={authors}
                errors={stepErrors}
                onUpdate={updateDraft}
              />
            )}

            {currentStep === 2 && (
              <Step02Heading
                draft={draft}
                slugManuallyEdited={slugManuallyEdited}
                canonicalManuallyEdited={canonicalManuallyEdited}
                errors={stepErrors}
                onUpdate={updateDraft}
                onSetSlugManuallyEdited={setSlugManuallyEdited}
              />
            )}

            {currentStep === 3 && (
              <Step03Content draft={draft} onUpdate={updateDraft} />
            )}

            {currentStep === 4 && (
              <Step04Images draft={draft} onUpdate={updateDraft} />
            )}

            {currentStep === 5 && (
              <Step05SummaryReferences draft={draft} onUpdate={updateDraft} />
            )}

            {currentStep === 6 && (
              <Step06GoogleSnippet
                draft={draft}
                canonicalManuallyEdited={canonicalManuallyEdited}
                onUpdate={updateDraft}
                onSetSlugManuallyEdited={setSlugManuallyEdited}
                onSetCanonicalManuallyEdited={setCanonicalManuallyEdited}
              />
            )}

            {currentStep === 7 && (
              <Step07TagsInfo draft={draft} onUpdate={updateDraft} />
            )}

            {currentStep === 8 && (
              <Step08TechnicalSeo
                draft={draft}
                onUpdate={updateDraft}
                onJumpStep={goToStep}
              />
            )}

            {currentStep === 9 && (
              <Step09PreviewPublish
                draft={draft}
                category={selectedCategory}
                author={selectedAuthor}
                onUpdate={updateDraft}
                onJumpStep={goToStep}
                onSaveDraft={handleSaveDraft}
                onPublishNow={handleRequestPublish}
                onSchedulePublish={handleSchedulePublish}
              />
            )}
          </div>

          {/* Step Footer Navigation */}
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#CBD8D6] bg-[#F5F8F8] px-5 py-3.5 sm:px-6 rounded-b-[14px]">
            <button
              type="button"
              onClick={handlePrevious}
              disabled={currentStep === 1}
              className={wizardSecondaryButtonClass}
            >
              <ArrowLeft className="h-4 w-4" />
              Previous
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {currentStep < 9 && (
                <>
                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    className={wizardSecondaryButtonClass}
                  >
                    <Save className="h-3.5 w-3.5 text-[#3D5251]" />
                    Save Draft
                  </button>
                  <button
                    type="button"
                    onClick={handleContinue}
                    className={wizardPrimaryButtonClass}
                  >
                    Continue
                    <ArrowRight className="h-4 w-4 text-[#D49E35]" />
                  </button>
                </>
              )}
            </div>
          </footer>
        </section>
      </div>

      {/* Publish Confirmation Dialog */}
      <ConfirmationDialog
        open={publishConfirmOpen}
        onClose={() => setPublishConfirmOpen(false)}
        onConfirm={handleConfirmPublish}
        title={
          draft.status === "published"
            ? "Update published article?"
            : "Publish article now?"
        }
        description="Confirm the article summary below before publishing to Klientyora."
        confirmLabel={
          draft.status === "published" ? "Update Article" : "Publish Now"
        }
        variant="primary"
        details={[
          { label: "Headline", value: draft.title || "Untitled" },
          {
            label: "Category",
            value: selectedCategory?.name ?? (draft.categorySlug || "—"),
          },
          { label: "Topic", value: draft.subtopic || "—" },
          { label: "Author", value: selectedAuthor?.name ?? "—" },
          { label: "URL Slug", value: `/${draft.slug}` },
        ]}
      />
    </div>
  );
}
