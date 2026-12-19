"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import {
  CheckCircle2,
  ImagePlus,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { ImagePickerModal } from "@/components/admin/ImagePicker";
import { useToast } from "@/components/admin/Toast";
import { useAdminStore } from "@/context/AdminStoreContext";
import { uploadMediaFile } from "@/lib/media-client";
import { cn } from "@/lib/utils";
import type { AdminMediaItem, ArticleBlock } from "@/types/admin";
import {
  extractFilenameFromPath,
  type ArticleDraftState,
} from "./wizardTypes";
import { WizardField } from "./WizardField";
import {
  wizardInputClass,
  wizardSecondaryButtonClass,
  wizardTextareaClass,
} from "./sharedStyles";

interface Step04Props {
  draft: ArticleDraftState;
  onUpdate: (patch: Partial<ArticleDraftState>) => void;
}

type InlineImageBlock = Extract<ArticleBlock, { type: "image" }>;

export function Step04Images({ draft, onUpdate }: Step04Props) {
  const { registerUploadedMedia } = useAdminStore();
  const { showToast } = useToast();
  const [uploadingTarget, setUploadingTarget] = useState<"featured" | "inline" | null>(null);

  const [pickerTarget, setPickerTarget] = useState<
    | { mode: "featured" }
    | { mode: "new-inline" }
    | { mode: "replace-inline"; blockId: string }
    | null
  >(null);

  const featuredUploadRef = useRef<HTMLInputElement | null>(null);
  const inlineUploadRef = useRef<HTMLInputElement | null>(null);

  const inlineImages: Array<{ block: InlineImageBlock; position: number }> = [];
  draft.blocks.forEach((blk, idx) => {
    if (blk.type === "image") {
      inlineImages.push({ block: blk, position: idx + 1 });
    }
  });

  const syncFeaturedToOg =
    Boolean(draft.featuredImage) && draft.seo.ogImage === draft.featuredImage;

  function applyMediaToFeatured(media: AdminMediaItem) {
    const syncOg = !draft.seo.ogImage || draft.seo.ogImage === draft.featuredImage;
    onUpdate({
      featuredImage: media.url,
      featuredImageFilename: media.filename,
      featuredImageTitle:
        draft.featuredImageTitle || media.filename.replace(/\.[^.]+$/, ""),
      featuredImageAlt: draft.featuredImageAlt || media.alt,
      featuredImageCaption: draft.featuredImageCaption || media.caption,
      seo: syncOg ? { ...draft.seo, ogImage: media.url } : draft.seo,
    });
  }

  function updateInlineBlock(
    blockId: string,
    patch: Partial<InlineImageBlock>
  ) {
    onUpdate({
      blocks: draft.blocks.map((b) =>
        b.id === blockId && b.type === "image" ? { ...b, ...patch } : b
      ),
    });
  }

  function addInlineImageBlock(media: AdminMediaItem) {
    const nextBlock: InlineImageBlock = {
      id: `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      type: "image",
      src: media.url,
      alt: media.alt,
      caption: media.caption,
      filename: media.filename,
      title: media.filename.replace(/\.[^.]+$/, ""),
      description: "",
    };
    onUpdate({
      blocks: [...draft.blocks, nextBlock],
    });
  }

  function removeInlineImageBlock(blockId: string) {
    onUpdate({
      blocks: draft.blocks.filter((b) => b.id !== blockId),
    });
  }

  async function handleFileUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    target: "featured" | "inline"
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingTarget(target);
    try {
      const created = await uploadMediaFile(file, {
        folder: "articles",
        uploadedBy: "Editorial Studio",
      });
      registerUploadedMedia(created);
      if (target === "featured") {
        applyMediaToFeatured(created);
      } else {
        addInlineImageBlock(created);
      }
      showToast({
        title: "Image optimized & uploaded",
        description: `${created.filename} → AVIF (${created.sizeLabel}, ${created.width}×${created.height})`,
      });
    } catch (error) {
      showToast({
        title: "Image upload failed",
        description: error instanceof Error ? error.message : "Could not upload image.",
        variant: "error",
      });
    } finally {
      setUploadingTarget(null);
    }
  }

  const featuredFilename =
    draft.featuredImageFilename || extractFilenameFromPath(draft.featuredImage);

  return (
    <div className="space-y-8">
      {/* SECTION 1: FEATURED IMAGE */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[15.5px] font-bold text-[#111C1B]">
              Featured Image
              <span className="ml-1 font-bold text-[#C81E1E]" aria-hidden="true">
                *
              </span>
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={featuredUploadRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.avif,.gif,image/jpeg,image/png,image/webp,image/avif,image/gif"
              onChange={(e) => void handleFileUpload(e, "featured")}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingTarget === "featured"}
              onClick={() => featuredUploadRef.current?.click()}
              className={wizardSecondaryButtonClass}
            >
              <Upload className="h-4 w-4 text-[#3D5251]" />
              {uploadingTarget === "featured" ? "Optimizing..." : "Upload Image"}
            </button>
            <button
              type="button"
              onClick={() => setPickerTarget({ mode: "featured" })}
              className={wizardSecondaryButtonClass}
            >
              <ImagePlus className="h-4 w-4 text-[#B7821B]" />
              Media Library
            </button>
            {draft.featuredImage && (
              <button
                type="button"
                onClick={() =>
                  onUpdate({
                    featuredImage: "",
                    featuredImageFilename: "",
                    featuredImageTitle: "",
                    featuredImageAlt: "",
                    featuredImageCaption: "",
                    featuredImageDescription: "",
                    featuredImageCredit: "",
                  })
                }
                className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[#E5B8B3] bg-[#FDECEC] px-3.5 text-[13px] font-semibold text-[#991B1B] hover:bg-[#FADADA] cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Remove
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr]">
          {/* Preview + SEO Health */}
          <div className="space-y-3">
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[12px] border border-[#A9BDBB] bg-[#F1F5F5]">
              {draft.featuredImage ? (
                <Image
                  src={draft.featuredImage}
                  alt={draft.featuredImageAlt || "Featured image preview"}
                  fill
                  sizes="320px"
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center p-4 text-center text-[13px] font-medium text-[#374847]">
                  <ImagePlus className="mb-1.5 h-6 w-6 text-[#455655]" />
                  <span>No featured image selected</span>
                  <span className="mt-0.5 text-[12px] text-[#455655]">
                    Recommended 1280×720 (16:9)
                  </span>
                </div>
              )}
            </div>

            {/* Image SEO Checklist */}
            <div className="rounded-[10px] border border-[#C2D2D0] bg-[#F8FAFA] p-3.5 space-y-2 text-[12.5px]">
              <p className="font-bold uppercase tracking-wider text-[11px] text-[#111C1B]">
                Image SEO Check
              </p>
              <SeoCheckRow
                ok={Boolean(featuredFilename && !featuredFilename.startsWith("img"))}
                label={
                  featuredFilename
                    ? `Filename: ${featuredFilename}`
                    : "Descriptive filename missing"
                }
              />
              <SeoCheckRow
                ok={draft.featuredImageAlt.trim().length >= 10}
                label={
                  draft.featuredImageAlt.trim().length >= 10
                    ? "Descriptive alt text configured"
                    : "Alt text needed (10+ chars)"
                }
              />
              <SeoCheckRow
                ok={Boolean(draft.featuredImageTitle.trim())}
                label={
                  draft.featuredImageTitle.trim()
                    ? "Image title attribute set"
                    : "Add image title for media SEO"
                }
              />
            </div>
          </div>

          {/* Featured Image Metadata Form */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <WizardField label="Image Filename" htmlFor="img-feat-filename">
                <input
                  id="img-feat-filename"
                  type="text"
                  value={featuredFilename}
                  onChange={(e) =>
                    onUpdate({ featuredImageFilename: e.target.value })
                  }
                  placeholder="e.g. hero-ai-agents.jpg"
                  className={cn(wizardInputClass, "font-mono text-[13px]")}
                />
              </WizardField>

              <WizardField label="Image Title" htmlFor="img-feat-title">
                <input
                  id="img-feat-title"
                  type="text"
                  value={draft.featuredImageTitle}
                  onChange={(e) =>
                    onUpdate({ featuredImageTitle: e.target.value })
                  }
                  placeholder="e.g. Autonomous AI Agent Workflow Illustration"
                  className={wizardInputClass}
                />
              </WizardField>
            </div>

            <WizardField
              label="Image Alt Text"
              htmlFor="img-feat-alt"
              required
            >
              <input
                id="img-feat-alt"
                type="text"
                value={draft.featuredImageAlt}
                onChange={(e) => onUpdate({ featuredImageAlt: e.target.value })}
                placeholder="Describe what appears in the featured image..."
                className={wizardInputClass}
              />
            </WizardField>

            <WizardField
              label="Image Caption"
              htmlFor="img-feat-caption"
            >
              <input
                id="img-feat-caption"
                type="text"
                value={draft.featuredImageCaption}
                onChange={(e) =>
                  onUpdate({ featuredImageCaption: e.target.value })
                }
                placeholder="Optional editorial caption under the photo..."
                className={wizardInputClass}
              />
            </WizardField>

            <WizardField
              label="Image Description"
              htmlFor="img-feat-desc"
            >
              <textarea
                id="img-feat-desc"
                rows={2}
                value={draft.featuredImageDescription}
                onChange={(e) =>
                  onUpdate({ featuredImageDescription: e.target.value })
                }
                placeholder="Detailed description of diagram, benchmark chart, or photograph..."
                className={wizardTextareaClass}
              />
            </WizardField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-1">
              <WizardField label="Image Source Path / URL" htmlFor="img-feat-url">
                <input
                  id="img-feat-url"
                  type="text"
                  value={draft.featuredImage}
                  onChange={(e) => {
                    const url = e.target.value;
                    onUpdate({
                      featuredImage: url,
                      featuredImageFilename:
                        draft.featuredImageFilename || extractFilenameFromPath(url),
                    });
                  }}
                  placeholder="/images/articles/..."
                  className={cn(wizardInputClass, "font-mono text-[13px]")}
                />
              </WizardField>

              <WizardField
                label="Image Credit / Attribution"
                htmlFor="img-feat-credit"
              >
                <input
                  id="img-feat-credit"
                  type="text"
                  value={draft.featuredImageCredit}
                  onChange={(e) =>
                    onUpdate({ featuredImageCredit: e.target.value })
                  }
                  placeholder="e.g. Klientyora Editorial Illustration"
                  className={wizardInputClass}
                />
              </WizardField>
            </div>

            {draft.featuredImage && (
              <label className="flex items-center gap-2.5 text-[13.5px] font-semibold text-[#111C1B] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={syncFeaturedToOg}
                  onChange={(e) => {
                    if (e.target.checked) {
                      onUpdate({
                        seo: { ...draft.seo, ogImage: draft.featuredImage },
                      });
                    } else {
                      onUpdate({
                        seo: { ...draft.seo, ogImage: "" },
                      });
                    }
                  }}
                  className="h-4 w-4 rounded accent-[#3D5251]"
                />
                <span>Use this featured image as default Open Graph social image</span>
              </label>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 2: ARTICLE INLINE IMAGES */}
      <section className="border-t border-[#CBD8D6] pt-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[15.5px] font-bold text-[#111C1B]">
              Article Inline Images ({inlineImages.length})
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inlineUploadRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.avif,.gif,image/jpeg,image/png,image/webp,image/avif,image/gif"
              onChange={(e) => void handleFileUpload(e, "inline")}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingTarget === "inline"}
              onClick={() => inlineUploadRef.current?.click()}
              className={wizardSecondaryButtonClass}
            >
              <Upload className="h-4 w-4 text-[#3D5251]" />
              {uploadingTarget === "inline" ? "Optimizing..." : "Upload Inline Image"}
            </button>
            <button
              type="button"
              onClick={() => setPickerTarget({ mode: "new-inline" })}
              className={wizardSecondaryButtonClass}
            >
              <Plus className="h-4 w-4 text-[#B7821B]" />
              Add from Media Library
            </button>
          </div>
        </div>

        {inlineImages.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-[#A9BDBB] bg-[#F8FAFA] px-5 py-6 text-center">
            <p className="text-[14px] font-semibold text-[#111C1B]">
              No inline images in the article body yet
            </p>
            <p className="mt-1 text-[13px] text-[#374847]">
              Upload an image or select one from the Media Library to embed it into the article.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {inlineImages.map(({ block, position }, idx) => {
              const filename =
                block.filename ?? extractFilenameFromPath(block.src);
              return (
                <div
                  key={block.id}
                  className="rounded-[12px] border border-[#C2D2D0] bg-[#F8FAFA] p-4 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CBD8D6] pb-2.5">
                    <span className="text-[13.5px] font-bold text-[#111C1B]">
                      Inline Image #{idx + 1}{" "}
                      <span className="font-medium text-[#374847]">
                        · Content Block {position}
                      </span>
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setPickerTarget({
                            mode: "replace-inline",
                            blockId: block.id,
                          })
                        }
                        className="text-[13px] font-semibold text-[#111C1B] hover:text-[#3D5251] hover:underline cursor-pointer"
                      >
                        Change Image
                      </button>
                      <span className="text-[#A9BDBB]">|</span>
                      <button
                        type="button"
                        onClick={() => removeInlineImageBlock(block.id)}
                        className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-[220px_1fr]">
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[8px] border border-[#A9BDBB] bg-white">
                      {block.src ? (
                        <Image
                          src={block.src}
                          alt={block.alt || `Inline image ${idx + 1}`}
                          fill
                          sizes="240px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[13px] font-medium text-[#374847]">
                          No image path
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <WizardField
                        label="Image Filename"
                        htmlFor={`inline-fn-${block.id}`}
                      >
                        <input
                          id={`inline-fn-${block.id}`}
                          type="text"
                          value={filename}
                          onChange={(e) =>
                            updateInlineBlock(block.id, {
                              filename: e.target.value,
                            })
                          }
                          placeholder="diagram.png"
                          className={cn(
                            wizardInputClass,
                            "h-10 font-mono text-[13px]"
                          )}
                        />
                      </WizardField>

                      <WizardField
                        label="Image Title"
                        htmlFor={`inline-title-${block.id}`}
                      >
                        <input
                          id={`inline-title-${block.id}`}
                          type="text"
                          value={block.title ?? ""}
                          onChange={(e) =>
                            updateInlineBlock(block.id, {
                              title: e.target.value,
                            })
                          }
                          placeholder="Image title attribute..."
                          className={cn(wizardInputClass, "h-10")}
                        />
                      </WizardField>

                      <WizardField
                        label="Image Alt Text"
                        htmlFor={`inline-alt-${block.id}`}
                        required
                      >
                        <input
                          id={`inline-alt-${block.id}`}
                          type="text"
                          value={block.alt}
                          onChange={(e) =>
                            updateInlineBlock(block.id, { alt: e.target.value })
                          }
                          placeholder="Accessibility & image SEO alt text..."
                          className={cn(wizardInputClass, "h-10")}
                        />
                      </WizardField>

                      <WizardField
                        label="Image Caption"
                        htmlFor={`inline-cap-${block.id}`}
                      >
                        <input
                          id={`inline-cap-${block.id}`}
                          type="text"
                          value={block.caption ?? ""}
                          onChange={(e) =>
                            updateInlineBlock(block.id, {
                              caption: e.target.value,
                            })
                          }
                          placeholder="Visible figure caption..."
                          className={cn(wizardInputClass, "h-10")}
                        />
                      </WizardField>

                      <div className="sm:col-span-2 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        <WizardField
                          label="Image Description"
                          htmlFor={`inline-desc-${block.id}`}
                        >
                          <input
                            id={`inline-desc-${block.id}`}
                            type="text"
                            value={block.description ?? ""}
                            onChange={(e) =>
                              updateInlineBlock(block.id, {
                                description: e.target.value,
                              })
                            }
                            placeholder="Extended image SEO description..."
                            className={cn(wizardInputClass, "h-10")}
                          />
                        </WizardField>

                        <WizardField
                          label="Image Source Path / URL"
                          htmlFor={`inline-src-${block.id}`}
                        >
                          <input
                            id={`inline-src-${block.id}`}
                            type="text"
                            value={block.src}
                            onChange={(e) =>
                              updateInlineBlock(block.id, {
                                src: e.target.value,
                              })
                            }
                            placeholder="/images/articles/..."
                            className={cn(
                              wizardInputClass,
                              "h-10 font-mono text-[13px]"
                            )}
                          />
                        </WizardField>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ImagePickerModal
        open={pickerTarget !== null}
        onClose={() => setPickerTarget(null)}
        selectedUrl={
          pickerTarget?.mode === "featured"
            ? draft.featuredImage
            : pickerTarget?.mode === "replace-inline"
              ? inlineImages.find((i) => i.block.id === pickerTarget.blockId)
                  ?.block.src
              : undefined
        }
        onSelect={(media) => {
          if (!pickerTarget) return;
          if (pickerTarget.mode === "featured") {
            applyMediaToFeatured(media);
          } else if (pickerTarget.mode === "new-inline") {
            addInlineImageBlock(media);
          } else if (pickerTarget.mode === "replace-inline") {
            updateInlineBlock(pickerTarget.blockId, {
              src: media.url,
              filename: media.filename,
              alt: media.alt,
              caption: media.caption,
              title: media.filename.replace(/\.[^.]+$/, ""),
            });
          }
        }}
        title={
          pickerTarget?.mode === "featured"
            ? "Select Featured Image"
            : "Select Article Inline Image"
        }
      />
    </div>
  );
}

function SeoCheckRow({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <CheckCircle2
        className={cn(
          "h-4 w-4 shrink-0",
          ok ? "text-[#1E7A50]" : "text-[#7D918F]"
        )}
      />
      <span
        className={cn(
          "truncate",
          ok ? "font-semibold text-[#111C1B]" : "font-medium text-[#374847]"
        )}
      >
        {label}
      </span>
    </div>
  );
}
