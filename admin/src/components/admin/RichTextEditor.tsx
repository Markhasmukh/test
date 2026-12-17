"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowDown,
  ArrowUp,
  Bold,
  BookOpen,
  Code2,
  FileCode2,
  Heading2,
  Heading3,
  HelpCircle,
  ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  MessageSquareQuote,
  Pilcrow,
  Plus,
  Quote,
  Table2,
  Trash2,
} from "lucide-react";
import type { ArticleBlock, ArticleFaq, ArticleSource } from "@/types/admin";
import { ImagePickerModal } from "@/components/admin/ImagePicker";
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  blocks: ArticleBlock[];
  onChangeBlocks: (blocks: ArticleBlock[]) => void;
  keyTakeaways: string[];
  onChangeKeyTakeaways: (items: string[]) => void;
  faqs: ArticleFaq[];
  onChangeFaqs: (faqs: ArticleFaq[]) => void;
  sources: ArticleSource[];
  onChangeSources: (sources: ArticleSource[]) => void;
  articleSlug: string;
}

function makeBlockId(): string {
  return `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

export function RichTextEditor({
  blocks,
  onChangeBlocks,
  keyTakeaways,
  onChangeKeyTakeaways,
  faqs,
  onChangeFaqs,
  sources,
  onChangeSources,
  articleSlug,
}: RichTextEditorProps) {
  const [activeBlockId, setActiveBlockId] = useState<string | null>(
    blocks[0]?.id ?? null
  );
  const [viewMode, setViewMode] = useState<"editor" | "json">("editor");
  const [imagePickerBlockId, setImagePickerBlockId] = useState<string | null>(null);
  const [insertImageModalOpen, setInsertImageModalOpen] = useState(false);

  const takeawaysRef = useRef<HTMLDivElement>(null);
  const faqRef = useRef<HTMLDivElement>(null);
  const sourcesRef = useRef<HTMLDivElement>(null);

  const activeTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  function addBlock(block: ArticleBlock) {
    const idx = blocks.findIndex((b) => b.id === activeBlockId);
    const next = [...blocks];
    if (idx >= 0) {
      next.splice(idx + 1, 0, block);
    } else {
      next.push(block);
    }
    onChangeBlocks(next);
    setActiveBlockId(block.id);
  }

  function updateBlock(id: string, updater: (prev: ArticleBlock) => ArticleBlock) {
    onChangeBlocks(blocks.map((b) => (b.id === id ? updater(b) : b)));
  }

  function moveBlock(id: string, dir: "up" | "down") {
    const idx = blocks.findIndex((b) => b.id === id);
    if (idx === -1) return;
    const nextIdx = dir === "up" ? idx - 1 : idx + 1;
    if (nextIdx < 0 || nextIdx >= blocks.length) return;
    const copy = [...blocks];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    onChangeBlocks(copy);
  }

  function removeBlock(id: string) {
    if (blocks.length <= 1) return;
    onChangeBlocks(blocks.filter((b) => b.id !== id));
  }

  function applyInlineFormat(marker: "**" | "*") {
    const el = activeTextareaRef.current;
    const target = blocks.find((b) => b.id === activeBlockId);
    if (!el || !target) {
      addBlock({
        id: makeBlockId(),
        type: "paragraph",
        text: `${marker}emphasized text${marker}`,
      });
      return;
    }

    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const val = el.value;
    const selected = val.slice(start, end) || "emphasized text";
    const replaced =
      val.slice(0, start) + `${marker}${selected}${marker}` + val.slice(end);

    if (target.type === "paragraph") {
      updateBlock(target.id, () => ({ ...target, text: replaced }));
    } else if (target.type === "callout") {
      updateBlock(target.id, () => ({ ...target, body: replaced }));
    } else if (target.type === "blockquote") {
      updateBlock(target.id, () => ({ ...target, quote: replaced }));
    }
  }

  function scrollToSection(ref: React.RefObject<HTMLDivElement | null>) {
    setViewMode("editor");
    ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const structuredJsonPreview = {
    schemaVersion: 1,
    slug: articleSlug || "untitled-article",
    keyTakeaways: keyTakeaways.filter((k) => k.trim()),
    blocks,
    faqs: faqs
      .filter((f) => f.question.trim() || f.answer.trim())
      .map(({ question, answer }) => ({ question, answer })),
    sources: sources
      .filter((s) => s.title.trim())
      .map(({ title, publisher, url }) => ({ title, publisher, url })),
  };

  return (
    <div className="rounded-2xl border border-border bg-white shadow-[0_1px_2px_rgba(17,24,39,0.03)]">
      {/* Rich Editorial Toolbar */}
      <div className="sticky top-[60px] z-10 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-white/95 px-3.5 py-2.5 backdrop-blur-sm rounded-t-2xl">
        <div className="flex flex-wrap items-center gap-1">
          {/* Block text types */}
          <ToolbarButton
            icon={Pilcrow}
            label="Paragraph"
            onClick={() =>
              addBlock({ id: makeBlockId(), type: "paragraph", text: "" })
            }
          />
          <ToolbarButton
            icon={Heading2}
            label="H2"
            onClick={() =>
              addBlock({ id: makeBlockId(), type: "h2", text: "" })
            }
          />
          <ToolbarButton
            icon={Heading3}
            label="H3"
            onClick={() =>
              addBlock({ id: makeBlockId(), type: "h3", text: "" })
            }
          />

          <ToolbarDivider />

          {/* Inline formatting */}
          <ToolbarButton
            icon={Bold}
            label="Bold"
            onClick={() => applyInlineFormat("**")}
          />
          <ToolbarButton
            icon={Italic}
            label="Italic"
            onClick={() => applyInlineFormat("*")}
          />

          <ToolbarDivider />

          {/* Lists & quotes */}
          <ToolbarButton
            icon={List}
            label="Bullet List"
            onClick={() =>
              addBlock({
                id: makeBlockId(),
                type: "unorderedList",
                items: ["First key point"],
              })
            }
          />
          <ToolbarButton
            icon={ListOrdered}
            label="Numbered List"
            onClick={() =>
              addBlock({
                id: makeBlockId(),
                type: "orderedList",
                items: ["Step one"],
              })
            }
          />
          <ToolbarButton
            icon={Quote}
            label="Quote"
            onClick={() =>
              addBlock({
                id: makeBlockId(),
                type: "blockquote",
                quote: "",
                attribution: "",
              })
            }
          />

          <ToolbarDivider />

          {/* Rich editorial components */}
          <ToolbarButton
            icon={ImageIcon}
            label="Image"
            onClick={() => setInsertImageModalOpen(true)}
          />
          <ToolbarButton
            icon={Code2}
            label="Code"
            onClick={() =>
              addBlock({
                id: makeBlockId(),
                type: "codeBlock",
                language: "typescript",
                filename: "example.ts",
                code: "// Write or paste verified code snippet",
              })
            }
          />
          <ToolbarButton
            icon={Table2}
            label="Table"
            onClick={() =>
              addBlock({
                id: makeBlockId(),
                type: "table",
                headers: ["Metric", "Baseline", "Target"],
                rows: [
                  ["Latency p95", "180 ms", "45 ms"],
                  ["Throughput", "1.2k req/s", "4.8k req/s"],
                ],
              })
            }
          />
          <ToolbarButton
            icon={MessageSquareQuote}
            label="Callout"
            onClick={() =>
              addBlock({
                id: makeBlockId(),
                type: "callout",
                title: "Editorial Note",
                body: "",
              })
            }
          />

          <ToolbarDivider />

          {/* Structured publication sections */}
          <ToolbarButton
            icon={BookOpen}
            label="Takeaways"
            onClick={() => {
              if (keyTakeaways.length === 0) onChangeKeyTakeaways([""]);
              scrollToSection(takeawaysRef);
            }}
          />
          <ToolbarButton
            icon={HelpCircle}
            label="FAQ"
            onClick={() => {
              if (faqs.length === 0) {
                onChangeFaqs([
                  { id: makeBlockId(), question: "", answer: "" },
                ]);
              }
              scrollToSection(faqRef);
            }}
          />
          <ToolbarButton
            icon={Link2}
            label="Sources"
            onClick={() => {
              if (sources.length === 0) {
                onChangeSources([
                  { id: makeBlockId(), title: "", publisher: "", url: "" },
                ]);
              }
              scrollToSection(sourcesRef);
            }}
          />
        </div>

        {/* View mode toggle: Visual Blocks vs Structured JSON */}
        <div className="inline-flex rounded-lg border border-border bg-canvas p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("editor")}
            className={cn(
              "rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer",
              viewMode === "editor"
                ? "bg-white text-ink shadow-xs"
                : "text-muted hover:text-ink"
            )}
          >
            Writing Canvas
          </button>
          <button
            type="button"
            onClick={() => setViewMode("json")}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer",
              viewMode === "json"
                ? "bg-navy text-white shadow-xs"
                : "text-muted hover:text-ink"
            )}
          >
            <FileCode2 className="h-3 w-3" />
            JSON
          </button>
        </div>
      </div>

      {viewMode === "json" ? (
        <div className="p-5">
          <div className="mb-2 flex items-center justify-between text-[12px]">
            <span className="font-semibold text-ink">
              Structured Content Output (JSON Schema v1)
            </span>
            <span className="text-muted">
              Pure JSON data — zero JSX or React components
            </span>
          </div>
          <pre className="max-h-[540px] overflow-auto rounded-xl border border-slate-800 bg-[#0B1120] p-4 font-mono text-[12px] leading-relaxed text-slate-200 admin-scrollbar">
            <code>{JSON.stringify(structuredJsonPreview, null, 2)}</code>
          </pre>
        </div>
      ) : (
        <div className="p-5 sm:p-7 space-y-7">
          {/* Key Takeaways Section */}
          <div
            ref={takeawaysRef}
            className="rounded-xl border border-cobalt/25 bg-cobalt-soft/30 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-cobalt" aria-hidden="true" />
                <h3 className="text-[12.5px] font-bold uppercase tracking-wider text-ink">
                  Key Takeaways
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onChangeKeyTakeaways([...keyTakeaways, ""])}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-border px-2.5 py-1 text-[11.5px] font-semibold text-cobalt hover:bg-cobalt-soft cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                Add Takeaway
              </button>
            </div>
            {keyTakeaways.length === 0 ? (
              <p className="mt-2 text-[12px] text-muted">
                No takeaways added yet. Use &ldquo;Add Takeaway&rdquo; to highlight key reader insights.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {keyTakeaways.map((point, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-cobalt w-4 text-center">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={point}
                      onChange={(e) => {
                        const copy = [...keyTakeaways];
                        copy[idx] = e.target.value;
                        onChangeKeyTakeaways(copy);
                      }}
                      placeholder="Concise, verifiable takeaway bullet..."
                      className="h-8 flex-1 rounded-lg border border-border bg-white px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChangeKeyTakeaways(
                          keyTakeaways.filter((_, i) => i !== idx)
                        )
                      }
                      aria-label="Remove takeaway"
                      className="rounded-lg p-1.5 text-muted hover:bg-rose-50 hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Article Body Blocks */}
          <div className="space-y-3">
            {blocks.map((block, idx) => {
              const isSelected = activeBlockId === block.id;
              return (
                <div
                  key={block.id}
                  onClick={() => setActiveBlockId(block.id)}
                  className={cn(
                    "group relative rounded-xl border p-3.5 transition-all",
                    isSelected
                      ? "border-cobalt/60 bg-white ring-2 ring-cobalt/10"
                      : "border-border/80 bg-canvas/30 hover:border-slate-300 hover:bg-white"
                  )}
                >
                  {/* Block type badge & reorder/delete controls */}
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="rounded bg-canvas px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-muted border border-border">
                      {block.type === "h2"
                        ? "H2 Section"
                        : block.type === "h3"
                          ? "H3 Subsection"
                          : block.type === "orderedList"
                            ? "Ordered List"
                            : block.type === "unorderedList"
                              ? "Unordered List"
                              : block.type === "codeBlock"
                                ? "Code Block"
                                : block.type}
                    </span>
                    <div className="flex items-center gap-1 opacity-75 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => moveBlock(block.id, "up")}
                        disabled={idx === 0}
                        aria-label="Move block up"
                        className="rounded p-1 text-muted hover:bg-slate-100 hover:text-ink disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBlock(block.id, "down")}
                        disabled={idx === blocks.length - 1}
                        aria-label="Move block down"
                        className="rounded p-1 text-muted hover:bg-slate-100 hover:text-ink disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeBlock(block.id)}
                        disabled={blocks.length <= 1}
                        aria-label="Delete block"
                        className="rounded p-1 text-muted hover:bg-rose-50 hover:text-danger disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Block Editors */}
                  {block.type === "h2" && (
                    <input
                      type="text"
                      value={block.text}
                      onChange={(e) =>
                        updateBlock(block.id, () => ({ ...block, text: e.target.value }))
                      }
                      placeholder="Section H2 heading..."
                      className="w-full bg-transparent text-[20px] font-bold tracking-tight text-ink placeholder:text-slate-400 focus:outline-none"
                    />
                  )}

                  {block.type === "h3" && (
                    <input
                      type="text"
                      value={block.text}
                      onChange={(e) =>
                        updateBlock(block.id, () => ({ ...block, text: e.target.value }))
                      }
                      placeholder="Subsection H3 heading..."
                      className="w-full bg-transparent text-[16px] font-bold text-ink placeholder:text-slate-400 focus:outline-none"
                    />
                  )}

                  {block.type === "paragraph" && (
                    <textarea
                      rows={3}
                      value={block.text}
                      onFocus={(e) => {
                        activeTextareaRef.current = e.currentTarget;
                      }}
                      onChange={(e) =>
                        updateBlock(block.id, () => ({ ...block, text: e.target.value }))
                      }
                      placeholder="Write editorial paragraph... (supports **bold**, *italic*, `code`)"
                      className="w-full resize-y bg-transparent text-[14.5px] leading-[1.7] text-ink placeholder:text-slate-400 focus:outline-none"
                    />
                  )}

                  {block.type === "blockquote" && (
                    <div className="space-y-2 border-l-4 border-cobalt pl-3.5">
                      <textarea
                        rows={2}
                        value={block.quote}
                        onFocus={(e) => {
                          activeTextareaRef.current = e.currentTarget;
                        }}
                        onChange={(e) =>
                          updateBlock(block.id, () => ({ ...block, quote: e.target.value }))
                        }
                        placeholder="Quoted statement or insight..."
                        className="w-full resize-y bg-transparent text-[15px] italic text-ink placeholder:text-slate-400 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={block.attribution ?? ""}
                        onChange={(e) =>
                          updateBlock(block.id, () => ({
                            ...block,
                            attribution: e.target.value,
                          }))
                        }
                        placeholder="Attribution (optional, e.g. Elena Vance, Senior Security Editor)"
                        className="w-full bg-transparent text-[12px] font-medium text-muted placeholder:text-slate-400 focus:outline-none"
                      />
                    </div>
                  )}

                  {(block.type === "unorderedList" || block.type === "orderedList") && (
                    <div className="space-y-2">
                      {block.items.map((item, itemIdx) => (
                        <div key={itemIdx} className="flex items-center gap-2">
                          <span className="w-5 text-center text-[12px] font-bold text-muted">
                            {block.type === "orderedList" ? `${itemIdx + 1}.` : "•"}
                          </span>
                          <input
                            type="text"
                            value={item}
                            onChange={(e) => {
                              const nextItems = [...block.items];
                              nextItems[itemIdx] = e.target.value;
                              updateBlock(block.id, () => ({
                                ...block,
                                items: nextItems,
                              }));
                            }}
                            placeholder="List item..."
                            className="h-8 flex-1 rounded-lg border border-border bg-white px-2.5 text-[13.5px] text-ink focus:border-cobalt focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateBlock(block.id, () => ({
                                ...block,
                                items: block.items.filter((_, i) => i !== itemIdx),
                              }))
                            }
                            aria-label="Remove list item"
                            className="rounded p-1 text-muted hover:text-danger cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(block.id, () => ({
                            ...block,
                            items: [...block.items, ""],
                          }))
                        }
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-cobalt hover:underline cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add list item
                      </button>
                    </div>
                  )}

                  {block.type === "image" && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[200px_1fr]">
                      <div className="relative aspect-[16/10] overflow-hidden rounded-lg border border-border bg-slate-100">
                        {block.src ? (
                          <Image
                            src={block.src}
                            alt={block.alt || "Inline image"}
                            fill
                            sizes="220px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-xs text-muted">
                            No image selected
                          </div>
                        )}
                      </div>
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={block.src}
                            onChange={(e) =>
                              updateBlock(block.id, () => ({ ...block, src: e.target.value }))
                            }
                            placeholder="/images/articles/..."
                            className="h-8 flex-1 rounded-lg border border-border bg-white px-2.5 font-mono text-[12px] text-ink focus:border-cobalt focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setImagePickerBlockId(block.id)}
                            className="h-8 rounded-lg border border-border bg-canvas px-2.5 text-[11.5px] font-semibold text-ink hover:bg-slate-100 cursor-pointer"
                          >
                            Browse
                          </button>
                        </div>
                        <input
                          type="text"
                          value={block.alt}
                          onChange={(e) =>
                            updateBlock(block.id, () => ({ ...block, alt: e.target.value }))
                          }
                          placeholder="Image alt text (for accessibility & SEO)"
                          className="h-8 w-full rounded-lg border border-border bg-white px-2.5 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                        />
                        <input
                          type="text"
                          value={block.caption ?? ""}
                          onChange={(e) =>
                            updateBlock(block.id, () => ({
                              ...block,
                              caption: e.target.value,
                            }))
                          }
                          placeholder="Image caption displayed under photo..."
                          className="h-8 w-full rounded-lg border border-border bg-white px-2.5 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {block.type === "codeBlock" && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <select
                          value={block.language}
                          onChange={(e) =>
                            updateBlock(block.id, () => ({
                              ...block,
                              language: e.target.value,
                            }))
                          }
                          className="h-8 rounded-lg border border-border bg-white px-2.5 font-mono text-[12px] text-ink focus:border-cobalt focus:outline-none"
                        >
                          {["typescript", "go", "rust", "python", "sql", "bash", "json"].map(
                            (lang) => (
                              <option key={lang} value={lang}>
                                {lang}
                              </option>
                            )
                          )}
                        </select>
                        <input
                          type="text"
                          value={block.filename ?? ""}
                          onChange={(e) =>
                            updateBlock(block.id, () => ({
                              ...block,
                              filename: e.target.value,
                            }))
                          }
                          placeholder="Optional filename (e.g. policy.ts)"
                          className="h-8 rounded-lg border border-border bg-white px-2.5 font-mono text-[12px] text-ink focus:border-cobalt focus:outline-none"
                        />
                      </div>
                      <textarea
                        rows={5}
                        value={block.code}
                        onChange={(e) =>
                          updateBlock(block.id, () => ({ ...block, code: e.target.value }))
                        }
                        className="w-full rounded-xl border border-slate-800 bg-[#0B1120] p-3 font-mono text-[12.5px] leading-relaxed text-slate-100 focus:outline-none"
                      />
                    </div>
                  )}

                  {block.type === "table" && (
                    <div className="space-y-2.5">
                      <div className="overflow-x-auto rounded-lg border border-border">
                        <table className="w-full border-collapse text-left text-[12.5px]">
                          <thead>
                            <tr className="bg-canvas">
                              {block.headers.map((h, cIdx) => (
                                <th key={cIdx} className="border-b border-r border-border p-1.5 last:border-r-0">
                                  <input
                                    type="text"
                                    value={h}
                                    onChange={(e) => {
                                      const nextHeaders = [...block.headers];
                                      nextHeaders[cIdx] = e.target.value;
                                      updateBlock(block.id, () => ({
                                        ...block,
                                        headers: nextHeaders,
                                      }));
                                    }}
                                    className="w-full bg-transparent px-1.5 py-1 font-bold text-ink focus:outline-none"
                                  />
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {block.rows.map((row, rIdx) => (
                              <tr key={rIdx} className="border-b border-border last:border-b-0">
                                {row.map((cell, cIdx) => (
                                  <td key={cIdx} className="border-r border-border p-1.5 last:border-r-0">
                                    <input
                                      type="text"
                                      value={cell}
                                      onChange={(e) => {
                                        const nextRows = block.rows.map((r, ri) =>
                                          ri === rIdx
                                            ? r.map((c, ci) =>
                                                ci === cIdx ? e.target.value : c
                                              )
                                            : r
                                        );
                                        updateBlock(block.id, () => ({
                                          ...block,
                                          rows: nextRows,
                                        }));
                                      }}
                                      className="w-full bg-transparent px-1.5 py-1 text-ink focus:outline-none"
                                    />
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="flex flex-wrap gap-3 text-[11.5px] font-semibold">
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, () => ({
                              ...block,
                              rows: [
                                ...block.rows,
                                new Array(block.headers.length).fill(""),
                              ],
                            }))
                          }
                          className="text-cobalt hover:underline cursor-pointer"
                        >
                          + Add Row
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, () => ({
                              ...block,
                              headers: [...block.headers, `Column ${block.headers.length + 1}`],
                              rows: block.rows.map((r) => [...r, ""]),
                            }))
                          }
                          className="text-cobalt hover:underline cursor-pointer"
                        >
                          + Add Column
                        </button>
                        {block.rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateBlock(block.id, () => ({
                                ...block,
                                rows: block.rows.slice(0, -1),
                              }))
                            }
                            className="text-muted hover:text-danger cursor-pointer"
                          >
                            Remove Last Row
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {block.type === "callout" && (
                    <div className="space-y-2 rounded-lg border-l-4 border-violet bg-violet-50/40 p-3">
                      <input
                        type="text"
                        value={block.title}
                        onChange={(e) =>
                          updateBlock(block.id, () => ({ ...block, title: e.target.value }))
                        }
                        placeholder="Callout title..."
                        className="w-full bg-transparent text-[13.5px] font-bold text-ink focus:outline-none"
                      />
                      <textarea
                        rows={2}
                        value={block.body}
                        onFocus={(e) => {
                          activeTextareaRef.current = e.currentTarget;
                        }}
                        onChange={(e) =>
                          updateBlock(block.id, () => ({ ...block, body: e.target.value }))
                        }
                        placeholder="Callout body explanation..."
                        className="w-full resize-y bg-transparent text-[13px] text-slate-700 focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* FAQ Editor */}
          <div
            ref={faqRef}
            className="rounded-xl border border-border bg-canvas/50 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-violet" aria-hidden="true" />
                <h3 className="text-[12.5px] font-bold uppercase tracking-wider text-ink">
                  Frequently Asked Questions (AEO Schema)
                </h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  onChangeFaqs([
                    ...faqs,
                    { id: makeBlockId(), question: "", answer: "" },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-border px-2.5 py-1 text-[11.5px] font-semibold text-ink hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                Add FAQ
              </button>
            </div>
            {faqs.length === 0 ? (
              <p className="mt-2 text-[12px] text-muted">
                No FAQs configured. Add structured Q&amp;A pairs to render FAQ JSON-LD on Klientyora.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {faqs.map((faq, idx) => (
                  <div
                    key={faq.id}
                    className="rounded-xl border border-border bg-white p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={faq.question}
                        onChange={(e) => {
                          const next = [...faqs];
                          next[idx] = { ...faq, question: e.target.value };
                          onChangeFaqs(next);
                        }}
                        placeholder="Question..."
                        className="h-8 flex-1 rounded-lg border border-border px-2.5 text-[13px] font-semibold text-ink focus:border-cobalt focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onChangeFaqs(faqs.filter((f) => f.id !== faq.id))
                        }
                        aria-label="Remove FAQ"
                        className="rounded p-1 text-muted hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={faq.answer}
                      onChange={(e) => {
                        const next = [...faqs];
                        next[idx] = { ...faq, answer: e.target.value };
                        onChangeFaqs(next);
                      }}
                      placeholder="Concise, authoritative answer..."
                      className="w-full rounded-lg border border-border px-2.5 py-2 text-[12.5px] text-slate-700 focus:border-cobalt focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sources & References Editor */}
          <div
            ref={sourcesRef}
            className="rounded-xl border border-border bg-canvas/50 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-teal" aria-hidden="true" />
                <h3 className="text-[12.5px] font-bold uppercase tracking-wider text-ink">
                  Sources &amp; References
                </h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  onChangeSources([
                    ...sources,
                    { id: makeBlockId(), title: "", publisher: "", url: "" },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-border px-2.5 py-1 text-[11.5px] font-semibold text-ink hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                Add Source
              </button>
            </div>
            {sources.length === 0 ? (
              <p className="mt-2 text-[12px] text-muted">
                No citations added yet. Add primary documentation, benchmarks, or research links.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {sources.map((src, idx) => (
                  <div
                    key={src.id}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-white p-3 sm:grid-cols-[1fr_170px_1fr_auto]"
                  >
                    <input
                      type="text"
                      value={src.title}
                      onChange={(e) => {
                        const next = [...sources];
                        next[idx] = { ...src, title: e.target.value };
                        onChangeSources(next);
                      }}
                      placeholder="Document or paper title"
                      className="h-8 rounded-lg border border-border px-2.5 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                    />
                    <input
                      type="text"
                      value={src.publisher}
                      onChange={(e) => {
                        const next = [...sources];
                        next[idx] = { ...src, publisher: e.target.value };
                        onChangeSources(next);
                      }}
                      placeholder="Publisher"
                      className="h-8 rounded-lg border border-border px-2.5 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                    />
                    <input
                      type="url"
                      value={src.url}
                      onChange={(e) => {
                        const next = [...sources];
                        next[idx] = { ...src, url: e.target.value };
                        onChangeSources(next);
                      }}
                      placeholder="https://..."
                      className="h-8 rounded-lg border border-border px-2.5 font-mono text-[12px] text-ink focus:border-cobalt focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChangeSources(sources.filter((s) => s.id !== src.id))
                      }
                      aria-label="Remove source"
                      className="h-8 rounded-lg px-2 text-muted hover:bg-rose-50 hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Insert new image block via Media Library */}
      <ImagePickerModal
        open={insertImageModalOpen}
        onClose={() => setInsertImageModalOpen(false)}
        onSelect={(media) =>
          addBlock({
            id: makeBlockId(),
            type: "image",
            src: media.url,
            alt: media.alt,
            caption: media.caption,
          })
        }
        title="Insert Editorial Image Block"
      />

      {/* Replace existing image block src */}
      <ImagePickerModal
        open={imagePickerBlockId !== null}
        onClose={() => setImagePickerBlockId(null)}
        onSelect={(media) => {
          if (!imagePickerBlockId) return;
          const target = blocks.find((b) => b.id === imagePickerBlockId);
          if (target && target.type === "image") {
            updateBlock(target.id, () => ({
              ...target,
              src: media.url,
              alt: target.alt || media.alt,
              caption: target.caption || media.caption,
            }));
          }
        }}
        title="Select Image from Media Library"
      />
    </div>
  );
}

function ToolbarButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11.5px] font-medium text-slate-700 hover:bg-cobalt-soft hover:text-cobalt transition-colors cursor-pointer"
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="hidden xl:inline">{label}</span>
    </button>
  );
}

function ToolbarDivider() {
  return <span className="mx-0.5 h-4 w-px bg-border" aria-hidden="true" />;
}
