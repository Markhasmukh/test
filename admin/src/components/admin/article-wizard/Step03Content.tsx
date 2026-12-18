"use client";

import { useState } from "react";
import { FileText, Layers } from "lucide-react";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import type { ArticleBlock } from "@/types/admin";
import { CopyPasteEditor } from "./CopyPasteEditor";
import { computeWordCountAndMinutes, type ArticleDraftState } from "./wizardTypes";

type ContentEditorMode = "structured" | "copy_paste";

interface Step03Props {
  draft: ArticleDraftState;
  onUpdate: (patch: Partial<ArticleDraftState>) => void;
}

export function Step03Content({ draft, onUpdate }: Step03Props) {
  const [mode, setMode] = useState<ContentEditorMode>("structured");

  function handleBlocksChange(blocks: ArticleBlock[]) {
    const { readingMinutes } = computeWordCountAndMinutes(blocks);
    onUpdate({
      blocks,
      readingMinutes,
    });
  }

  return (
    <div className="space-y-4">
      {mode === "structured" && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#CBD8D6] pb-3.5">
          <div
            role="group"
            aria-label="Writing mode"
            className="inline-flex rounded-[10px] border border-[#A9BDBB] bg-[#F1F5F5] p-1"
          >
            <button
              type="button"
              onClick={() => setMode("structured")}
              aria-pressed={true}
              className="inline-flex items-center gap-2 rounded-[8px] bg-[#3D5251] px-3.5 py-1.5 text-[13px] font-semibold text-white shadow-xs transition-colors cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5" />
              Structured Editor
            </button>

            <button
              type="button"
              onClick={() => setMode("copy_paste")}
              aria-pressed={false}
              className="inline-flex items-center gap-2 rounded-[8px] px-3.5 py-1.5 text-[13px] font-semibold text-[#111C1B] hover:bg-white/70 transition-colors cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              Copy-Paste Editor
            </button>
          </div>
        </div>
      )}

      {mode === "structured" ? (
        <RichTextEditor
          blocks={draft.blocks}
          onChangeBlocks={handleBlocksChange}
        />
      ) : (
        <CopyPasteEditor
          blocks={draft.blocks}
          onChangeBlocks={handleBlocksChange}
          onSwitchToStructured={() => setMode("structured")}
        />
      )}
    </div>
  );
}
