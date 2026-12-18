"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowDown,
  ArrowUp,
  Bold,
  Code,
  Code2,
  Heading2,
  Heading3,
  ImageIcon,
  Italic,
  List,
  ListOrdered,
  MessageSquareQuote,
  Newspaper,
  Pilcrow,
  Plus,
  Quote,
  Table2,
  Trash2,
} from "lucide-react";
import type { ArticleBlock } from "@/types/admin";
import { ImagePickerModal } from "@/components/admin/ImagePicker";
import { AlsoReadModal } from "@/components/admin/article-wizard/AlsoReadModal";
import { cn, estimateReadingMinutes } from "@/lib/utils";

interface RichTextEditorProps {
  blocks: ArticleBlock[];
  onChangeBlocks: (blocks: ArticleBlock[]) => void;
}

const BLOCK_LABELS: Record<ArticleBlock["type"], string> = {
  h2: "H2 Heading",
  h3: "H3 Subheading",
  paragraph: "Paragraph",
  blockquote: "Quote",
  unorderedList: "Bullet List",
  orderedList: "Numbered List",
  image: "Inline Image",
  codeBlock: "Code Block",
  table: "Table",
  callout: "Callout",
  expertCommentary: "Expert Commentary",
  caseStudy: "Case Study",
  alsoRead: "Also Read · Section Break",
};

function makeBlockId(): string {
  return `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

function countBlockWords(blocks: ArticleBlock[]): number {
  let words = 0;
  for (const b of blocks) {
    let chunk = "";
    switch (b.type) {
      case "h2":
      case "h3":
      case "paragraph":
        chunk = b.text;
        break;
      case "blockquote":
        chunk = `${b.quote} ${b.attribution ?? ""}`;
        break;
      case "unorderedList":
      case "orderedList":
        chunk = b.items.join(" ");
        break;
      case "callout":
        chunk = `${b.title} ${b.body}`;
        break;
      case "table":
        chunk = `${b.headers.join(" ")} ${b.rows.flat().join(" ")}`;
        break;
      case "codeBlock":
        chunk = b.code;
        break;
      case "image":
        chunk = b.caption ?? "";
        break;
      case "expertCommentary":
        chunk = `${b.quote} ${b.expertName}`;
        break;
      case "caseStudy":
        chunk = `${b.title} ${b.context} ${b.outcome}`;
        break;
      case "alsoRead":
        break;
    }
    const tokens = chunk.trim().split(/\s+/).filter(Boolean);
    words += tokens.length;
  }
  return words;
}

export function RichTextEditor({
  blocks,
  onChangeBlocks,
}: RichTextEditorProps) {
  const [activeBlockId, setActiveBlockId] = useState<string | null>(
    blocks[0]?.id ?? null
  );
  const [imagePickerBlockId, setImagePickerBlockId] = useState<string | null>(null);
  const [insertImageModalOpen, setInsertImageModalOpen] = useState(false);
  const [alsoReadModalTarget, setAlsoReadModalTarget] = useState<
    string | null | "insert"
  >(null);

  const activeTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const stats = useMemo(() => {
    const wordCount = countBlockWords(blocks);
    return {
      wordCount,
      readingMinutes: estimateReadingMinutes(wordCount),
    };
  }, [blocks]);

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

  function applyInlineFormat(marker: "**" | "*" | "`") {
    const el = activeTextareaRef.current;
    const target = blocks.find((b) => b.id === activeBlockId);
    if (!el || !target) {
      addBlock({
        id: makeBlockId(),
        type: "paragraph",
        text: `${marker}text${marker}`,
      });
      return;
    }

    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const val = el.value;
    const selected = val.slice(start, end) || "text";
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

  return (
    <div className="space-y-4">
      {/* Sticky Formatting Toolbar + Live Writing Stats */}
      <div className="sticky top-[62px] z-10 rounded-[12px] border border-[#243332] bg-[#314342] px-3 py-2 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-0.5">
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
              accent="#F4D078"
              onClick={() =>
                addBlock({ id: makeBlockId(), type: "h2", text: "" })
              }
            />
            <ToolbarButton
              icon={Heading3}
              label="H3"
              accent="#F4D078"
              onClick={() =>
                addBlock({ id: makeBlockId(), type: "h3", text: "" })
              }
            />

            <ToolbarDivider />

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
            <ToolbarButton
              icon={Code}
              label="Inline Code"
              onClick={() => applyInlineFormat("`")}
            />

            <ToolbarDivider />

            <ToolbarButton
              icon={List}
              label="Bullets"
              onClick={() =>
                addBlock({
                  id: makeBlockId(),
                  type: "unorderedList",
                  items: [""],
                })
              }
            />
            <ToolbarButton
              icon={ListOrdered}
              label="Numbered"
              onClick={() =>
                addBlock({
                  id: makeBlockId(),
                  type: "orderedList",
                  items: [""],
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

            <ToolbarButton
              icon={ImageIcon}
              label="Image"
              onClick={() => setInsertImageModalOpen(true)}
            />
            <ToolbarButton
              icon={Code2}
              label="Code Block"
              onClick={() =>
                addBlock({
                  id: makeBlockId(),
                  type: "codeBlock",
                  language: "typescript",
                  filename: "",
                  code: "",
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
                  headers: ["Column 1", "Column 2", "Column 3"],
                  rows: [
                    ["", "", ""],
                    ["", "", ""],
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
                  title: "Key Note",
                  body: "",
                })
              }
            />
            <ToolbarButton
              icon={Newspaper}
              label="Also Read"
              onClick={() => setAlsoReadModalTarget("insert")}
            />
          </div>

          <div className="flex items-center gap-2 text-[12px] font-semibold text-white tabular-nums">
            <span>{stats.wordCount} words</span>
            <span className="text-white/40">·</span>
            <span>{stats.readingMinutes} min read</span>
            <span className="text-white/40">·</span>
            <span>{blocks.length} blocks</span>
          </div>
        </div>
      </div>

      {/* Comfortable Long-Form Writing Canvas */}
      <div className="w-full space-y-3.5">
        {blocks.map((block, idx) => {
          const isSelected = activeBlockId === block.id;
          return (
            <div
              key={block.id}
              onClick={() => setActiveBlockId(block.id)}
              className={cn(
                "group rounded-[12px] border p-4 transition-colors",
                isSelected
                  ? "border-[#3D5251] bg-white shadow-[0_4px_14px_-6px_rgba(36,51,50,0.14)]"
                  : "border-[#C2D2D0] bg-[#FAFBFB] hover:border-[#6F8885]"
              )}
            >
              <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-[#E6EEEE] pb-2">
                <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#2B3D3C]">
                  {BLOCK_LABELS[block.type]}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveBlock(block.id, "up")}
                    disabled={idx === 0}
                    aria-label="Move block up"
                    className="rounded p-1 text-[#374847] hover:bg-[#E4ECEB] hover:text-[#111C1B] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveBlock(block.id, "down")}
                    disabled={idx === blocks.length - 1}
                    aria-label="Move block down"
                    className="rounded p-1 text-[#374847] hover:bg-[#E4ECEB] hover:text-[#111C1B] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBlock(block.id)}
                    disabled={blocks.length <= 1}
                    aria-label="Delete block"
                    className="rounded p-1 text-[#374847] hover:bg-[#FBECE9] hover:text-[#B91C1C] disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {block.type === "h2" && (
                <input
                  type="text"
                  value={block.text}
                  onChange={(e) =>
                    updateBlock(block.id, () => ({ ...block, text: e.target.value }))
                  }
                  placeholder="Section heading (H2)..."
                  className="w-full bg-transparent font-serif text-[22px] font-bold tracking-tight text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
                />
              )}

              {block.type === "h3" && (
                <input
                  type="text"
                  value={block.text}
                  onChange={(e) =>
                    updateBlock(block.id, () => ({ ...block, text: e.target.value }))
                  }
                  placeholder="Subsection heading (H3)..."
                  className="w-full bg-transparent text-[18px] font-bold text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
                />
              )}

              {block.type === "paragraph" && (
                <textarea
                  rows={4}
                  value={block.text}
                  onFocus={(e) => {
                    activeTextareaRef.current = e.currentTarget;
                  }}
                  onChange={(e) =>
                    updateBlock(block.id, () => ({ ...block, text: e.target.value }))
                  }
                  placeholder="Write paragraph... (supports **bold**, *italic*, `code`)"
                  className="w-full resize-y bg-transparent text-[15.5px] leading-[1.78] text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
                />
              )}

              {block.type === "blockquote" && (
                <div className="space-y-2 border-l-[3px] border-[#D49E35] pl-3.5">
                  <textarea
                    rows={2}
                    value={block.quote}
                    onFocus={(e) => {
                      activeTextareaRef.current = e.currentTarget;
                    }}
                    onChange={(e) =>
                      updateBlock(block.id, () => ({ ...block, quote: e.target.value }))
                    }
                    placeholder="Enter quote text..."
                    className="w-full resize-y bg-transparent font-serif text-[16px] italic leading-relaxed text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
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
                    placeholder="Attribution (optional, e.g. Name, Role)"
                    className="w-full bg-transparent text-[13px] font-semibold text-[#374847] placeholder:text-[#5B6D6B] focus:outline-none"
                  />
                </div>
              )}

              {(block.type === "unorderedList" || block.type === "orderedList") && (
                <div className="space-y-2">
                  {block.items.map((item, itemIdx) => (
                    <div key={itemIdx} className="flex items-center gap-2">
                      <span className="w-5 text-center text-[13px] font-bold text-[#111C1B]">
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
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            const nextItems = [...block.items];
                            nextItems.splice(itemIdx + 1, 0, "");
                            updateBlock(block.id, () => ({
                              ...block,
                              items: nextItems,
                            }));
                          }
                        }}
                        placeholder="List item (press Enter to add next)..."
                        className="h-9.5 flex-1 rounded-[8px] border border-[#A9BDBB] bg-white px-3 text-[14px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:border-[#3D5251] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(block.id, () => ({
                            ...block,
                            items:
                              block.items.length > 1
                                ? block.items.filter((_, i) => i !== itemIdx)
                                : [""],
                          }))
                        }
                        aria-label="Remove list item"
                        className="rounded p-1 text-[#374847] hover:text-[#B91C1C] cursor-pointer"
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
                    className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#111C1B] hover:text-[#3D5251] hover:underline cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add item
                  </button>
                </div>
              )}

              {block.type === "image" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[200px_1fr]">
                  <div className="relative aspect-[16/10] overflow-hidden rounded-[8px] border border-[#A9BDBB] bg-[#F1F5F5]">
                    {block.src ? (
                      <Image
                        src={block.src}
                        alt={block.alt || "Inline image"}
                        fill
                        sizes="220px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[13px] font-medium text-[#374847]">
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
                        className="h-9.5 flex-1 rounded-[8px] border border-[#A9BDBB] bg-white px-3 font-mono text-[12.5px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:border-[#3D5251] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setImagePickerBlockId(block.id)}
                        className="h-9.5 rounded-[8px] border border-[#A9BDBB] bg-white px-3 text-[13px] font-semibold text-[#111C1B] hover:border-[#3D5251] hover:bg-[#EDF3F2] cursor-pointer"
                      >
                        Media Library
                      </button>
                    </div>
                    <input
                      type="text"
                      value={block.alt}
                      onChange={(e) =>
                        updateBlock(block.id, () => ({ ...block, alt: e.target.value }))
                      }
                      placeholder="Image alt text (accessibility & SEO)..."
                      className="h-9.5 w-full rounded-[8px] border border-[#A9BDBB] bg-white px-3 text-[13.5px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:border-[#3D5251] focus:outline-none"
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
                      placeholder="Image caption displayed below photo..."
                      className="h-9.5 w-full rounded-[8px] border border-[#A9BDBB] bg-white px-3 text-[13.5px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:border-[#3D5251] focus:outline-none"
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
                      className="h-9.5 rounded-[8px] border border-[#A9BDBB] bg-white px-3 font-mono text-[13px] font-medium text-[#111C1B] focus:border-[#3D5251] focus:outline-none"
                    >
                      {[
                        "typescript",
                        "javascript",
                        "go",
                        "rust",
                        "python",
                        "sql",
                        "bash",
                        "json",
                        "yaml",
                      ].map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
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
                      className="h-9.5 rounded-[8px] border border-[#A9BDBB] bg-white px-3 font-mono text-[13px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:border-[#3D5251] focus:outline-none"
                    />
                  </div>
                  <textarea
                    rows={6}
                    value={block.code}
                    onChange={(e) =>
                      updateBlock(block.id, () => ({ ...block, code: e.target.value }))
                    }
                    placeholder="// Write or paste verified code snippet..."
                    className="w-full rounded-[10px] border border-slate-800 bg-[#0B1120] p-3.5 font-mono text-[13px] leading-relaxed text-slate-100 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              )}

              {block.type === "table" && (
                <div className="space-y-2.5">
                  <div className="overflow-x-auto rounded-[8px] border border-[#A9BDBB]">
                    <table className="w-full border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="bg-[#314342] text-white">
                          {block.headers.map((h, cIdx) => (
                            <th
                              key={cIdx}
                              className="border-r border-white/15 p-1.5 last:border-r-0"
                            >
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
                                placeholder={`Header ${cIdx + 1}`}
                                className="w-full bg-transparent px-1.5 py-1 font-semibold text-white placeholder:text-white/70 focus:outline-none"
                              />
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {block.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="border-b border-[#C2D2D0] last:border-b-0">
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="border-r border-[#C2D2D0] p-1.5 last:border-r-0"
                              >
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
                                  placeholder="Cell..."
                                  className="w-full bg-transparent px-1.5 py-1 text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-wrap gap-3 text-[12.5px] font-semibold">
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
                      className="text-[#111C1B] hover:text-[#3D5251] hover:underline cursor-pointer"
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
                      className="text-[#111C1B] hover:text-[#3D5251] hover:underline cursor-pointer"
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
                        className="text-[#B91C1C] hover:underline cursor-pointer"
                      >
                        Remove Last Row
                      </button>
                    )}
                  </div>
                </div>
              )}

              {block.type === "callout" && (
                <div className="space-y-2 border-l-[3px] border-[#3D5251] bg-[#F3F7F6] p-3.5 rounded-r-[8px]">
                  <input
                    type="text"
                    value={block.title}
                    onChange={(e) =>
                      updateBlock(block.id, () => ({ ...block, title: e.target.value }))
                    }
                    placeholder="Callout title..."
                    className="w-full bg-transparent text-[14.5px] font-bold text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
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
                    placeholder="Callout body text..."
                    className="w-full resize-y bg-transparent text-[14px] leading-relaxed text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
                  />
                </div>
              )}

              {block.type === "expertCommentary" && (
                <div className="space-y-2 border-l-[3px] border-[#3D5251] pl-3.5">
                  <textarea
                    rows={2}
                    value={block.quote}
                    onChange={(e) =>
                      updateBlock(block.id, () => ({ ...block, quote: e.target.value }))
                    }
                    placeholder="Expert quotation..."
                    className="w-full resize-y bg-transparent font-serif text-[15.5px] italic text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
                  />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={block.expertName}
                      onChange={(e) =>
                        updateBlock(block.id, () => ({
                          ...block,
                          expertName: e.target.value,
                        }))
                      }
                      placeholder="Expert name"
                      className="h-9.5 rounded-[8px] border border-[#A9BDBB] bg-white px-3 text-[13.5px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={block.expertRole}
                      onChange={(e) =>
                        updateBlock(block.id, () => ({
                          ...block,
                          expertRole: e.target.value,
                        }))
                      }
                      placeholder="Role / title"
                      className="h-9.5 rounded-[8px] border border-[#A9BDBB] bg-white px-3 text-[13.5px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {block.type === "caseStudy" && (
                <div className="space-y-2 border-l-[3px] border-[#2B8A5E] pl-3.5">
                  <input
                    type="text"
                    value={block.title}
                    onChange={(e) =>
                      updateBlock(block.id, () => ({ ...block, title: e.target.value }))
                    }
                    placeholder="Case study heading..."
                    className="h-9.5 w-full rounded-[8px] border border-[#A9BDBB] bg-white px-3 text-[14px] font-bold text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    value={block.context}
                    onChange={(e) =>
                      updateBlock(block.id, () => ({ ...block, context: e.target.value }))
                    }
                    placeholder="Context..."
                    className="w-full rounded-[8px] border border-[#A9BDBB] bg-white px-3 py-2 text-[13.5px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
                  />
                </div>
              )}

              {block.type === "alsoRead" && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#111C1B]/25 bg-[#FAFBFB] px-3 py-2.5">
                  <div className="min-w-0 flex-1 font-serif text-[15px] font-bold text-[#111C1B]">
                    <span className="text-[#B91C1C]">ALSO READ</span>
                    <span className="mx-1.5 text-[#64748B]">|</span>
                    <span>
                      {block.mode === "manual" && block.articleTitle
                        ? block.articleTitle
                        : "Auto-matched related Klientyora story"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAlsoReadModalTarget(block.id)}
                    className="shrink-0 rounded-[7px] border border-[#A9BDBB] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#111C1B] hover:bg-[#EDF3F2] cursor-pointer"
                  >
                    {block.mode === "manual" ? "Change Article" : "Pick Article"}
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {/* Quick-append bar at bottom of canvas for smooth long-form writing */}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <span className="text-[12.5px] font-semibold text-[#374847]">
            Append block:
          </span>
          <button
            type="button"
            onClick={() =>
              addBlock({ id: makeBlockId(), type: "paragraph", text: "" })
            }
            className="inline-flex items-center gap-1 rounded-[8px] border border-[#A9BDBB] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#111C1B] hover:border-[#3D5251] hover:bg-[#EDF3F2] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#3D5251]" />
            Paragraph
          </button>
          <button
            type="button"
            onClick={() => addBlock({ id: makeBlockId(), type: "h2", text: "" })}
            className="inline-flex items-center gap-1 rounded-[8px] border border-[#A9BDBB] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#111C1B] hover:border-[#3D5251] hover:bg-[#EDF3F2] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#3D5251]" />
            H2 Section
          </button>
          <button
            type="button"
            onClick={() =>
              addBlock({
                id: makeBlockId(),
                type: "unorderedList",
                items: [""],
              })
            }
            className="inline-flex items-center gap-1 rounded-[8px] border border-[#A9BDBB] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#111C1B] hover:border-[#3D5251] hover:bg-[#EDF3F2] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#3D5251]" />
            List
          </button>
          <button
            type="button"
            onClick={() => setInsertImageModalOpen(true)}
            className="inline-flex items-center gap-1 rounded-[8px] border border-[#A9BDBB] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#111C1B] hover:border-[#3D5251] hover:bg-[#EDF3F2] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#3D5251]" />
            Image
          </button>
          <button
            type="button"
            onClick={() =>
              addBlock({
                id: makeBlockId(),
                type: "callout",
                title: "Key Note",
                body: "",
              })
            }
            className="inline-flex items-center gap-1 rounded-[8px] border border-[#A9BDBB] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#111C1B] hover:border-[#3D5251] hover:bg-[#EDF3F2] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#3D5251]" />
            Callout
          </button>
          <button
            type="button"
            onClick={() => setAlsoReadModalTarget("insert")}
            className="inline-flex items-center gap-1 rounded-[8px] border border-[#A9BDBB] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#111C1B] hover:border-[#3D5251] hover:bg-[#EDF3F2] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#B91C1C]" />
            Also Read
          </button>
        </div>
      </div>

      <AlsoReadModal
        open={Boolean(alsoReadModalTarget)}
        onClose={() => setAlsoReadModalTarget(null)}
        onSelect={(selection) => {
          if (alsoReadModalTarget === "insert") {
            addBlock({
              id: makeBlockId(),
              type: "alsoRead",
              mode: selection.mode,
              articleSlug: selection.articleSlug,
              articleTitle: selection.articleTitle,
            });
          } else if (alsoReadModalTarget) {
            updateBlock(alsoReadModalTarget, () => ({
              id: alsoReadModalTarget,
              type: "alsoRead",
              mode: selection.mode,
              articleSlug: selection.articleSlug,
              articleTitle: selection.articleTitle,
            }));
          }
          setAlsoReadModalTarget(null);
        }}
      />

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
            filename: media.filename,
          })
        }
        title="Insert Editorial Image Block"
      />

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
              filename: target.filename || media.filename,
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
  accent,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  accent?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className="inline-flex h-7.5 items-center gap-1.5 rounded-md px-2 text-[12px] font-semibold text-white hover:bg-white/15 transition-colors cursor-pointer"
    >
      <span style={accent ? { color: accent } : undefined} className="inline-flex">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
      <span className="hidden xl:inline">{label}</span>
    </button>
  );
}

function ToolbarDivider() {
  return <span className="mx-0.5 h-4 w-px bg-white/25" aria-hidden="true" />;
}
