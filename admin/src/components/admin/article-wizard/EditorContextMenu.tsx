"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  CaseSensitive,
  ClipboardPaste,
  Columns3,
  Copy,
  CornerDownLeft,
  Crop,
  Eraser,
  ExternalLink,
  Highlighter,
  Image as ImageIcon,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  Newspaper,
  Pilcrow,
  Plus,
  Rows3,
  Scissors,
  Strikethrough,
  Trash2,
  Underline,
  Unlink,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type ContextCaseMode =
  | "sentence"
  | "lower"
  | "upper"
  | "capitalize";

export type ContextAlignMode = "left" | "center" | "right" | "justify";

export type TableContextOp =
  | "rowAbove"
  | "rowBelow"
  | "colLeft"
  | "colRight"
  | "deleteRow"
  | "deleteCol"
  | "deleteTable";

export interface ContextMenuState {
  clientX: number;
  clientY: number;
  hasSelection: boolean;
  selectedText: string;
  hasImage: boolean;
  hasTable: boolean;
  tableDimensions?: {
    rowIndex: number;
    colIndex: number;
    rowCount: number;
    colCount: number;
  };
  hasLink: boolean;
  linkHref?: string;
  hasList: boolean;
  hasBlock: boolean;
  blockLabel: string;
  activeFormats: {
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strike: boolean;
  };
  activeAlign: ContextAlignMode;
}

export interface ContextMenuActions {
  onCut: () => void;
  onCopy: () => void;
  onPasteRich: () => void;
  onPastePlain: () => void;
  onDeleteSelection: () => void;
  onDeleteBlock: () => void;
  onSelectAll: () => void;
  onFormatCommand: (
    cmd:
      | "bold"
      | "italic"
      | "underline"
      | "strikeThrough"
      | "insertUnorderedList"
      | "insertOrderedList"
  ) => void;
  onHighlightYellow: () => void;
  onClearFormat: () => void;
  onChangeCase: (mode: ContextCaseMode) => void;
  onAlignBlock: (align: ContextAlignMode) => void;
  onIndent: (dir: "indent" | "outdent") => void;
  onImageAlign: (align: "left" | "center" | "right") => void;
  onImageResize: (width: "320px" | "540px" | "100%" | "auto") => void;
  onImageCrop: () => void;
  onImageEditCaption: () => void;
  onDeleteImage: () => void;
  onInsertParagraphAfter: () => void;
  onTableOp: (op: TableContextOp) => void;
  onLinkOpen: () => void;
  onLinkEdit: () => void;
  onLinkRemove: () => void;
  onInsertAlsoRead: () => void;
  onClose: () => void;
}

export function EditorContextMenu({
  state,
  actions,
}: {
  state: ContextMenuState;
  actions: ContextMenuActions;
}) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState({
    left: state.clientX,
    top: state.clientY,
  });

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 12;
    const clampedLeft = Math.max(
      pad,
      Math.min(state.clientX, window.innerWidth - rect.width - pad)
    );
    const clampedTop = Math.max(
      pad,
      Math.min(state.clientY, window.innerHeight - rect.height - pad)
    );
    setCoords({ left: clampedLeft, top: clampedTop });
  }, [state.clientX, state.clientY, state.hasImage, state.hasTable, state.hasLink]);

  useEffect(() => {
    function handleMouseDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        actions.onClose();
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        actions.onClose();
      }
    }
    function handleResizeOrScroll() {
      actions.onClose();
    }
    document.addEventListener("mousedown", handleMouseDown, true);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResizeOrScroll);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown, true);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResizeOrScroll);
    };
  }, [actions]);

  const runAndClose = (fn: () => void) => {
    fn();
    actions.onClose();
  };

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Document context menu"
      onContextMenu={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      style={{ left: `${coords.left}px`, top: `${coords.top}px` }}
      className="fixed z-50 w-[296px] max-h-[82vh] overflow-y-auto rounded-[11px] border border-[#A9BDBB] bg-white text-[#111C1B] shadow-[0_18px_42px_-10px_rgba(17,28,27,0.28)] select-none"
    >
      {/* Word-Style Mini Formatting Ribbon */}
      <div className="border-b border-[#D8E3E1] bg-[#F7FAFA] px-2 py-1.5 space-y-1">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#3D5251]">
            {state.hasImage
              ? "Image"
              : state.hasTable
                ? "Table"
                : state.hasSelection
                  ? "Selected Text"
                  : state.blockLabel}
          </span>
          <span className="text-[10.5px] font-medium text-[#5B6D6B]">
            Quick Format
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-0.5">
          <MiniIconBtn
            icon={Bold}
            label="Bold"
            active={state.activeFormats.bold}
            onClick={() => runAndClose(() => actions.onFormatCommand("bold"))}
          />
          <MiniIconBtn
            icon={Italic}
            label="Italic"
            active={state.activeFormats.italic}
            onClick={() => runAndClose(() => actions.onFormatCommand("italic"))}
          />
          <MiniIconBtn
            icon={Underline}
            label="Underline"
            active={state.activeFormats.underline}
            onClick={() =>
              runAndClose(() => actions.onFormatCommand("underline"))
            }
          />
          <MiniIconBtn
            icon={Strikethrough}
            label="Strikethrough"
            active={state.activeFormats.strike}
            onClick={() =>
              runAndClose(() => actions.onFormatCommand("strikeThrough"))
            }
          />
          <MiniIconBtn
            icon={Highlighter}
            label="Highlight Yellow"
            onClick={() => runAndClose(actions.onHighlightYellow)}
          />

          <span className="mx-0.5 h-4 w-px bg-[#CBD8D6]" aria-hidden="true" />

          <MiniIconBtn
            icon={AlignLeft}
            label="Align Left"
            active={state.activeAlign === "left"}
            onClick={() => runAndClose(() => actions.onAlignBlock("left"))}
          />
          <MiniIconBtn
            icon={AlignCenter}
            label="Align Center"
            active={state.activeAlign === "center"}
            onClick={() => runAndClose(() => actions.onAlignBlock("center"))}
          />
          <MiniIconBtn
            icon={AlignRight}
            label="Align Right"
            active={state.activeAlign === "right"}
            onClick={() => runAndClose(() => actions.onAlignBlock("right"))}
          />
          <MiniIconBtn
            icon={AlignJustify}
            label="Justify"
            active={state.activeAlign === "justify"}
            onClick={() => runAndClose(() => actions.onAlignBlock("justify"))}
          />

          <span className="mx-0.5 h-4 w-px bg-[#CBD8D6]" aria-hidden="true" />

          <MiniIconBtn
            icon={Eraser}
            label="Clear Format"
            onClick={() => runAndClose(actions.onClearFormat)}
          />
        </div>
      </div>

      {/* Image Context Actions */}
      {state.hasImage && (
        <div className="border-b border-[#E4ECEB] p-1.5 space-y-1">
          <MenuSectionLabel label="Image Actions" />
          <MenuActionRow
            icon={Trash2}
            label="Delete Image"
            danger
            onClick={() => runAndClose(actions.onDeleteImage)}
          />
          <MenuActionRow
            icon={Crop}
            label="Crop / Rotate Image"
            onClick={() => runAndClose(actions.onImageCrop)}
          />
          <MenuActionRow
            icon={ImageIcon}
            label="Add / Edit Image Caption"
            onClick={() => runAndClose(actions.onImageEditCaption)}
          />
          <MenuActionRow
            icon={CornerDownLeft}
            label="Insert Paragraph Below"
            onClick={() => runAndClose(actions.onInsertParagraphAfter)}
          />

          <div className="px-2 pt-1 pb-0.5">
            <span className="block text-[10.5px] font-semibold text-[#5B6D6B] mb-1">
              Image Align & Width
            </span>
            <div className="grid grid-cols-3 gap-1 mb-1">
              {(["left", "center", "right"] as const).map((al) => (
                <button
                  key={al}
                  type="button"
                  onClick={() => runAndClose(() => actions.onImageAlign(al))}
                  className="rounded border border-[#CBD8D6] bg-[#F8FAFA] px-1.5 py-1 text-[11px] font-semibold capitalize text-[#243332] hover:bg-[#E4ECEB] cursor-pointer"
                >
                  {al}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { val: "320px", label: "Small" },
                  { val: "540px", label: "Medium" },
                  { val: "100%", label: "Full" },
                  { val: "auto", label: "Auto" },
                ] as const
              ).map((sz) => (
                <button
                  key={sz.val}
                  type="button"
                  onClick={() =>
                    runAndClose(() => actions.onImageResize(sz.val))
                  }
                  className="rounded border border-[#CBD8D6] bg-[#F8FAFA] px-1 py-1 text-[11px] font-semibold text-[#243332] hover:bg-[#E4ECEB] cursor-pointer"
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Table Context Actions */}
      {state.hasTable && (
        <div className="border-b border-[#E4ECEB] p-1.5 space-y-0.5">
          <MenuSectionLabel
            label={
              state.tableDimensions
                ? `Table (${state.tableDimensions.rowCount}×${state.tableDimensions.colCount})`
                : "Table Actions"
            }
          />
          <div className="grid grid-cols-2 gap-1 px-1 pb-1">
            <button
              type="button"
              onClick={() =>
                runAndClose(() => actions.onTableOp("rowAbove"))
              }
              className="flex items-center gap-1.5 rounded-[6px] border border-[#CBD8D6] bg-[#F8FAFA] px-2 py-1 text-[11.5px] font-semibold text-[#111C1B] hover:bg-[#E4ECEB] cursor-pointer"
            >
              <Plus className="h-3 w-3 text-[#3D5251]" />
              <span>Row Above</span>
            </button>
            <button
              type="button"
              onClick={() =>
                runAndClose(() => actions.onTableOp("rowBelow"))
              }
              className="flex items-center gap-1.5 rounded-[6px] border border-[#CBD8D6] bg-[#F8FAFA] px-2 py-1 text-[11.5px] font-semibold text-[#111C1B] hover:bg-[#E4ECEB] cursor-pointer"
            >
              <Rows3 className="h-3 w-3 text-[#3D5251]" />
              <span>Row Below</span>
            </button>
            <button
              type="button"
              onClick={() => runAndClose(() => actions.onTableOp("colLeft"))}
              className="flex items-center gap-1.5 rounded-[6px] border border-[#CBD8D6] bg-[#F8FAFA] px-2 py-1 text-[11.5px] font-semibold text-[#111C1B] hover:bg-[#E4ECEB] cursor-pointer"
            >
              <Plus className="h-3 w-3 text-[#3D5251]" />
              <span>Col Left</span>
            </button>
            <button
              type="button"
              onClick={() =>
                runAndClose(() => actions.onTableOp("colRight"))
              }
              className="flex items-center gap-1.5 rounded-[6px] border border-[#CBD8D6] bg-[#F8FAFA] px-2 py-1 text-[11.5px] font-semibold text-[#111C1B] hover:bg-[#E4ECEB] cursor-pointer"
            >
              <Columns3 className="h-3 w-3 text-[#3D5251]" />
              <span>Col Right</span>
            </button>
          </div>

          <MenuActionRow
            icon={Trash2}
            label="Delete Current Row"
            danger
            onClick={() => runAndClose(() => actions.onTableOp("deleteRow"))}
          />
          <MenuActionRow
            icon={Trash2}
            label="Delete Current Column"
            danger
            onClick={() => runAndClose(() => actions.onTableOp("deleteCol"))}
          />
          <MenuActionRow
            icon={Trash2}
            label="Delete Entire Table"
            danger
            onClick={() =>
              runAndClose(() => actions.onTableOp("deleteTable"))
            }
          />
          <MenuActionRow
            icon={CornerDownLeft}
            label="Insert Paragraph Below Table"
            onClick={() => runAndClose(actions.onInsertParagraphAfter)}
          />
        </div>
      )}

      {/* Link Context Actions */}
      {state.hasLink && (
        <div className="border-b border-[#E4ECEB] p-1.5 space-y-0.5">
          <MenuSectionLabel label="Link" />
          <MenuActionRow
            icon={ExternalLink}
            label="Open Link in New Tab"
            onClick={() => runAndClose(actions.onLinkOpen)}
          />
          <MenuActionRow
            icon={Link2}
            label="Edit Link URL"
            onClick={() => runAndClose(actions.onLinkEdit)}
          />
          <MenuActionRow
            icon={Unlink}
            label="Remove Link"
            danger
            onClick={() => runAndClose(actions.onLinkRemove)}
          />
        </div>
      )}

      {/* Delete & Clipboard Actions */}
      <div className="border-b border-[#E4ECEB] p-1.5 space-y-0.5">
        {state.hasSelection && (
          <MenuActionRow
            icon={Trash2}
            label="Delete Selected"
            shortcut="Del"
            danger
            onClick={() => runAndClose(actions.onDeleteSelection)}
          />
        )}
        {state.hasBlock && !state.hasImage && !state.hasTable && (
          <MenuActionRow
            icon={Trash2}
            label={`Delete ${state.blockLabel}`}
            danger
            onClick={() => runAndClose(actions.onDeleteBlock)}
          />
        )}
        <MenuActionRow
          icon={Scissors}
          label="Cut"
          shortcut="Ctrl+X"
          onClick={() => runAndClose(actions.onCut)}
        />
        <MenuActionRow
          icon={Copy}
          label="Copy"
          shortcut="Ctrl+C"
          onClick={() => runAndClose(actions.onCopy)}
        />
        <MenuActionRow
          icon={ClipboardPaste}
          label="Paste (Keep Formatting)"
          shortcut="Ctrl+V"
          onClick={() => runAndClose(actions.onPasteRich)}
        />
        <MenuActionRow
          icon={ClipboardPaste}
          label="Paste as Plain Text"
          onClick={() => runAndClose(actions.onPastePlain)}
        />
      </div>

      {/* Text Case, Lists, Indentation & Selection Utilities */}
      <div className="p-1.5 space-y-1">
        {state.hasSelection && (
          <div className="px-1.5 py-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#455655] mb-1">
              <CaseSensitive className="h-3.5 w-3.5" />
              <span>Change Case</span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { mode: "sentence", label: "Sentence case." },
                  { mode: "lower", label: "lowercase" },
                  { mode: "upper", label: "UPPERCASE" },
                  { mode: "capitalize", label: "Title Case" },
                ] as const
              ).map((c) => (
                <button
                  key={c.mode}
                  type="button"
                  onClick={() => runAndClose(() => actions.onChangeCase(c.mode))}
                  className="rounded border border-[#CBD8D6] bg-[#F8FAFA] px-2 py-1 text-left text-[11.5px] font-medium text-[#111C1B] hover:bg-[#E4ECEB] cursor-pointer"
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1 px-1">
          <button
            type="button"
            onClick={() =>
              runAndClose(() => actions.onFormatCommand("insertUnorderedList"))
            }
            className="flex items-center gap-1.5 rounded-[6px] border border-[#CBD8D6] bg-[#F8FAFA] px-2 py-1 text-[11.5px] font-semibold text-[#111C1B] hover:bg-[#E4ECEB] cursor-pointer"
          >
            <List className="h-3.5 w-3.5 text-[#3D5251]" />
            <span>Bullets</span>
          </button>
          <button
            type="button"
            onClick={() =>
              runAndClose(() => actions.onFormatCommand("insertOrderedList"))
            }
            className="flex items-center gap-1.5 rounded-[6px] border border-[#CBD8D6] bg-[#F8FAFA] px-2 py-1 text-[11.5px] font-semibold text-[#111C1B] hover:bg-[#E4ECEB] cursor-pointer"
          >
            <ListOrdered className="h-3.5 w-3.5 text-[#3D5251]" />
            <span>Numbering</span>
          </button>
          <button
            type="button"
            onClick={() => runAndClose(() => actions.onIndent("outdent"))}
            className="flex items-center gap-1.5 rounded-[6px] border border-[#CBD8D6] bg-[#F8FAFA] px-2 py-1 text-[11.5px] font-semibold text-[#111C1B] hover:bg-[#E4ECEB] cursor-pointer"
          >
            <IndentDecrease className="h-3.5 w-3.5 text-[#3D5251]" />
            <span>Decrease Indent</span>
          </button>
          <button
            type="button"
            onClick={() => runAndClose(() => actions.onIndent("indent"))}
            className="flex items-center gap-1.5 rounded-[6px] border border-[#CBD8D6] bg-[#F8FAFA] px-2 py-1 text-[11.5px] font-semibold text-[#111C1B] hover:bg-[#E4ECEB] cursor-pointer"
          >
            <IndentIncrease className="h-3.5 w-3.5 text-[#3D5251]" />
            <span>Increase Indent</span>
          </button>
        </div>

        <MenuActionRow
          icon={Newspaper}
          label="Insert &ldquo;Also Read&rdquo; Section Cut"
          onClick={() => runAndClose(actions.onInsertAlsoRead)}
        />
        <MenuActionRow
          icon={Pilcrow}
          label="Select All Document Text"
          shortcut="Ctrl+A"
          onClick={() => runAndClose(actions.onSelectAll)}
        />
      </div>
    </div>
  );
}

function MenuSectionLabel({ label }: { label: string }) {
  return (
    <p className="px-2 pt-0.5 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-[#455655]">
      {label}
    </p>
  );
}

function MiniIconBtn({
  icon: Icon,
  label,
  active = false,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "inline-flex h-6.5 w-6.5 items-center justify-center rounded-[5px] transition-colors cursor-pointer",
        active
          ? "bg-[#314342] text-[#F4D078]"
          : "text-[#243332] hover:bg-[#E4ECEB]"
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  );
}

function MenuActionRow({
  icon: Icon,
  label,
  shortcut,
  danger = false,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  shortcut?: string;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cn(
        "flex w-full items-center justify-between gap-2 rounded-[7px] px-2.5 py-1.5 text-left text-[12.5px] font-medium transition-colors cursor-pointer",
        danger
          ? "text-[#B91C1C] hover:bg-[#FEE2E2]"
          : "text-[#111C1B] hover:bg-[#EDF3F2]"
      )}
    >
      <span className="flex items-center gap-2 min-w-0">
        <Icon
          className={cn(
            "h-3.5 w-3.5 shrink-0",
            danger ? "text-[#DC2626]" : "text-[#3D5251]"
          )}
          aria-hidden="true"
        />
        <span className="truncate">{label}</span>
      </span>
      {shortcut && (
        <span className="shrink-0 font-mono text-[10.5px] text-[#5B6D6B]">
          {shortcut}
        </span>
      )}
    </button>
  );
}
