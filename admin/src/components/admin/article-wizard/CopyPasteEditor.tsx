"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  Camera,
  ChartColumnIncreasing,
  Check,
  ChevronDown,
  Code,
  CornerDownLeft,
  Crop,
  Eraser,
  FileText,
  FlipHorizontal2,
  Globe,
  Highlighter,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Layers,
  Link2,
  List,
  ListOrdered,
  ListTree,
  Newspaper,
  Quote,
  Redo2,
  Shapes,
  Strikethrough,
  Subscript,
  Superscript,
  Table2,
  Trash2,
  Underline,
  Undo2,
  Upload,
  Video,
  Workflow,
  X,
} from "lucide-react";
import { ImagePickerModal } from "@/components/admin/ImagePicker";
import { useAdminStore } from "@/context/AdminStoreContext";
import { dataUrlToPngFile, uploadMediaFile } from "@/lib/media-client";
import type { ArticleBlock } from "@/types/admin";
import { cn, estimateReadingMinutes } from "@/lib/utils";
import {
  EditorContextMenu,
  type ContextAlignMode,
  type ContextCaseMode,
  type ContextMenuState,
  type TableContextOp,
} from "./EditorContextMenu";
import { AlsoReadModal } from "./AlsoReadModal";
import { ImageCropModal } from "./ImageCropModal";
import { InsertChartModal } from "./InsertChartModal";
import {
  articleBlocksToHtml,
  buildAlsoReadHtml,
  htmlToArticleBlocks,
  isSafeHref,
  isSafeImageSrc,
  plainTextToCleanHtml,
  sanitizeRichHtml,
} from "./contentHtmlCodec";

interface CopyPasteEditorProps {
  blocks: ArticleBlock[];
  onChangeBlocks: (blocks: ArticleBlock[]) => void;
  onSwitchToStructured?: () => void;
}

type CaseTransformMode =
  | "sentence"
  | "lower"
  | "upper"
  | "capitalize"
  | "toggle";

type TextAlignMode = "left" | "center" | "right" | "justify";

type MultilevelPreset =
  | "multilevel-outline"
  | "multilevel-numeric"
  | "multilevel-bullets";

type ActiveMenu =
  | "heading"
  | "fontFamily"
  | "fontSize"
  | "changeCase"
  | "textColor"
  | "highlight"
  | "bulletStyle"
  | "numberedStyle"
  | "multilevelStyle"
  | "tableGrid"
  | "insert"
  | null;

interface SelectedImageMeta {
  src: string;
  alt: string;
  caption: string;
  widthPx: number;
  align: "left" | "center" | "right";
  rect: { left: number; top: number; width: number; height: number } | null;
}

interface ActiveFormatState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  subscript: boolean;
  superscript: boolean;
  ul: boolean;
  ol: boolean;
}

const DEFAULT_ACTIVE_FORMATS: ActiveFormatState = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  subscript: false,
  superscript: false,
  ul: false,
  ol: false,
};

const HEADING_OPTIONS = [
  { tag: "p", label: "Normal text", previewClass: "text-[13.5px] font-normal" },
  { tag: "h1", label: "Heading 1", previewClass: "text-[18px] font-bold" },
  { tag: "h2", label: "Heading 2", previewClass: "text-[16px] font-bold" },
  { tag: "h3", label: "Heading 3", previewClass: "text-[14.5px] font-bold" },
  {
    tag: "h4",
    label: "Heading 4",
    previewClass: "text-[13px] font-bold uppercase tracking-wide",
  },
] as const;

const FONT_FAMILY_OPTIONS = [
  { id: "default", label: "Default", stack: "inherit" },
  { id: "sans", label: "Inter", stack: "Inter, 'Segoe UI', Arial, sans-serif" },
  { id: "arial", label: "Arial", stack: "Arial, Helvetica, sans-serif" },
  { id: "calibri", label: "Calibri", stack: "Calibri, 'Segoe UI', Arial, sans-serif" },
  { id: "verdana", label: "Verdana", stack: "Verdana, Geneva, sans-serif" },
  { id: "trebuchet", label: "Trebuchet MS", stack: "'Trebuchet MS', Helvetica, sans-serif" },
  { id: "georgia", label: "Georgia", stack: "Georgia, Cambria, serif" },
  { id: "times", label: "Times New Roman", stack: "'Times New Roman', Times, serif" },
  { id: "garamond", label: "Garamond", stack: "Garamond, Georgia, serif" },
  { id: "newsreader", label: "Newsreader", stack: "Newsreader, Georgia, serif" },
  { id: "mono", label: "Monospace", stack: "'Courier New', Consolas, monospace" },
] as const;

const FONT_SIZE_OPTIONS = [
  "10px",
  "11px",
  "12px",
  "14px",
  "16px",
  "18px",
  "20px",
  "22px",
  "24px",
  "28px",
  "32px",
  "36px",
  "48px",
] as const;

const CASE_OPTIONS: Array<{ mode: CaseTransformMode; label: string }> = [
  { mode: "sentence", label: "Sentence case." },
  { mode: "lower", label: "lowercase" },
  { mode: "upper", label: "UPPERCASE" },
  { mode: "capitalize", label: "Capitalize Each Word" },
  { mode: "toggle", label: "tOGGLE cASE" },
];

const BULLET_STYLE_OPTIONS = [
  { type: "disc", label: "Solid Bullet", symbol: "•" },
  { type: "circle", label: "Hollow Circle", symbol: "◦" },
  { type: "square", label: "Solid Square", symbol: "▪" },
] as const;

const NUMBERED_STYLE_OPTIONS = [
  { type: "decimal", label: "Numbers", preview: "1.  2.  3." },
  { type: "lower-alpha", label: "Lowercase Letters", preview: "a.  b.  c." },
  { type: "upper-alpha", label: "Uppercase Letters", preview: "A.  B.  C." },
  { type: "lower-roman", label: "Lowercase Roman", preview: "i.  ii.  iii." },
  { type: "upper-roman", label: "Uppercase Roman", preview: "I.  II.  III." },
] as const;

const MULTILEVEL_OPTIONS: Array<{
  preset: MultilevelPreset;
  label: string;
  preview: string;
}> = [
  {
    preset: "multilevel-outline",
    label: "Standard Outline",
    preview: "1.  →  a.  →  i.",
  },
  {
    preset: "multilevel-numeric",
    label: "Legal / Section Numbering",
    preview: "1.  →  1.1.  →  1.1.1.",
  },
  {
    preset: "multilevel-bullets",
    label: "Nested Bullet Hierarchy",
    preview: "•  →  ◦  →  ▪",
  },
];

const TEXT_COLOR_SWATCHES = [
  { label: "Default Ink", color: "#111C1B" },
  { label: "Slate Gray", color: "#475569" },
  { label: "Crimson Red", color: "#DC2626" },
  { label: "Rust Orange", color: "#EA580C" },
  { label: "Amber Gold", color: "#B45309" },
  { label: "Forest Green", color: "#15803D" },
  { label: "Deep Teal", color: "#0F766E" },
  { label: "Cobalt Blue", color: "#1D4ED8" },
  { label: "Indigo", color: "#4338CA" },
  { label: "Royal Purple", color: "#7E22CE" },
];

const HIGHLIGHT_COLOR_SWATCHES = [
  { label: "Yellow", color: "#FEF08A" },
  { label: "Warm Gold", color: "#FDE68A" },
  { label: "Mint Green", color: "#BBF7D0" },
  { label: "Sky Blue", color: "#BAE6FD" },
  { label: "Lavender", color: "#E9D5FF" },
  { label: "Soft Rose", color: "#FECDD3" },
  { label: "Soft Teal", color: "#CCFBF1" },
  { label: "Light Gray", color: "#E2E8F0" },
];

function countDomWords(text: string): number {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  return tokens.length;
}

function transformStringCase(input: string, mode: CaseTransformMode): string {
  switch (mode) {
    case "lower":
      return input.toLowerCase();
    case "upper":
      return input.toUpperCase();
    case "sentence":
      return input
        .toLowerCase()
        .replace(/(^\s*[a-z]|(?:[.!?]\s+|\n+)[a-z])/g, (match) =>
          match.toUpperCase()
        );
    case "capitalize":
      return input
        .toLowerCase()
        .replace(/(^|[\s([{"'“‘/–—-])([a-z])/g, (_, sep, ch) => {
          return `${sep}${ch.toUpperCase()}`;
        });
    case "toggle":
      return Array.from(input)
        .map((ch) =>
          ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()
        )
        .join("");
  }
}

function matchFontId(rawFamily: string): string {
  const lower = rawFamily.toLowerCase();
  if (!lower) return "default";
  if (lower.includes("courier") || lower.includes("consolas") || lower.includes("monospace")) {
    return "mono";
  }
  if (lower.includes("times new roman")) return "times";
  if (lower.includes("garamond")) return "garamond";
  if (lower.includes("newsreader")) return "newsreader";
  if (lower.includes("georgia")) return "georgia";
  if (lower.includes("trebuchet")) return "trebuchet";
  if (lower.includes("verdana")) return "verdana";
  if (lower.includes("calibri")) return "calibri";
  if (lower.includes("arial")) return "arial";
  if (lower.includes("inter") || lower.includes("segoe")) return "sans";
  return "default";
}

function unwrapElement(el: HTMLElement) {
  const frag = document.createDocumentFragment();
  while (el.firstChild) {
    frag.appendChild(el.firstChild);
  }
  el.replaceWith(frag);
}

function collectSelectedBlocks(editor: HTMLElement, range: Range): HTMLElement[] {
  const blockSelector = "h1, h2, h3, h4, p, blockquote, li, td, th";
  const allBlocks = Array.from(editor.querySelectorAll<HTMLElement>(blockSelector));
  const intersecting = allBlocks.filter((blk) => {
    try {
      return range.intersectsNode(blk);
    } catch {
      return false;
    }
  });
  if (intersecting.length > 0) {
    return intersecting;
  }

  let node: Node | null = range.startContainer;
  if (node.nodeType === Node.TEXT_NODE) {
    node = node.parentElement;
  }
  const closest = (node as HTMLElement | null)?.closest<HTMLElement>(blockSelector);
  if (closest && editor.contains(closest) && closest !== editor) {
    return [closest];
  }
  return [];
}

function cleanupEmptyEditorDom(editor: HTMLElement) {
  for (const list of Array.from(editor.querySelectorAll("ul, ol"))) {
    if (!list.querySelector("li")) {
      list.remove();
    }
  }
  for (const fig of Array.from(editor.querySelectorAll("figure"))) {
    if (!fig.querySelector("img")) {
      fig.remove();
    }
  }
  for (const tbl of Array.from(editor.querySelectorAll("table"))) {
    if (!tbl.querySelector("td, th")) {
      tbl.remove();
    }
  }

  const remainingText = (editor.textContent ?? "").replace(/\u00a0/g, " ").trim();
  const hasStructural = Boolean(
    editor.querySelector("img, table, ul, ol, blockquote, pre, aside")
  );
  if (!remainingText && !hasStructural) {
    editor.innerHTML = "<p><br></p>";
    const firstP = editor.querySelector("p");
    if (firstP) {
      const range = document.createRange();
      range.setStart(firstP, 0);
      range.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }
}

export function CopyPasteEditor({
  blocks,
  onChangeBlocks,
  onSwitchToStructured,
}: CopyPasteEditorProps) {
  const { registerUploadedMedia } = useAdminStore();
  const editorRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const imageUploadInputRef = useRef<HTMLInputElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const didInitRef = useRef(false);
  const editingLinkRef = useRef<HTMLAnchorElement | null>(null);
  const selectedImageRef = useRef<HTMLImageElement | null>(null);
  const imagePickerModeRef = useRef<"insert" | "replace">("insert");
  const hintTimerRef = useRef<number | null>(null);
  const resizeDragRef = useRef<{
    startX: number;
    startWidth: number;
  } | null>(null);
  const contextTargetRef = useRef<{
    range: Range | null;
    imageEl: HTMLImageElement | null;
    figureEl: HTMLElement | null;
    tableEl: HTMLTableElement | null;
    cellEl: HTMLTableCellElement | null;
    rowEl: HTMLTableRowElement | null;
    linkEl: HTMLAnchorElement | null;
    listEl: HTMLElement | null;
    blockEl: HTMLElement | null;
  }>({
    range: null,
    imageEl: null,
    figureEl: null,
    tableEl: null,
    cellEl: null,
    rowEl: null,
    linkEl: null,
    listEl: null,
    blockEl: null,
  });

  const [isEmpty, setIsEmpty] = useState(true);
  const [wordCount, setWordCount] = useState(0);

  const [openMenu, setOpenMenu] = useState<ActiveMenu>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [clipboardHint, setClipboardHint] = useState<string | null>(null);
  const [tableHover, setTableHover] = useState<{ rows: number; cols: number }>({
    rows: 3,
    cols: 3,
  });

  const [onlineImageBarOpen, setOnlineImageBarOpen] = useState(false);
  const [onlineImageUrl, setOnlineImageUrl] = useState("");
  const [onlineImageAlt, setOnlineImageAlt] = useState("");
  const [onlineImageCaption, setOnlineImageCaption] = useState("");
  const [onlineImageError, setOnlineImageError] = useState("");

  const [videoBarOpen, setVideoBarOpen] = useState(false);
  const [videoUrl, setVideoUrl] = useState("");
  const [videoTitle, setVideoTitle] = useState("");
  const [videoError, setVideoError] = useState("");

  const [imagePickerOpen, setImagePickerOpen] = useState(false);
  const [chartModalOpen, setChartModalOpen] = useState(false);
  const [alsoReadModalOpen, setAlsoReadModalOpen] = useState(false);
  const [cropModalSrc, setCropModalSrc] = useState<string | null>(null);
  const cropTargetImgRef = useRef<HTMLImageElement | null>(null);

  const [selectedImageMeta, setSelectedImageMeta] =
    useState<SelectedImageMeta | null>(null);
  const [activeHeadingTag, setActiveHeadingTag] = useState<string>("p");
  const [activeFontId, setActiveFontId] = useState<string>("default");
  const [activeFontSize, setActiveFontSize] = useState<string>("16px");
  const [activeTextColor, setActiveTextColor] = useState<string>("#111C1B");
  const [activeHighlightColor, setActiveHighlightColor] =
    useState<string>("#FEF08A");
  const [activeAlign, setActiveAlign] = useState<TextAlignMode>("left");
  const [activeFormats, setActiveFormats] = useState<ActiveFormatState>(
    DEFAULT_ACTIVE_FORMATS
  );

  const [linkBarOpen, setLinkBarOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [linkError, setLinkError] = useState("");

  const refreshMetricsFromDom = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const text = (el.textContent ?? "").replace(/\u00a0/g, " ").trim();
    const hasImageOrTable = Boolean(el.querySelector("img, table"));
    setIsEmpty(!text && !hasImageOrTable);
    setWordCount(countDomWords(text));
  }, []);

  const syncBlocksFromDom = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    refreshMetricsFromDom();
    const nextBlocks = htmlToArticleBlocks(el.innerHTML);
    onChangeBlocks(nextBlocks);
  }, [onChangeBlocks, refreshMetricsFromDom]);

  const updateToolbarReadout = useCallback(() => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!el.contains(range.commonAncestorContainer)) return;

    savedRangeRef.current = range.cloneRange();

    let node: Node | null = range.startContainer;
    if (node.nodeType === Node.TEXT_NODE) {
      node = node.parentElement;
    }
    const element = node as HTMLElement | null;
    if (!element) return;

    const block = element.closest<HTMLElement>("h1, h2, h3, h4, p, blockquote, li");
    const tag = block?.tagName.toLowerCase();
    if (tag === "h1" || tag === "h2" || tag === "h3" || tag === "h4") {
      setActiveHeadingTag(tag);
    } else {
      setActiveHeadingTag("p");
    }

    const explicitFontSpan = element.closest<HTMLElement>("span[style*='font-family']");
    const computed = window.getComputedStyle(element);

    if (explicitFontSpan?.style.fontFamily) {
      setActiveFontId(matchFontId(explicitFontSpan.style.fontFamily));
    } else {
      setActiveFontId("default");
    }

    const px = Math.round(parseFloat(computed.fontSize || "16"));
    if (px >= 8 && px <= 72) {
      setActiveFontSize(`${px}px`);
    }

    const blockAlign = (block?.style.textAlign || computed.textAlign || "left").toLowerCase();
    if (
      blockAlign === "center" ||
      blockAlign === "right" ||
      blockAlign === "justify"
    ) {
      setActiveAlign(blockAlign);
    } else {
      setActiveAlign("left");
    }

    const safeCmdState = (cmd: string): boolean => {
      try {
        return Boolean(document.queryCommandState(cmd));
      } catch {
        return false;
      }
    };

    setActiveFormats({
      bold: safeCmdState("bold"),
      italic: safeCmdState("italic"),
      underline: safeCmdState("underline"),
      strike: safeCmdState("strikeThrough"),
      subscript: safeCmdState("subscript"),
      superscript: safeCmdState("superscript"),
      ul: safeCmdState("insertUnorderedList"),
      ol: safeCmdState("insertOrderedList"),
    });
  }, []);

  // Hydrate contentEditable once when entering Copy-Paste mode
  useEffect(() => {
    const el = editorRef.current;
    if (!el || didInitRef.current) return;
    didInitRef.current = true;
    const initialHtml = articleBlocksToHtml(blocks);
    el.innerHTML = initialHtml || "<p><br></p>";
    refreshMetricsFromDom();
  }, [blocks, refreshMetricsFromDom]);

  // Close dropdown menus when clicking outside or pressing Escape
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        toolbarRef.current &&
        !toolbarRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenMenu(null);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, []);

  const readingMinutes = useMemo(
    () => estimateReadingMinutes(wordCount),
    [wordCount]
  );

  function saveCurrentSelection() {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (el.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  }

  function restoreSavedSelection(): Range | null {
    const el = editorRef.current;
    if (!el) return null;
    el.focus();
    const sel = window.getSelection();
    if (!sel) return null;

    if (
      savedRangeRef.current &&
      el.contains(savedRangeRef.current.commonAncestorContainer)
    ) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
      return savedRangeRef.current;
    }

    if (sel.rangeCount > 0 && el.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      return sel.getRangeAt(0);
    }
    return null;
  }

  function toggleMenu(menu: Exclude<ActiveMenu, null>) {
    saveCurrentSelection();
    setContextMenu(null);
    setOpenMenu((prev) => (prev === menu ? null : menu));
  }

  function runCommand(command: string, value?: string) {
    restoreSavedSelection();
    document.execCommand(command, false, value);
    syncBlocksFromDom();
    updateToolbarReadout();
  }

  function applyHeadingStyle(tag: string) {
    setOpenMenu(null);
    const range = restoreSavedSelection();
    const el = editorRef.current;
    document.execCommand("formatBlock", false, `<${tag}>`);

    if (tag === "p" && el && range) {
      const sel = window.getSelection();
      const focusNode = sel?.rangeCount
        ? sel.getRangeAt(0).startContainer
        : range.startContainer;
      const startEl =
        focusNode.nodeType === Node.TEXT_NODE
          ? focusNode.parentElement
          : (focusNode as HTMLElement | null);
      const nestedP = startEl?.closest("p");
      const outerHeading = nestedP?.closest("h1, h2, h3, h4");
      if (
        nestedP &&
        outerHeading &&
        el.contains(outerHeading) &&
        outerHeading !== el
      ) {
        const frag = document.createDocumentFragment();
        while (outerHeading.firstChild) {
          frag.appendChild(outerHeading.firstChild);
        }
        outerHeading.replaceWith(frag);
      }
    }

    setActiveHeadingTag(tag);
    syncBlocksFromDom();
    updateToolbarReadout();
  }

  function applyFontFamily(option: (typeof FONT_FAMILY_OPTIONS)[number]) {
    setOpenMenu(null);
    const range = restoreSavedSelection();
    const el = editorRef.current;
    if (!el || !range) return;

    if (range.collapsed) {
      if (option.id === "default") {
        setActiveFontId("default");
        return;
      }
      const span = document.createElement("span");
      span.style.fontFamily = option.stack;
      span.appendChild(document.createTextNode("\u200B"));
      range.insertNode(span);
      const nextRange = document.createRange();
      nextRange.setStart(span.firstChild!, 1);
      nextRange.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
      setActiveFontId(option.id);
      return;
    }

    document.execCommand("fontName", false, "__klientyora_font__");
    const fontEls = Array.from(
      el.querySelectorAll('font[face="__klientyora_font__"]')
    );
    let lastNode: Node | null = null;

    for (const fontEl of fontEls) {
      for (const nested of Array.from(
        fontEl.querySelectorAll("span[style*='font-family']")
      )) {
        const nestedEl = nested as HTMLElement;
        nestedEl.style.removeProperty("font-family");
        if (!nestedEl.getAttribute("style")?.trim()) {
          unwrapElement(nestedEl);
        }
      }

      if (option.id === "default") {
        const frag = document.createDocumentFragment();
        const children = Array.from(fontEl.childNodes);
        for (const child of children) {
          frag.appendChild(child);
        }
        lastNode = children[children.length - 1] ?? null;
        fontEl.replaceWith(frag);
      } else {
        const span = document.createElement("span");
        span.style.fontFamily = option.stack;
        while (fontEl.firstChild) {
          span.appendChild(fontEl.firstChild);
        }
        fontEl.replaceWith(span);
        lastNode = span;
      }
    }

    if (lastNode) {
      const sel = window.getSelection();
      const nextRange = document.createRange();
      nextRange.selectNodeContents(lastNode);
      sel?.removeAllRanges();
      sel?.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
    }

    setActiveFontId(option.id);
    syncBlocksFromDom();
  }

  function applyFontSize(sizePx: string) {
    setOpenMenu(null);
    const range = restoreSavedSelection();
    const el = editorRef.current;
    if (!el || !range) return;

    if (range.collapsed) {
      const span = document.createElement("span");
      span.style.fontSize = sizePx;
      span.appendChild(document.createTextNode("\u200B"));
      range.insertNode(span);
      const nextRange = document.createRange();
      nextRange.setStart(span.firstChild!, 1);
      nextRange.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
      setActiveFontSize(sizePx);
      return;
    }

    document.execCommand("fontSize", false, "7");
    const fontEls = Array.from(el.querySelectorAll('font[size="7"]'));
    let lastSpan: HTMLSpanElement | null = null;

    for (const fontEl of fontEls) {
      const span = document.createElement("span");
      span.style.fontSize = sizePx;
      for (const nested of Array.from(
        fontEl.querySelectorAll("span[style*='font-size']")
      )) {
        const nestedEl = nested as HTMLElement;
        nestedEl.style.removeProperty("font-size");
        if (!nestedEl.getAttribute("style")?.trim()) {
          unwrapElement(nestedEl);
        }
      }
      while (fontEl.firstChild) {
        span.appendChild(fontEl.firstChild);
      }
      fontEl.replaceWith(span);
      lastSpan = span;
    }

    if (lastSpan) {
      const sel = window.getSelection();
      const nextRange = document.createRange();
      nextRange.selectNodeContents(lastSpan);
      sel?.removeAllRanges();
      sel?.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
    }

    setActiveFontSize(sizePx);
    syncBlocksFromDom();
  }

  function applyTextColor(color: string | null) {
    setOpenMenu(null);
    restoreSavedSelection();
    const el = editorRef.current;
    const targetColor = color || "#111C1B";
    try {
      document.execCommand("styleWithCSS", false, "true");
    } catch {
      // Ignore browsers that disallow styleWithCSS
    }
    document.execCommand("foreColor", false, targetColor);
    try {
      document.execCommand("styleWithCSS", false, "false");
    } catch {
      // Ignore browsers that disallow styleWithCSS
    }
    if (el) {
      for (const fontEl of Array.from(el.querySelectorAll("font[color]"))) {
        const fontColor = fontEl.getAttribute("color");
        const span = document.createElement("span");
        if (fontColor) {
          span.style.color = fontColor;
        }
        while (fontEl.firstChild) {
          span.appendChild(fontEl.firstChild);
        }
        fontEl.replaceWith(span);
      }
    }
    setActiveTextColor(targetColor);
    syncBlocksFromDom();
  }

  function applyHighlightColor(color: string | null) {
    setOpenMenu(null);
    restoreSavedSelection();
    try {
      document.execCommand("styleWithCSS", false, "true");
    } catch {
      // Ignore browsers that disallow styleWithCSS
    }
    if (!color) {
      document.execCommand("hiliteColor", false, "transparent");
      setActiveHighlightColor("transparent");
    } else {
      document.execCommand("hiliteColor", false, color);
      setActiveHighlightColor(color);
    }
    try {
      document.execCommand("styleWithCSS", false, "false");
    } catch {
      // Ignore browsers that disallow styleWithCSS
    }
    syncBlocksFromDom();
  }

  function applyChangeCase(mode: CaseTransformMode) {
    setOpenMenu(null);
    const el = editorRef.current;
    const initialRange = restoreSavedSelection();
    if (!el || !initialRange) return;

    let targetRange = initialRange;

    if (targetRange.collapsed) {
      const container = targetRange.startContainer;
      if (container.nodeType !== Node.TEXT_NODE) return;
      const text = container.textContent ?? "";
      let start = targetRange.startOffset;
      let end = targetRange.startOffset;
      while (start > 0 && /\w/.test(text[start - 1])) start--;
      while (end < text.length && /\w/.test(text[end])) end++;
      if (start === end) return;
      targetRange = document.createRange();
      targetRange.setStart(container, start);
      targetRange.setEnd(container, end);
    }

    const slices: Array<{ node: Text; start: number; end: number }> = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let current = walker.nextNode();
    while (current) {
      const textNode = current as Text;
      if (
        textNode.data.length > 0 &&
        targetRange.intersectsNode(textNode)
      ) {
        const start =
          textNode === targetRange.startContainer ? targetRange.startOffset : 0;
        const end =
          textNode === targetRange.endContainer
            ? targetRange.endOffset
            : textNode.data.length;
        if (end > start) {
          slices.push({ node: textNode, start, end });
        }
      }
      current = walker.nextNode();
    }

    if (slices.length === 0) return;

    for (const slice of slices) {
      const original = slice.node.data.slice(slice.start, slice.end);
      const converted = transformStringCase(original, mode);
      slice.node.replaceData(
        slice.start,
        slice.end - slice.start,
        converted
      );
      slice.end = slice.start + converted.length;
    }

    const sel = window.getSelection();
    const restored = document.createRange();
    const first = slices[0];
    const last = slices[slices.length - 1];
    restored.setStart(first.node, first.start);
    restored.setEnd(last.node, Math.min(last.end, last.node.data.length));
    sel?.removeAllRanges();
    sel?.addRange(restored);
    savedRangeRef.current = restored.cloneRange();
    syncBlocksFromDom();
  }

  function applyListStyle(kind: "ul" | "ol", styleType: string | null) {
    setOpenMenu(null);
    const el = editorRef.current;
    const range = restoreSavedSelection();
    if (!el || !range) return;

    const findListAncestor = () => {
      const sel = window.getSelection();
      const focusNode = sel?.rangeCount
        ? sel.getRangeAt(0).startContainer
        : range.startContainer;
      const startEl =
        focusNode.nodeType === Node.TEXT_NODE
          ? focusNode.parentElement
          : (focusNode as HTMLElement | null);
      return startEl?.closest<HTMLElement>("ul, ol") ?? null;
    };

    const currentList = findListAncestor();
    if (styleType === null) {
      if (currentList && currentList.tagName.toLowerCase() === kind) {
        document.execCommand(
          kind === "ul" ? "insertUnorderedList" : "insertOrderedList"
        );
      }
      syncBlocksFromDom();
      updateToolbarReadout();
      return;
    }

    if (!currentList || currentList.tagName.toLowerCase() !== kind) {
      document.execCommand(
        kind === "ul" ? "insertUnorderedList" : "insertOrderedList"
      );
    }

    const activeList = findListAncestor();
    if (activeList && el.contains(activeList)) {
      activeList.removeAttribute("data-list-preset");
      activeList.style.listStyleType = styleType;
    }

    syncBlocksFromDom();
    updateToolbarReadout();
  }

  function applyMultilevelPreset(preset: MultilevelPreset) {
    setOpenMenu(null);
    const el = editorRef.current;
    const range = restoreSavedSelection();
    if (!el || !range) return;

    const targetTag = preset === "multilevel-bullets" ? "ul" : "ol";
    const getNearestList = () => {
      const sel = window.getSelection();
      const node = sel?.rangeCount
        ? sel.getRangeAt(0).startContainer
        : range.startContainer;
      const startEl =
        node.nodeType === Node.TEXT_NODE
          ? node.parentElement
          : (node as HTMLElement | null);
      return startEl?.closest<HTMLElement>("ul, ol") ?? null;
    };

    let nearestList = getNearestList();
    if (!nearestList || nearestList.tagName.toLowerCase() !== targetTag) {
      document.execCommand(
        targetTag === "ul" ? "insertUnorderedList" : "insertOrderedList"
      );
      nearestList = getNearestList();
    }

    if (nearestList && el.contains(nearestList)) {
      let rootList = nearestList;
      while (rootList.parentElement && el.contains(rootList.parentElement)) {
        const outer = rootList.parentElement.closest<HTMLElement>("ul, ol");
        if (!outer || !el.contains(outer)) break;
        rootList = outer;
      }
      rootList.setAttribute("data-list-preset", preset);
      rootList.style.removeProperty("list-style-type");
      for (const sub of Array.from(rootList.querySelectorAll<HTMLElement>("ul, ol"))) {
        sub.style.removeProperty("list-style-type");
      }
    }

    syncBlocksFromDom();
    updateToolbarReadout();
  }

  function applyIndent(direction: "indent" | "outdent") {
    const el = editorRef.current;
    const range = restoreSavedSelection();
    if (!el || !range) return;

    const focusNode = range.startContainer;
    const startEl =
      focusNode.nodeType === Node.TEXT_NODE
        ? focusNode.parentElement
        : (focusNode as HTMLElement | null);

    // Inside lists, use native list nesting (creates multi-level sublists)
    if (startEl?.closest("li")) {
      document.execCommand(direction);
      syncBlocksFromDom();
      updateToolbarReadout();
      return;
    }

    // Outside lists, step paragraph indentation cleanly via padding-left (avoid fake blockquotes)
    const targetBlocks = collectSelectedBlocks(el, range);
    for (const blk of targetBlocks) {
      const currentPx = parseInt(blk.style.paddingLeft || "0", 10) || 0;
      const nextPx =
        direction === "indent"
          ? Math.min(168, currentPx + 28)
          : Math.max(0, currentPx - 28);
      if (nextPx > 0) {
        blk.style.paddingLeft = `${nextPx}px`;
      } else {
        blk.style.removeProperty("padding-left");
      }
    }

    syncBlocksFromDom();
    updateToolbarReadout();
  }

  function applyTextAlign(align: TextAlignMode) {
    const el = editorRef.current;
    const range = restoreSavedSelection();
    if (!el || !range) return;

    const cmdMap: Record<TextAlignMode, string> = {
      left: "justifyLeft",
      center: "justifyCenter",
      right: "justifyRight",
      justify: "justifyFull",
    };

    document.execCommand(cmdMap[align]);

    const selectedBlocks = collectSelectedBlocks(el, range);
    for (const blk of selectedBlocks) {
      if (align === "left") {
        blk.style.removeProperty("text-align");
      } else {
        blk.style.textAlign = align;
      }
    }

    setActiveAlign(align);
    syncBlocksFromDom();
    updateToolbarReadout();
  }

  function clearSelectionFormatting() {
    setOpenMenu(null);
    const el = editorRef.current;
    const range = restoreSavedSelection();
    if (!el || !range) return;

    document.execCommand("removeFormat");

    // Also strip inline font/color/highlight spans & u/s/sub/sup inside selection
    if (!range.collapsed) {
      for (const inlineEl of Array.from(
        el.querySelectorAll<HTMLElement>("span[style], u, s, strike, del, sub, sup")
      )) {
        try {
          if (!range.intersectsNode(inlineEl)) continue;
        } catch {
          continue;
        }
        const tag = inlineEl.tagName.toUpperCase();
        if (tag === "SPAN") {
          inlineEl.style.removeProperty("color");
          inlineEl.style.removeProperty("background-color");
          inlineEl.style.removeProperty("font-size");
          inlineEl.style.removeProperty("font-family");
          if (!inlineEl.getAttribute("style")?.trim()) {
            unwrapElement(inlineEl);
          }
        } else {
          unwrapElement(inlineEl);
        }
      }
    }

    setActiveFontId("default");
    setActiveFontSize("16px");
    setActiveTextColor("#111C1B");
    syncBlocksFromDom();
    updateToolbarReadout();
  }

  function insertHtmlAtSelection(cleanHtml: string) {
    const el = editorRef.current;
    if (!el || !cleanHtml) return;
    restoreSavedSelection();

    const currentText = (el.textContent ?? "").replace(/\u00a0/g, " ").trim();
    const hasStructural = Boolean(el.querySelector("img, table, ul, ol, pre"));
    if (!currentText && !hasStructural) {
      el.innerHTML = "";
    }

    const inserted = document.execCommand("insertHTML", false, cleanHtml);
    if (!inserted) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        const frag = range.createContextualFragment(cleanHtml);
        range.insertNode(frag);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      } else {
        el.insertAdjacentHTML("beforeend", cleanHtml);
      }
    }

    const lastTag = el.lastElementChild?.tagName.toLowerCase();
    if (
      lastTag &&
      ["figure", "table", "ul", "ol", "blockquote", "pre"].includes(lastTag)
    ) {
      const spacerP = document.createElement("p");
      spacerP.appendChild(document.createElement("br"));
      el.appendChild(spacerP);
    }

    syncBlocksFromDom();
  }

  function extensionForImageMime(mime: string): string {
    const clean = mime.split(";")[0]!.trim().toLowerCase();
    if (clean === "image/jpeg") return "jpg";
    if (clean === "image/webp") return "webp";
    if (clean === "image/avif") return "avif";
    if (clean === "image/gif") return "gif";
    return "png";
  }

  async function uploadAndInsertEditorImage(
    file: File,
    altFallback: string,
    captionFallback = "",
    encodingPreference: "auto" | "lossless" = "auto"
  ) {
    try {
      showClipboardNotice(`Optimizing '${file.name}' to AVIF and uploading...`);
      const created = await uploadMediaFile(file, {
        alt: altFallback,
        caption: captionFallback,
        folder: "articles",
        uploadedBy: "Editorial Studio",
        encodingPreference,
      });
      registerUploadedMedia(created);
      if (
        imagePickerModeRef.current === "replace" &&
        selectedImageRef.current &&
        editorRef.current?.contains(selectedImageRef.current)
      ) {
        selectedImageRef.current.setAttribute("src", created.url);
        selectedImageRef.current.setAttribute("alt", created.alt || altFallback);
        syncBlocksFromDom();
        syncSelectedImageMeta(selectedImageRef.current);
      } else {
        insertImageFigure(created.url, created.alt || altFallback, created.caption || captionFallback);
      }
      imagePickerModeRef.current = "insert";
      showClipboardNotice(`Uploaded AVIF (${created.sizeLabel}, ${created.width}×${created.height}).`);
    } catch (error) {
      showClipboardNotice(
        error instanceof Error ? error.message : "Image upload failed."
      );
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLDivElement>) {
    e.preventDefault();
    const imageFile = Array.from(e.clipboardData.files ?? []).find((f) =>
      f.type.startsWith("image/")
    );
    const htmlData = e.clipboardData.getData("text/html");
    const plainData = e.clipboardData.getData("text/plain");

    if (imageFile && (!htmlData || !htmlData.trim())) {
      const ext = extensionForImageMime(imageFile.type);
      const namedFile = imageFile.name && /\.[A-Za-z0-9]+$/.test(imageFile.name)
        ? imageFile
        : new File([imageFile], `pasted-${Date.now()}.${ext}`, { type: imageFile.type || "image/png" });
      void uploadAndInsertEditorImage(namedFile, "Pasted image");
      return;
    }

    let cleanHtml = "";
    if (htmlData && htmlData.trim()) {
      cleanHtml = sanitizeRichHtml(htmlData);
    }
    if (!cleanHtml && plainData && plainData.trim()) {
      cleanHtml = plainTextToCleanHtml(plainData);
    }
    if (!cleanHtml) return;

    insertHtmlAtSelection(cleanHtml);
  }

  function handleEditorKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Tab") return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const container = sel.getRangeAt(0).startContainer;
    const startEl =
      container.nodeType === Node.TEXT_NODE
        ? container.parentElement
        : (container as HTMLElement | null);

    if (startEl?.closest("li")) {
      e.preventDefault();
      saveCurrentSelection();
      applyIndent(e.shiftKey ? "outdent" : "indent");
    }
  }

  function openLinkBar() {
    setOpenMenu(null);
    setContextMenu(null);
    editingLinkRef.current = null;
    saveCurrentSelection();
    const sel = window.getSelection();
    setLinkLabel(sel ? sel.toString().trim() : "");
    setLinkUrl("");
    setLinkError("");
    setLinkBarOpen((v) => !v);
  }

  function applyLink(e: React.FormEvent) {
    e.preventDefault();
    const url = linkUrl.trim();
    if (!isSafeHref(url)) {
      setLinkError("Enter a valid https://, http://, or / link URL.");
      return;
    }

    const editingLink = editingLinkRef.current;
    if (editingLink && editorRef.current?.contains(editingLink)) {
      editingLink.setAttribute("href", url);
      editingLink.setAttribute("target", "_blank");
      editingLink.setAttribute("rel", "noopener noreferrer");
      if (linkLabel.trim()) {
        editingLink.textContent = linkLabel.trim();
      }
      editingLinkRef.current = null;
      syncBlocksFromDom();
    } else {
      restoreSavedSelection();
      const sel = window.getSelection();
      const label = linkLabel.trim() || sel?.toString().trim() || url;
      const anchor = document.createElement("a");
      anchor.setAttribute("href", url);
      anchor.setAttribute("target", "_blank");
      anchor.setAttribute("rel", "noopener noreferrer");
      anchor.textContent = label;
      insertHtmlAtSelection(anchor.outerHTML);
    }

    setLinkBarOpen(false);
    setLinkUrl("");
    setLinkLabel("");
    setLinkError("");
  }

  function showClipboardNotice(msg: string) {
    if (hintTimerRef.current) {
      window.clearTimeout(hintTimerRef.current);
    }
    setClipboardHint(msg);
    hintTimerRef.current = window.setTimeout(() => {
      setClipboardHint(null);
    }, 4500);
  }

  useEffect(() => {
    return () => {
      if (hintTimerRef.current) {
        window.clearTimeout(hintTimerRef.current);
      }
    };
  }, []);

  function handleEditorContextMenu(e: React.MouseEvent<HTMLDivElement>) {
    const el = editorRef.current;
    if (!el) return;
    e.preventDefault();
    setOpenMenu(null);

    const sel = window.getSelection();
    let activeRange: Range | null = null;
    if (
      sel &&
      sel.rangeCount > 0 &&
      !sel.getRangeAt(0).collapsed &&
      el.contains(sel.getRangeAt(0).commonAncestorContainer)
    ) {
      activeRange = sel.getRangeAt(0).cloneRange();
    } else {
      const docWithCaret = document as Document & {
        caretRangeFromPoint?: (x: number, y: number) => Range | null;
      };
      const pointRange = docWithCaret.caretRangeFromPoint?.(
        e.clientX,
        e.clientY
      );
      if (pointRange && el.contains(pointRange.commonAncestorContainer)) {
        sel?.removeAllRanges();
        sel?.addRange(pointRange);
        activeRange = pointRange.cloneRange();
      } else if (sel && sel.rangeCount > 0 && el.contains(sel.getRangeAt(0).commonAncestorContainer)) {
        activeRange = sel.getRangeAt(0).cloneRange();
      }
    }

    if (activeRange) {
      savedRangeRef.current = activeRange.cloneRange();
    }

    const rawTarget = e.target;
    const targetEl =
      rawTarget instanceof HTMLElement
        ? rawTarget
        : rawTarget instanceof Node
          ? rawTarget.parentElement
          : null;

    const figureEl = targetEl?.closest<HTMLElement>("figure") ?? null;
    let imageEl =
      (targetEl?.closest("img") as HTMLImageElement | null) ??
      (figureEl?.querySelector("img") as HTMLImageElement | null) ??
      null;
    if (!imageEl && activeRange && !activeRange.collapsed) {
      imageEl =
        Array.from(el.querySelectorAll<HTMLImageElement>("img")).find((img) => {
          try {
            return activeRange.intersectsNode(img);
          } catch {
            return false;
          }
        }) ?? null;
    }

    const cellEl = targetEl?.closest<HTMLTableCellElement>("td, th") ?? null;
    const rowEl =
      cellEl?.closest<HTMLTableRowElement>("tr") ??
      targetEl?.closest<HTMLTableRowElement>("tr") ??
      null;
    const tableEl =
      rowEl?.closest<HTMLTableElement>("table") ??
      targetEl?.closest<HTMLTableElement>("table") ??
      null;
    const linkEl = targetEl?.closest<HTMLAnchorElement>("a") ?? null;
    const listEl = targetEl?.closest<HTMLElement>("ul, ol") ?? null;
    const blockEl =
      figureEl ??
      tableEl ??
      targetEl?.closest<HTMLElement>(
        "blockquote, aside, pre, h1, h2, h3, h4, li, p"
      ) ??
      null;

    contextTargetRef.current = {
      range: activeRange,
      imageEl,
      figureEl,
      tableEl,
      cellEl,
      rowEl,
      linkEl,
      listEl,
      blockEl,
    };

    const selectedText = activeRange?.toString() ?? "";
    const hasSelection = Boolean(activeRange && !activeRange.collapsed);

    let tableDimensions: ContextMenuState["tableDimensions"] = undefined;
    if (tableEl) {
      const rows = Array.from(tableEl.rows);
      const colCount = Math.max(0, ...rows.map((r) => r.cells.length));
      tableDimensions = {
        rowIndex: rowEl ? rows.indexOf(rowEl) : 0,
        colIndex: cellEl ? cellEl.cellIndex : 0,
        rowCount: rows.length,
        colCount,
      };
    }

    const blockTag = blockEl?.tagName.toUpperCase() ?? "";
    let blockLabel = "Paragraph";
    if (imageEl) blockLabel = "Image";
    else if (tableEl) blockLabel = "Table";
    else if (blockTag === "BLOCKQUOTE") blockLabel = "Quote";
    else if (blockTag === "ASIDE") blockLabel = "Callout";
    else if (blockTag === "PRE") blockLabel = "Code Block";
    else if (/^H[1-4]$/.test(blockTag)) blockLabel = "Heading";
    else if (blockTag === "LI") blockLabel = "List Item";

    updateToolbarReadout();

    const safeState = (cmd: string) => {
      try {
        return Boolean(document.queryCommandState(cmd));
      } catch {
        return false;
      }
    };

    setContextMenu({
      clientX: e.clientX,
      clientY: e.clientY,
      hasSelection,
      selectedText,
      hasImage: Boolean(imageEl),
      hasTable: Boolean(tableEl),
      tableDimensions,
      hasLink: Boolean(linkEl),
      linkHref: linkEl?.getAttribute("href") ?? undefined,
      hasList: Boolean(listEl),
      hasBlock: Boolean(blockEl && el.contains(blockEl) && blockEl !== el),
      blockLabel,
      activeFormats: {
        bold: safeState("bold"),
        italic: safeState("italic"),
        underline: safeState("underline"),
        strike: safeState("strikeThrough"),
      },
      activeAlign,
    });
  }

  function restoreContextRange(): Range | null {
    const el = editorRef.current;
    if (!el) return null;
    el.focus();
    const sel = window.getSelection();
    const targetRange = contextTargetRef.current.range ?? savedRangeRef.current;
    if (targetRange && el.contains(targetRange.commonAncestorContainer)) {
      sel?.removeAllRanges();
      sel?.addRange(targetRange);
      savedRangeRef.current = targetRange.cloneRange();
      return targetRange;
    }
    return restoreSavedSelection();
  }

  function ensureTargetSelectionRange(): {
    range: Range | null;
    html: string;
    text: string;
    elementTarget: HTMLElement | null;
  } {
    const el = editorRef.current;
    const ctx = contextTargetRef.current;
    const current = restoreContextRange();
    if (current && !current.collapsed) {
      const box = document.createElement("div");
      box.appendChild(current.cloneContents());
      return {
        range: current,
        html: box.innerHTML,
        text: current.toString(),
        elementTarget: null,
      };
    }

    const fallbackNode =
      ctx.figureEl ?? ctx.imageEl ?? ctx.tableEl ?? ctx.blockEl ?? null;
    if (el && fallbackNode && el.contains(fallbackNode)) {
      const range = document.createRange();
      range.selectNode(fallbackNode);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      savedRangeRef.current = range.cloneRange();
      return {
        range,
        html: fallbackNode.outerHTML,
        text: fallbackNode.textContent ?? "",
        elementTarget: fallbackNode,
      };
    }
    return { range: current, html: "", text: "", elementTarget: null };
  }

  function handleContextDeleteSelection() {
    const el = editorRef.current;
    if (!el) return;
    const range = restoreContextRange();
    if (!range || range.collapsed) {
      handleContextDeleteBlock();
      return;
    }
    range.deleteContents();
    range.collapse(true);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    cleanupEmptyEditorDom(el);
    syncBlocksFromDom();
    updateToolbarReadout();
  }

  function handleContextDeleteImage() {
    const el = editorRef.current;
    const { figureEl, imageEl } = contextTargetRef.current;
    const target = figureEl ?? imageEl;
    if (!el || !target || !el.contains(target)) return;
    target.remove();
    cleanupEmptyEditorDom(el);
    syncBlocksFromDom();
    updateToolbarReadout();
  }

  function handleContextDeleteBlock() {
    const el = editorRef.current;
    const { figureEl, tableEl, blockEl } = contextTargetRef.current;
    const target = figureEl ?? tableEl ?? blockEl;
    if (!el || !target || !el.contains(target) || target === el) return;
    target.remove();
    cleanupEmptyEditorDom(el);
    syncBlocksFromDom();
    updateToolbarReadout();
  }

  function handleContextInsertParagraphAfter() {
    const el = editorRef.current;
    const { figureEl, imageEl, tableEl, blockEl } = contextTargetRef.current;
    const anchor = figureEl ?? imageEl ?? tableEl ?? blockEl;
    if (!el || !anchor || !el.contains(anchor)) return;

    const p = document.createElement("p");
    p.appendChild(document.createElement("br"));
    anchor.insertAdjacentElement("afterend", p);

    el.focus();
    const range = document.createRange();
    range.setStart(p, 0);
    range.collapse(true);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    savedRangeRef.current = range.cloneRange();
    syncBlocksFromDom();
    updateToolbarReadout();
  }

  function handleContextImageAlign(align: "left" | "center" | "right") {
    const el = editorRef.current;
    const { figureEl, imageEl } = contextTargetRef.current;
    if (!el || !imageEl || !el.contains(imageEl)) return;

    if (figureEl && el.contains(figureEl)) {
      if (align === "left") {
        figureEl.style.removeProperty("text-align");
      } else {
        figureEl.style.textAlign = align;
      }
    }

    if (align === "center") {
      imageEl.style.display = "block";
      imageEl.style.marginLeft = "auto";
      imageEl.style.marginRight = "auto";
    } else if (align === "right") {
      imageEl.style.display = "block";
      imageEl.style.marginLeft = "auto";
      imageEl.style.marginRight = "";
    } else {
      imageEl.style.removeProperty("display");
      imageEl.style.removeProperty("margin-left");
      imageEl.style.removeProperty("margin-right");
    }

    syncBlocksFromDom();
  }

  function handleContextImageResize(
    width: "320px" | "540px" | "100%" | "auto"
  ) {
    const el = editorRef.current;
    const { imageEl } = contextTargetRef.current;
    if (!el || !imageEl || !el.contains(imageEl)) return;

    if (width === "auto") {
      imageEl.style.removeProperty("width");
    } else {
      imageEl.style.width = width;
    }
    syncBlocksFromDom();
  }

  function handleContextImageEditCaption() {
    const el = editorRef.current;
    const { figureEl, imageEl } = contextTargetRef.current;
    if (!el || !imageEl || !el.contains(imageEl)) return;

    let fig = figureEl;
    if (!fig || !el.contains(fig)) {
      fig = document.createElement("figure");
      imageEl.replaceWith(fig);
      fig.appendChild(imageEl);
      contextTargetRef.current.figureEl = fig;
    }

    let caption = fig.querySelector("figcaption");
    if (!caption) {
      caption = document.createElement("figcaption");
      caption.textContent = "Image caption";
      fig.appendChild(caption);
    }

    el.focus();
    const range = document.createRange();
    range.selectNodeContents(caption);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    savedRangeRef.current = range.cloneRange();
    syncBlocksFromDom();
  }

  function handleContextTableOp(op: TableContextOp) {
    const el = editorRef.current;
    const { tableEl, rowEl, cellEl } = contextTargetRef.current;
    if (!el || !tableEl || !el.contains(tableEl)) return;

    if (op === "deleteTable") {
      tableEl.remove();
      cleanupEmptyEditorDom(el);
      syncBlocksFromDom();
      updateToolbarReadout();
      return;
    }

    const rows = Array.from(tableEl.rows);
    if (rows.length === 0) {
      tableEl.remove();
      cleanupEmptyEditorDom(el);
      syncBlocksFromDom();
      return;
    }

    const targetRow = rowEl && tableEl.contains(rowEl) ? rowEl : rows[0];
    const colIndex = cellEl && tableEl.contains(cellEl) ? cellEl.cellIndex : 0;

    if (op === "rowAbove" || op === "rowBelow") {
      const colCount = Math.max(1, targetRow.cells.length);
      const inThead = targetRow.parentElement?.tagName === "THEAD";
      const newRow = document.createElement("tr");
      const cellTag = inThead && op === "rowAbove" ? "th" : "td";
      for (let i = 0; i < colCount; i++) {
        const cell = document.createElement(cellTag);
        cell.textContent = cellTag === "th" ? `Header ${i + 1}` : "Value";
        newRow.appendChild(cell);
      }

      if (inThead && op === "rowBelow") {
        let tbody = tableEl.tBodies[0];
        if (!tbody) {
          tbody = document.createElement("tbody");
          tableEl.appendChild(tbody);
        }
        tbody.insertBefore(newRow, tbody.firstChild);
      } else {
        targetRow.insertAdjacentElement(
          op === "rowAbove" ? "beforebegin" : "afterend",
          newRow
        );
      }
      syncBlocksFromDom();
      return;
    }

    if (op === "colLeft" || op === "colRight") {
      for (const r of rows) {
        const isHeaderRow = r.parentElement?.tagName === "THEAD";
        const newCell = document.createElement(isHeaderRow ? "th" : "td");
        newCell.textContent = isHeaderRow ? "Column" : "Value";
        const refCell = r.cells[colIndex];
        if (!refCell) {
          r.appendChild(newCell);
        } else if (op === "colLeft") {
          r.insertBefore(newCell, refCell);
        } else {
          r.insertBefore(newCell, refCell.nextSibling);
        }
      }
      syncBlocksFromDom();
      return;
    }

    if (op === "deleteRow") {
      if (rows.length <= 1) {
        tableEl.remove();
      } else {
        targetRow.remove();
      }
      cleanupEmptyEditorDom(el);
      syncBlocksFromDom();
      updateToolbarReadout();
      return;
    }

    if (op === "deleteCol") {
      for (const r of rows) {
        if (r.cells[colIndex]) {
          r.cells[colIndex].remove();
        }
      }
      const anyCellsLeft = Array.from(tableEl.rows).some(
        (r) => r.cells.length > 0
      );
      if (!anyCellsLeft) {
        tableEl.remove();
      }
      cleanupEmptyEditorDom(el);
      syncBlocksFromDom();
      updateToolbarReadout();
    }
  }

  async function writeHtmlToClipboard(html: string, text: string) {
    try {
      if (
        typeof ClipboardItem !== "undefined" &&
        navigator.clipboard &&
        typeof navigator.clipboard.write === "function"
      ) {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([html], { type: "text/html" }),
            "text/plain": new Blob([text], { type: "text/plain" }),
          }),
        ]);
        return;
      }
      await navigator.clipboard?.writeText?.(text);
    } catch {
      // Fallback already covered synchronously via execCommand
    }
  }

  function handleContextCut() {
    const el = editorRef.current;
    if (!el) return;
    const { range, html, text, elementTarget } = ensureTargetSelectionRange();
    if (!range && !elementTarget) return;

    try {
      document.execCommand("copy");
    } catch {
      // Handled by async clipboard API
    }
    if (html || text) {
      void writeHtmlToClipboard(html, text);
    }

    if (elementTarget && el.contains(elementTarget)) {
      elementTarget.remove();
    } else if (range && !range.collapsed) {
      range.deleteContents();
    }
    cleanupEmptyEditorDom(el);
    syncBlocksFromDom();
    updateToolbarReadout();
  }

  function handleContextCopy() {
    const { html, text, elementTarget, range } = ensureTargetSelectionRange();
    if (!range && !elementTarget) return;
    try {
      document.execCommand("copy");
    } catch {
      // Handled by async clipboard API
    }
    if (html || text) {
      void writeHtmlToClipboard(html, text);
    }
  }

  async function handleContextPaste(plainOnly: boolean) {
    restoreContextRange();
    try {
      if (!plainOnly && typeof navigator.clipboard?.read === "function") {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          if (item.types.includes("text/html")) {
            const blob = await item.getType("text/html");
            const rawHtml = await blob.text();
            const clean = sanitizeRichHtml(rawHtml);
            if (clean) {
              restoreContextRange();
              insertHtmlAtSelection(clean);
              return;
            }
          }
          const imgType = item.types.find((t) => t.startsWith("image/"));
          if (imgType) {
            const blob = await item.getType(imgType);
            const ext = extensionForImageMime(imgType);
            const file = new File([blob], `pasted-${Date.now()}.${ext}`, {
              type: imgType,
            });
            restoreContextRange();
            await uploadAndInsertEditorImage(file, "Pasted image");
            return;
          }
          if (item.types.includes("text/plain")) {
            const blob = await item.getType("text/plain");
            const txt = await blob.text();
            const cleanTxt = plainTextToCleanHtml(txt);
            if (cleanTxt) {
              restoreContextRange();
              insertHtmlAtSelection(cleanTxt);
              return;
            }
          }
        }
      }

      if (typeof navigator.clipboard?.readText === "function") {
        const txt = await navigator.clipboard.readText();
        const cleanTxt = plainTextToCleanHtml(txt);
        if (cleanTxt) {
          restoreContextRange();
          insertHtmlAtSelection(cleanTxt);
          return;
        }
      }
    } catch {
      showClipboardNotice(
        plainOnly
          ? "Browser clipboard access blocked — press Ctrl+Shift+V to paste as plain text."
          : "Browser clipboard access blocked — press Ctrl+V to paste at your cursor."
      );
      return;
    }

    showClipboardNotice(
      "Clipboard is empty — copy content first, then press Ctrl+V or right-click Paste."
    );
  }

  function handleContextSelectAll() {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    savedRangeRef.current = range.cloneRange();
    updateToolbarReadout();
  }

  function handleContextLinkOpen() {
    const href = contextTargetRef.current.linkEl?.getAttribute("href") ?? "";
    if (href && isSafeHref(href)) {
      window.open(href, "_blank", "noopener,noreferrer");
    }
  }

  function handleContextLinkEdit() {
    const linkEl = contextTargetRef.current.linkEl;
    if (!linkEl || !editorRef.current?.contains(linkEl)) return;
    editingLinkRef.current = linkEl;
    setLinkUrl(linkEl.getAttribute("href") ?? "");
    setLinkLabel(linkEl.textContent ?? "");
    setLinkError("");
    setLinkBarOpen(true);
  }

  function handleContextLinkRemove() {
    const el = editorRef.current;
    const linkEl = contextTargetRef.current.linkEl;
    if (!el || !linkEl || !el.contains(linkEl)) return;
    unwrapElement(linkEl);
    syncBlocksFromDom();
    updateToolbarReadout();
  }

  function insertCleanTable(rowCount = 3, colCount = 3) {
    setOpenMenu(null);
    const safeRows = Math.max(2, Math.min(10, rowCount));
    const safeCols = Math.max(1, Math.min(8, colCount));
    const headers = Array.from(
      { length: safeCols },
      (_, c) => `<th>Column ${c + 1}</th>`
    ).join("");
    const bodyRows = Array.from({ length: safeRows - 1 }, (_, r) => {
      const cells = Array.from(
        { length: safeCols },
        (_, c) => `<td>Value ${r * safeCols + c + 1}</td>`
      ).join("");
      return `<tr>${cells}</tr>`;
    }).join("");
    const tableHtml = `<table><thead><tr>${headers}</tr></thead><tbody>${bodyRows}</tbody></table><p><br></p>`;
    insertHtmlAtSelection(tableHtml);
  }

  function buildEscapeSafeText(raw: string): string {
    const div = document.createElement("div");
    div.textContent = raw;
    return div.innerHTML;
  }

  function insertImageFigure(src: string, alt = "", caption = "") {
    if (!isSafeImageSrc(src)) return;
    const safeAlt = buildEscapeSafeText(alt.trim() || "Article visual");
    const capHtml = caption.trim()
      ? `<figcaption>${buildEscapeSafeText(caption.trim())}</figcaption>`
      : "";
    const html = `<figure><img src="${buildEscapeSafeText(src)}" alt="${safeAlt}" />${capHtml}</figure><p><br></p>`;
    insertHtmlAtSelection(html);
  }

  function syncSelectedImageMeta(img: HTMLImageElement | null) {
    const editor = editorRef.current;
    const paper = paperRef.current;
    if (!img || !editor || !editor.contains(img)) {
      selectedImageRef.current = null;
      setSelectedImageMeta(null);
      return;
    }

    selectedImageRef.current = img;
    const fig = img.closest<HTMLElement>("figure");
    const captionEl = fig?.querySelector("figcaption");
    const imgRect = img.getBoundingClientRect();
    const paperRect = paper?.getBoundingClientRect();

    const alignAttr = (fig?.style.textAlign || "").toLowerCase();
    let align: "left" | "center" | "right" = "left";
    if (
      alignAttr === "center" ||
      (img.style.marginLeft === "auto" && img.style.marginRight === "auto")
    ) {
      align = "center";
    } else if (alignAttr === "right" || img.style.marginLeft === "auto") {
      align = "right";
    }

    setSelectedImageMeta({
      src: img.getAttribute("src") ?? "",
      alt: img.getAttribute("alt") ?? "",
      caption: captionEl?.textContent ?? "",
      widthPx: Math.round(imgRect.width) || 400,
      align,
      rect: paperRect
        ? {
            left: imgRect.left - paperRect.left,
            top: imgRect.top - paperRect.top,
            width: imgRect.width,
            height: imgRect.height,
          }
        : null,
    });
  }

  useEffect(() => {
    if (!selectedImageMeta) return;
    function refreshOverlay() {
      if (selectedImageRef.current) {
        syncSelectedImageMeta(selectedImageRef.current);
      }
    }
    window.addEventListener("resize", refreshOverlay);
    return () => window.removeEventListener("resize", refreshOverlay);
  }, [selectedImageMeta]);

  useEffect(() => {
    function onPointerMove(e: PointerEvent) {
      const drag = resizeDragRef.current;
      const img = selectedImageRef.current;
      const paper = paperRef.current;
      if (!drag || !img || !paper) return;
      const maxPaperW = Math.max(240, paper.clientWidth - 96);
      const nextWidth = Math.max(
        140,
        Math.min(maxPaperW, Math.round(drag.startWidth + (e.clientX - drag.startX)))
      );
      img.style.width = `${nextWidth}px`;
      syncSelectedImageMeta(img);
    }

    function onPointerUp() {
      if (!resizeDragRef.current) return;
      resizeDragRef.current = null;
      syncBlocksFromDom();
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [syncBlocksFromDom]);

  function handleSelectedImageResize(widthCss: string) {
    const img = selectedImageRef.current;
    if (!img || !editorRef.current?.contains(img)) return;
    if (widthCss === "auto") {
      img.style.removeProperty("width");
    } else {
      img.style.width = widthCss;
    }
    syncBlocksFromDom();
    syncSelectedImageMeta(img);
  }

  function handleSelectedImageAlign(align: "left" | "center" | "right") {
    const img = selectedImageRef.current;
    if (!img || !editorRef.current?.contains(img)) return;
    const fig = img.closest<HTMLElement>("figure");
    if (fig && editorRef.current.contains(fig)) {
      if (align === "left") {
        fig.style.removeProperty("text-align");
      } else {
        fig.style.textAlign = align;
      }
    }
    if (align === "center") {
      img.style.display = "block";
      img.style.marginLeft = "auto";
      img.style.marginRight = "auto";
    } else if (align === "right") {
      img.style.display = "block";
      img.style.marginLeft = "auto";
      img.style.marginRight = "";
    } else {
      img.style.removeProperty("display");
      img.style.removeProperty("margin-left");
      img.style.removeProperty("margin-right");
    }
    syncBlocksFromDom();
    syncSelectedImageMeta(img);
  }

  function handleSelectedImageMetaChange(
    field: "alt" | "caption",
    val: string
  ) {
    const img = selectedImageRef.current;
    const editor = editorRef.current;
    if (!img || !editor?.contains(img)) return;

    if (field === "alt") {
      img.setAttribute("alt", val);
    } else {
      let fig = img.closest<HTMLElement>("figure");
      if (!fig || !editor.contains(fig)) {
        fig = document.createElement("figure");
        img.replaceWith(fig);
        fig.appendChild(img);
      }
      let cap = fig.querySelector("figcaption");
      if (!val.trim()) {
        cap?.remove();
      } else {
        if (!cap) {
          cap = document.createElement("figcaption");
          fig.appendChild(cap);
        }
        cap.textContent = val;
      }
    }
    syncBlocksFromDom();
    syncSelectedImageMeta(img);
  }

  function openCropForImage(img: HTMLImageElement | null) {
    if (!img || !editorRef.current?.contains(img)) return;
    const src = img.getAttribute("src") ?? "";
    if (!src) return;
    cropTargetImgRef.current = img;
    setCropModalSrc(src);
  }

  async function handleApplyCropDataUrl(croppedDataUrl: string) {
    const img = cropTargetImgRef.current;
    if (!img || !editorRef.current?.contains(img)) return;
    try {
      const file = await dataUrlToPngFile(croppedDataUrl, `crop-${Date.now()}.png`);
      const created = await uploadMediaFile(file, {
        alt: img.getAttribute("alt") ?? "Cropped image",
        folder: "articles",
        uploadedBy: "Editorial Studio",
      });
      registerUploadedMedia(created);
      img.setAttribute("src", created.url);
      img.style.removeProperty("width");
      syncBlocksFromDom();
      window.setTimeout(() => {
        syncSelectedImageMeta(img);
      }, 30);
      showClipboardNotice(`Cropped AVIF uploaded (${created.sizeLabel}).`);
    } catch (error) {
      showClipboardNotice(
        error instanceof Error ? error.message : "Could not upload cropped image."
      );
    }
  }

  function handleImageFileUploadChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const baseName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ");
    void uploadAndInsertEditorImage(file, baseName || "Article image");
  }

  function handleInsertOnlinePicture(e: React.FormEvent) {
    e.preventDefault();
    const url = onlineImageUrl.trim();
    if (!isSafeImageSrc(url)) {
      setOnlineImageError(
        "Enter a valid https://, http://, or / image URL."
      );
      return;
    }

    insertImageFigure(url, onlineImageAlt, onlineImageCaption);
    setOnlineImageBarOpen(false);
    setOnlineImageUrl("");
    setOnlineImageAlt("");
    setOnlineImageCaption("");
    setOnlineImageError("");
  }

  async function handleInsertScreenshot() {
    setOpenMenu(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getDisplayMedia !== "function"
    ) {
      showClipboardNotice(
        "Screen capture is not available in this browser — press Win+Shift+S and paste with Ctrl+V."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      await video.play();

      await new Promise((r) => window.setTimeout(r, 150));

      const w = video.videoWidth || 1280;
      const h = video.videoHeight || 720;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(video, 0, 0, w, h);

      for (const track of stream.getTracks()) {
        track.stop();
      }

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/png")
      );
      if (!blob) {
        showClipboardNotice("Could not capture screenshot image.");
        return;
      }
      const filename = `screenshot-${Date.now()}.png`;
      const file = new File([blob], filename, { type: "image/png" });
      await uploadAndInsertEditorImage(file, "Article screenshot", "", "lossless");
    } catch {
      showClipboardNotice(
        "Screenshot capture was cancelled — or press Win+Shift+S and Ctrl+V to paste directly."
      );
    }
  }

  function insertShapeOrSmartArt(
    preset:
      | "callout"
      | "tip"
      | "quote"
      | "code"
      | "smartart-steps"
      | "smartart-compare"
      | "smartart-matrix"
  ) {
    setOpenMenu(null);
    let html = "";
    switch (preset) {
      case "callout":
        html =
          '<aside data-callout="true"><p><strong>Editorial Callout</strong></p><p>Highlight a key insight, benchmark, or policy summary readers should not miss.</p></aside><p><br></p>';
        break;
      case "tip":
        html =
          '<aside data-callout="true"><p><strong>Key Takeaway</strong></p><p>Summarize actionable steps or practical guidance cleanly inside this notice box.</p></aside><p><br></p>';
        break;
      case "quote":
        html =
          "<blockquote>Shared clarity reduces rework across every stage of delivery.<footer>— Editorial Desk</footer></blockquote><p><br></p>";
        break;
      case "code":
        html =
          "<pre><code>// Enter code snippet here</code></pre><p><br></p>";
        break;
      case "smartart-steps":
        html =
          "<table><thead><tr><th>Step 01 · Plan</th><th>Step 02 · Build</th><th>Step 03 · Verify</th></tr></thead><tbody><tr><td>Define scope and audience criteria</td><td>Execute modular components</td><td>Run validation before shipping</td></tr></tbody></table><p><br></p>";
        break;
      case "smartart-compare":
        html =
          "<table><thead><tr><th>Key Advantages</th><th>Important Considerations</th></tr></thead><tbody><tr><td>Faster reader comprehension and visual scan</td><td>Requires consistent editorial review</td></tr><tr><td>Structured data remains easy to update</td><td>Verify source citations remain current</td></tr></tbody></table><p><br></p>";
        break;
      case "smartart-matrix":
        html =
          "<table><thead><tr><th>Focus Area</th><th>Owner</th><th>Target Outcome</th></tr></thead><tbody><tr><td>Architecture</td><td>Engineering</td><td>Zero regressions in production</td></tr><tr><td>Content Quality</td><td>Editorial</td><td>High-clarity long-form accuracy</td></tr></tbody></table><p><br></p>";
        break;
    }
    insertHtmlAtSelection(html);
  }

  function handleInsertVideoCard(e: React.FormEvent) {
    e.preventDefault();
    const url = videoUrl.trim();
    if (!isSafeHref(url)) {
      setVideoError("Enter a valid https:// video URL (YouTube, Vimeo, or MP4).");
      return;
    }
    const label = buildEscapeSafeText(videoTitle.trim() || "Watch Video");
    const safeHref = buildEscapeSafeText(url);
    const html = `<aside data-callout="true"><p><strong>Embedded Video Reference</strong></p><p><a href="${safeHref}" target="_blank" rel="noopener noreferrer">${label}</a></p></aside><p><br></p>`;
    insertHtmlAtSelection(html);
    setVideoBarOpen(false);
    setVideoUrl("");
    setVideoTitle("");
    setVideoError("");
  }

  function clearDocument() {
    const el = editorRef.current;
    if (!el) return;
    setOpenMenu(null);
    selectedImageRef.current = null;
    setSelectedImageMeta(null);
    el.focus();
    el.innerHTML = "<p><br></p>";
    syncBlocksFromDom();
  }

  const activeHeadingLabel =
    HEADING_OPTIONS.find((h) => h.tag === activeHeadingTag)?.label ??
    "Normal text";

  const activeFontLabel =
    FONT_FAMILY_OPTIONS.find((f) => f.id === activeFontId)?.label ?? "Default";

  return (
    <div className="space-y-3">
      {/* Sticky Professional Document Formatting Toolbar */}
      <div
        ref={toolbarRef}
        className="sticky top-[62px] z-20 rounded-[12px] border border-[#1B2D2B] bg-[#1E3533] text-white shadow-sm"
      >
        {/* Top Utility Strip: Mode Switcher (left) · Editor Info & Clear Page (far right) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 px-3.5 py-2">
          {onSwitchToStructured ? (
            <div
              role="group"
              aria-label="Writing mode"
              className="inline-flex items-center rounded-[10px] border border-white/15 bg-[#152524] p-0.5"
            >
              <button
                type="button"
                onClick={onSwitchToStructured}
                aria-pressed={false}
                className="inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1 text-[12.5px] font-semibold text-white/85 hover:text-white transition-colors cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Structured Editor</span>
              </button>
              <button
                type="button"
                aria-pressed={true}
                className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#E8F0FE] px-3 py-1 text-[12.5px] font-semibold text-[#111C1B] shadow-xs cursor-default"
              >
                <FileText className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                <span>Copy-Paste Editor</span>
              </button>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-white/90">
              <FileText className="h-3.5 w-3.5 text-[#F4D078]" aria-hidden="true" />
              <span>Copy-Paste Document</span>
            </span>
          )}

          <div className="flex items-center gap-3 ml-auto">
            <div
              aria-label="Document statistics"
              className="flex items-center gap-2 text-[12.5px] font-medium text-white/85 tabular-nums"
            >
              <span>{wordCount} words</span>
              <span className="text-white/35">·</span>
              <span>{readingMinutes} min read</span>
            </div>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={clearDocument}
              title="Clear entire document page"
              aria-label="Clear Page"
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-white/18 bg-white/10 px-3 text-[12px] font-semibold text-white hover:bg-white/18 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Page</span>
            </button>
          </div>
        </div>

        {/* Row 1 — Text Formatting */}
        <div
          role="toolbar"
          aria-label="Text formatting controls"
          className="flex flex-wrap items-center gap-1 border-b border-white/12 px-3.5 py-2"
        >
          {/* Undo / Redo */}
          <DocToolButton
            icon={Undo2}
            label="Undo"
            compact
            onClick={() => runCommand("undo")}
          />
          <DocToolButton
            icon={Redo2}
            label="Redo"
            compact
            onClick={() => runCommand("redo")}
          />

          <DocDivider />

          {/* Paragraph Style (Normal text, H1, H2, H3, H4) */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleMenu("heading")}
              aria-expanded={openMenu === "heading"}
              aria-label="Heading size"
              title="Paragraph & Heading Style (H1, H2, H3)"
              className="inline-flex h-8 items-center justify-between gap-2 rounded-[7px] border border-white/20 bg-white/10 px-2.5 text-[12.5px] font-semibold text-white hover:bg-white/16 cursor-pointer min-w-[118px]"
            >
              <span className="truncate">{activeHeadingLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-white/80" />
            </button>

            {openMenu === "heading" && (
              <div
                role="menu"
                aria-label="Heading size options"
                className="absolute left-0 top-[calc(100%+6px)] z-30 w-56 rounded-[10px] border border-[#A9BDBB] bg-white p-1.5 text-[#111C1B] shadow-xl"
              >
                {HEADING_OPTIONS.map((opt) => {
                  const isActive = activeHeadingTag === opt.tag;
                  return (
                    <button
                      key={opt.tag}
                      type="button"
                      role="menuitem"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applyHeadingStyle(opt.tag)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-left transition-colors cursor-pointer",
                        isActive
                          ? "bg-[#E8F0FE] text-[#111C1B]"
                          : "hover:bg-[#F1F5F5]"
                      )}
                    >
                      <span className="inline-flex w-7 shrink-0 items-center justify-center font-mono text-[12px] font-bold uppercase text-[#111C1B]">
                        {opt.tag === "p" ? (
                          isActive ? (
                            <Check className="h-3.5 w-3.5 text-[#1D4ED8]" />
                          ) : (
                            <span className="text-[#5B6D6B]">P</span>
                          )
                        ) : (
                          opt.tag.toUpperCase()
                        )}
                      </span>
                      <span className={cn("flex-1", opt.previewClass)}>
                        {opt.label}
                      </span>
                      {isActive && opt.tag !== "p" && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Font Family */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleMenu("fontFamily")}
              aria-expanded={openMenu === "fontFamily"}
              aria-label="Font style"
              title="Font Family"
              className="inline-flex h-8 items-center justify-between gap-2 rounded-[7px] border border-white/20 bg-white/10 px-2.5 text-[12.5px] font-semibold text-white hover:bg-white/16 cursor-pointer min-w-[96px] max-w-[132px]"
            >
              <span className="truncate">{activeFontLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-white/80" />
            </button>

            {openMenu === "fontFamily" && (
              <div
                role="menu"
                aria-label="Font style options"
                className="absolute left-0 top-[calc(100%+6px)] z-30 max-h-72 w-56 overflow-y-auto rounded-[10px] border border-[#A9BDBB] bg-white p-1.5 text-[#111C1B] shadow-xl"
              >
                {FONT_FAMILY_OPTIONS.map((font) => (
                  <button
                    key={font.id}
                    type="button"
                    role="menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyFontFamily(font)}
                    style={
                      font.stack === "inherit"
                        ? undefined
                        : { fontFamily: font.stack }
                    }
                    className={cn(
                      "flex w-full items-center justify-between rounded-[7px] px-3 py-1.5 text-left text-[13.5px] hover:bg-[#EDF3F2] cursor-pointer",
                      activeFontId === font.id &&
                        "bg-[#E8F0FE] font-bold text-[#111C1B]"
                    )}
                  >
                    <span>{font.label}</span>
                    {activeFontId === font.id ? (
                      <Check className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    ) : (
                      <span className="text-[11px] text-[#5B6D6B]">Aa</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Font Size */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleMenu("fontSize")}
              aria-expanded={openMenu === "fontSize"}
              aria-label="Font size"
              title="Font Size"
              className="inline-flex h-8 items-center justify-between gap-1.5 rounded-[7px] border border-white/20 bg-white/10 px-2.5 text-[12.5px] font-semibold text-white hover:bg-white/16 tabular-nums cursor-pointer min-w-[66px]"
            >
              <span>{activeFontSize}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-white/80" />
            </button>

            {openMenu === "fontSize" && (
              <div
                role="menu"
                aria-label="Font size options"
                className="absolute left-0 top-[calc(100%+6px)] z-30 max-h-72 w-36 overflow-y-auto rounded-[10px] border border-[#A9BDBB] bg-white p-1.5 text-[#111C1B] shadow-xl"
              >
                {FONT_SIZE_OPTIONS.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    role="menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyFontSize(sz)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-[7px] px-3 py-1.5 text-[13px] font-medium hover:bg-[#EDF3F2] tabular-nums cursor-pointer",
                      activeFontSize === sz && "bg-[#E8F0FE] font-bold"
                    )}
                  >
                    <span>{sz}</span>
                    {sz === "16px" && (
                      <span className="text-[10.5px] text-[#455655]">
                        Default
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <DocDivider />

          {/* Bold, Italic, Underline, Strikethrough, Subscript, Superscript, Change Case */}
          <DocToolButton
            icon={Bold}
            label="Bold"
            compact
            active={activeFormats.bold}
            onClick={() => runCommand("bold")}
          />
          <DocToolButton
            icon={Italic}
            label="Italic"
            compact
            active={activeFormats.italic}
            onClick={() => runCommand("italic")}
          />
          <DocToolButton
            icon={Underline}
            label="Underline"
            compact
            active={activeFormats.underline}
            onClick={() => runCommand("underline")}
          />
          <DocToolButton
            icon={Strikethrough}
            label="Strikethrough"
            compact
            active={activeFormats.strike}
            onClick={() => runCommand("strikeThrough")}
          />
          <DocToolButton
            icon={Subscript}
            label="Subscript"
            compact
            active={activeFormats.subscript}
            onClick={() => runCommand("subscript")}
          />
          <DocToolButton
            icon={Superscript}
            label="Superscript"
            compact
            active={activeFormats.superscript}
            onClick={() => runCommand("superscript")}
          />

          {/* Change Case (Aa) */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleMenu("changeCase")}
              aria-expanded={openMenu === "changeCase"}
              aria-label="Change case"
              title="Change Case"
              className="inline-flex h-8 items-center gap-1 rounded-[7px] px-2 text-[12.5px] font-bold text-white hover:bg-white/15 cursor-pointer"
            >
              <span className="tracking-tight text-[13px]">Aa</span>
              <ChevronDown className="h-3 w-3 text-white/80" />
            </button>

            {openMenu === "changeCase" && (
              <div
                role="menu"
                aria-label="Change case options"
                className="absolute left-0 top-[calc(100%+6px)] z-30 w-48 rounded-[10px] border border-[#A9BDBB] bg-white py-1.5 px-1.5 text-[#111C1B] shadow-xl"
              >
                {CASE_OPTIONS.map((opt) => (
                  <button
                    key={opt.mode}
                    type="button"
                    role="menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyChangeCase(opt.mode)}
                    className="block w-full rounded-[6px] px-3 py-1.5 text-left text-[13.5px] font-medium text-[#111C1B] hover:bg-[#EDF3F2] cursor-pointer"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <DocDivider />

          {/* Text Color & Highlight Color */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleMenu("textColor")}
              aria-expanded={openMenu === "textColor"}
              aria-label="Text color"
              title="Text Color"
              className="inline-flex h-8 items-center gap-1 rounded-[7px] px-2 text-[12px] font-semibold text-white hover:bg-white/15 cursor-pointer"
            >
              <span className="flex flex-col items-center leading-none">
                <Baseline className="h-3.5 w-3.5" aria-hidden="true" />
                <span
                  className="mt-0.5 h-[3px] w-4 rounded-full border border-white/40"
                  style={{ backgroundColor: activeTextColor }}
                />
              </span>
              <ChevronDown className="h-3 w-3 text-white/80" />
            </button>

            {openMenu === "textColor" && (
              <div
                role="dialog"
                aria-label="Text color palette"
                className="absolute left-0 top-[calc(100%+6px)] z-30 w-56 rounded-[10px] border border-[#A9BDBB] bg-white p-3 text-[#111C1B] shadow-xl space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-[#111C1B]">
                    Text Color
                  </span>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyTextColor(null)}
                    className="text-[11.5px] font-semibold text-[#3D5251] hover:underline cursor-pointer"
                  >
                    Default
                  </button>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {TEXT_COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.color}
                      type="button"
                      title={swatch.label}
                      aria-label={`Text color ${swatch.label}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applyTextColor(swatch.color)}
                      className={cn(
                        "h-7 w-7 rounded-full border transition-transform hover:scale-110 cursor-pointer",
                        activeTextColor === swatch.color
                          ? "border-[#111C1B] ring-2 ring-[#3D5251]"
                          : "border-[#CBD8D6]"
                      )}
                      style={{ backgroundColor: swatch.color }}
                    />
                  ))}
                </div>
                <label className="flex items-center justify-between border-t border-[#E4ECEB] pt-2 text-[12px] font-semibold text-[#374847] cursor-pointer">
                  <span>Custom color</span>
                  <input
                    type="color"
                    value={activeTextColor}
                    onFocus={saveCurrentSelection}
                    onChange={(e) => applyTextColor(e.target.value)}
                    className="h-6 w-9 cursor-pointer rounded border border-[#A9BDBB] bg-white"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleMenu("highlight")}
              aria-expanded={openMenu === "highlight"}
              aria-label="Text highlight color"
              title="Highlight Color"
              className="inline-flex h-8 items-center gap-1 rounded-[7px] px-2 text-[12px] font-semibold text-white hover:bg-white/15 cursor-pointer"
            >
              <span className="flex flex-col items-center leading-none">
                <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
                <span
                  className="mt-0.5 h-[3px] w-4 rounded-full border border-white/40"
                  style={{
                    backgroundColor:
                      activeHighlightColor === "transparent"
                        ? "rgba(255,255,255,0.25)"
                        : activeHighlightColor,
                  }}
                />
              </span>
              <ChevronDown className="h-3 w-3 text-white/80" />
            </button>

            {openMenu === "highlight" && (
              <div
                role="dialog"
                aria-label="Text highlight palette"
                className="absolute left-0 top-[calc(100%+6px)] z-30 w-56 rounded-[10px] border border-[#A9BDBB] bg-white p-3 text-[#111C1B] shadow-xl space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-[#111C1B]">
                    Highlight Color
                  </span>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyHighlightColor(null)}
                    className="text-[11.5px] font-semibold text-[#3D5251] hover:underline cursor-pointer"
                  >
                    None
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {HIGHLIGHT_COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.color}
                      type="button"
                      title={swatch.label}
                      aria-label={`Highlight ${swatch.label}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applyHighlightColor(swatch.color)}
                      className={cn(
                        "h-7 w-9 rounded-[6px] border transition-transform hover:scale-105 cursor-pointer",
                        activeHighlightColor === swatch.color
                          ? "border-[#111C1B] ring-2 ring-[#3D5251]"
                          : "border-[#CBD8D6]"
                      )}
                      style={{ backgroundColor: swatch.color }}
                    />
                  ))}
                </div>
                <label className="flex items-center justify-between border-t border-[#E4ECEB] pt-2 text-[12px] font-semibold text-[#374847] cursor-pointer">
                  <span>Custom highlight</span>
                  <input
                    type="color"
                    value={
                      activeHighlightColor === "transparent"
                        ? "#FEF08A"
                        : activeHighlightColor
                    }
                    onFocus={saveCurrentSelection}
                    onChange={(e) => applyHighlightColor(e.target.value)}
                    className="h-6 w-9 cursor-pointer rounded border border-[#A9BDBB] bg-white"
                  />
                </label>
              </div>
            )}
          </div>

          <DocDivider />

          {/* Clear Formatting */}
          <DocToolButton
            icon={Eraser}
            label="Clear formatting"
            compact
            onClick={clearSelectionFormatting}
          />
        </div>

        {/* Row 2 — Paragraph & Insert */}
        <div
          role="toolbar"
          aria-label="Paragraph and insert controls"
          className="flex flex-wrap items-center gap-1 px-3.5 py-2"
        >
          {/* Bulleted List */}
          <div className="relative flex items-center">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runCommand("insertUnorderedList")}
              title="Bulleted list"
              aria-label="Bullets"
              className={cn(
                "inline-flex h-8 items-center justify-center rounded-l-[7px] px-2 transition-colors cursor-pointer",
                activeFormats.ul
                  ? "bg-white/20 text-[#F4D078]"
                  : "text-white hover:bg-white/12"
              )}
            >
              <List className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleMenu("bulletStyle")}
              aria-expanded={openMenu === "bulletStyle"}
              aria-label="Bullet library"
              title="Bullet style library"
              className="inline-flex h-8 items-center rounded-r-[7px] border-l border-white/12 px-1 text-white/80 hover:bg-white/12 hover:text-white cursor-pointer"
            >
              <ChevronDown className="h-3 w-3" />
            </button>

            {openMenu === "bulletStyle" && (
              <div
                role="menu"
                aria-label="Bullet style options"
                className="absolute left-0 top-[calc(100%+6px)] z-30 w-48 rounded-[10px] border border-[#A9BDBB] bg-white p-1.5 text-[#111C1B] shadow-xl"
              >
                <p className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#455655]">
                  Bullet Library
                </p>
                {BULLET_STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.type}
                    type="button"
                    role="menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyListStyle("ul", opt.type)}
                    className="flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-1.5 text-left text-[13px] font-medium hover:bg-[#EDF3F2] cursor-pointer"
                  >
                    <span className="inline-flex w-5 justify-center text-[16px] leading-none text-[#243332]">
                      {opt.symbol}
                    </span>
                    <span>{opt.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  role="menuitem"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyListStyle("ul", null)}
                  className="mt-1 flex w-full items-center rounded-[7px] border-t border-[#E4ECEB] px-2.5 pt-2 pb-1 text-left text-[12.5px] font-semibold text-[#374847] hover:bg-[#EDF3F2] cursor-pointer"
                >
                  None (Remove Bullets)
                </button>
              </div>
            )}
          </div>

          {/* Numbered List */}
          <div className="relative flex items-center">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runCommand("insertOrderedList")}
              title="Numbered list"
              aria-label="Numbered list"
              className={cn(
                "inline-flex h-8 items-center justify-center rounded-l-[7px] px-2 transition-colors cursor-pointer",
                activeFormats.ol
                  ? "bg-white/20 text-[#F4D078]"
                  : "text-white hover:bg-white/12"
              )}
            >
              <ListOrdered className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleMenu("numberedStyle")}
              aria-expanded={openMenu === "numberedStyle"}
              aria-label="Numbering library"
              title="Numbering style library"
              className="inline-flex h-8 items-center rounded-r-[7px] border-l border-white/12 px-1 text-white/80 hover:bg-white/12 hover:text-white cursor-pointer"
            >
              <ChevronDown className="h-3 w-3" />
            </button>

            {openMenu === "numberedStyle" && (
              <div
                role="menu"
                aria-label="Numbered list options"
                className="absolute left-0 top-[calc(100%+6px)] z-30 w-56 rounded-[10px] border border-[#A9BDBB] bg-white p-1.5 text-[#111C1B] shadow-xl"
              >
                <p className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#455655]">
                  Numbering Library
                </p>
                {NUMBERED_STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.type}
                    type="button"
                    role="menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyListStyle("ol", opt.type)}
                    className="flex w-full items-center justify-between gap-2 rounded-[7px] px-2.5 py-1.5 text-left text-[13px] font-medium hover:bg-[#EDF3F2] cursor-pointer"
                  >
                    <span>{opt.label}</span>
                    <span className="font-mono text-[11px] text-[#3D5251]">
                      {opt.preview}
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  role="menuitem"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyListStyle("ol", null)}
                  className="mt-1 flex w-full items-center rounded-[7px] border-t border-[#E4ECEB] px-2.5 pt-2 pb-1 text-left text-[12.5px] font-semibold text-[#374847] hover:bg-[#EDF3F2] cursor-pointer"
                >
                  None (Remove Numbering)
                </button>
              </div>
            )}
          </div>

          {/* Multilevel List */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleMenu("multilevelStyle")}
              aria-expanded={openMenu === "multilevelStyle"}
              aria-label="Multilevel list"
              title="Multilevel list (Use Tab / Shift+Tab for levels)"
              className="inline-flex h-8 items-center gap-1 rounded-[7px] px-2 text-white hover:bg-white/12 cursor-pointer"
            >
              <ListTree className="h-4 w-4" aria-hidden="true" />
              <ChevronDown className="h-3 w-3 text-white/80" />
            </button>

            {openMenu === "multilevelStyle" && (
              <div
                role="menu"
                aria-label="Multilevel list options"
                className="absolute left-0 top-[calc(100%+6px)] z-30 w-64 rounded-[10px] border border-[#A9BDBB] bg-white p-1.5 text-[#111C1B] shadow-xl"
              >
                <p className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#455655]">
                  Multilevel List Library
                </p>
                {MULTILEVEL_OPTIONS.map((opt) => (
                  <button
                    key={opt.preset}
                    type="button"
                    role="menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyMultilevelPreset(opt.preset)}
                    className="flex w-full flex-col rounded-[7px] px-2.5 py-1.5 text-left hover:bg-[#EDF3F2] cursor-pointer"
                  >
                    <span className="text-[13px] font-semibold text-[#111C1B]">
                      {opt.label}
                    </span>
                    <span className="font-mono text-[11.5px] text-[#3D5251]">
                      {opt.preview}
                    </span>
                  </button>
                ))}
                <div className="mt-1 flex items-center gap-1 border-t border-[#E4ECEB] pt-1.5">
                  <button
                    type="button"
                    role="menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setOpenMenu(null);
                      applyIndent("indent");
                    }}
                    className="flex-1 rounded-[6px] px-2 py-1 text-center text-[12px] font-semibold text-[#243332] hover:bg-[#EDF3F2] cursor-pointer"
                  >
                    Sub-level (Tab)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setOpenMenu(null);
                      applyIndent("outdent");
                    }}
                    className="flex-1 rounded-[6px] px-2 py-1 text-center text-[12px] font-semibold text-[#243332] hover:bg-[#EDF3F2] cursor-pointer"
                  >
                    Promote (Shift+Tab)
                  </button>
                </div>
              </div>
            )}
          </div>

          <DocDivider />

          {/* Decrease / Increase Indent */}
          <DocToolButton
            icon={IndentDecrease}
            label="Decrease indent"
            compact
            onClick={() => applyIndent("outdent")}
          />
          <DocToolButton
            icon={IndentIncrease}
            label="Increase indent"
            compact
            onClick={() => applyIndent("indent")}
          />

          <DocDivider />

          {/* Paragraph Alignment: Left, Center, Right, Justify */}
          <DocToolButton
            icon={AlignLeft}
            label="Align left"
            compact
            active={activeAlign === "left"}
            onClick={() => applyTextAlign("left")}
          />
          <DocToolButton
            icon={AlignCenter}
            label="Align center"
            compact
            active={activeAlign === "center"}
            onClick={() => applyTextAlign("center")}
          />
          <DocToolButton
            icon={AlignRight}
            label="Align right"
            compact
            active={activeAlign === "right"}
            onClick={() => applyTextAlign("right")}
          />
          <DocToolButton
            icon={AlignJustify}
            label="Justify"
            compact
            active={activeAlign === "justify"}
            onClick={() => applyTextAlign("justify")}
          />

          <DocDivider />

          {/* Insert Link, Quote, Table Grid, Insert Menu */}
          <DocToolButton
            icon={Link2}
            label="Insert link"
            compact
            onClick={openLinkBar}
          />
          <DocToolButton
            icon={Quote}
            label="Blockquote"
            compact
            onClick={() => runCommand("formatBlock", "<blockquote>")}
          />

          {/* Interactive Table Grid Dropdown */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleMenu("tableGrid")}
              aria-expanded={openMenu === "tableGrid"}
              aria-label="Table"
              title="Insert table"
              className="inline-flex h-8 items-center gap-1 rounded-[7px] px-2 text-white hover:bg-white/12 cursor-pointer"
            >
              <Table2 className="h-4 w-4" aria-hidden="true" />
              <ChevronDown className="h-3 w-3 text-white/80" />
            </button>

            {openMenu === "tableGrid" && (
              <div
                role="menu"
                aria-label="Insert table grid"
                className="absolute left-0 top-[calc(100%+6px)] z-30 w-56 rounded-[10px] border border-[#A9BDBB] bg-white p-2.5 text-[#111C1B] shadow-xl space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-bold text-[#111C1B]">
                    Insert Table
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#3D5251]">
                    {tableHover.rows} × {tableHover.cols}
                  </span>
                </div>
                <div className="grid grid-cols-8 gap-1">
                  {Array.from({ length: 6 * 8 }, (_, idx) => {
                    const r = Math.floor(idx / 8) + 1;
                    const c = (idx % 8) + 1;
                    const active = r <= tableHover.rows && c <= tableHover.cols;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setTableHover({ rows: r, cols: c })}
                        onClick={() => insertCleanTable(r, c)}
                        aria-label={`Insert ${r} by ${c} table`}
                        className={cn(
                          "h-4 w-4 rounded-[2px] border transition-colors cursor-pointer",
                          active
                            ? "border-[#314342] bg-[#314342]/20"
                            : "border-[#CBD8D6] bg-white hover:border-[#314342]"
                        )}
                      />
                    );
                  })}
                </div>
                <div className="border-t border-[#E4ECEB] pt-1.5 space-y-1">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insertCleanTable(3, 3)}
                    className="block w-full rounded-[6px] px-2 py-1 text-left text-[12px] font-semibold text-[#243332] hover:bg-[#EDF3F2] cursor-pointer"
                  >
                    Quick 3 × 3 Editorial Table
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insertShapeOrSmartArt("smartart-compare")}
                    className="block w-full rounded-[6px] px-2 py-1 text-left text-[12px] font-semibold text-[#243332] hover:bg-[#EDF3F2] cursor-pointer"
                  >
                    2-Column Comparison Table
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Unified Insert Menu (Pictures, Media Library, Video, Code, Shapes, SmartArt, Chart, Screenshot) */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleMenu("insert")}
              aria-expanded={openMenu === "insert"}
              aria-label="Insert illustrations and media"
              title="Insert images, video links, code blocks, charts, shapes & screenshots"
              className="inline-flex h-8 items-center gap-1.5 rounded-[7px] border border-[#F4D078]/55 bg-[#152524] px-3 text-[12.5px] font-semibold text-white hover:bg-[#0F1B1A] cursor-pointer"
            >
              <ImagePlus className="h-4 w-4 text-[#F4D078]" aria-hidden="true" />
              <span>Insert</span>
              <ChevronDown className="h-3 w-3 text-white/80" />
            </button>

            {openMenu === "insert" && (
              <div
                role="menu"
                aria-label="Insert menu options"
                className="absolute right-0 sm:left-0 sm:right-auto top-[calc(100%+6px)] z-30 w-72 rounded-[10px] border border-[#A9BDBB] bg-white p-2 text-[#111C1B] shadow-xl space-y-2"
              >
                <div>
                  <p className="px-2 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-[#455655]">
                    Pictures &amp; Media
                  </p>
                  <button
                    type="button"
                    role="menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setOpenMenu(null);
                      imagePickerModeRef.current = "insert";
                      saveCurrentSelection();
                      imageUploadInputRef.current?.click();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-1.5 text-left text-[13px] font-medium hover:bg-[#EDF3F2] cursor-pointer"
                  >
                    <Upload className="h-4 w-4 text-[#3D5251]" />
                    <div>
                      <span className="block font-semibold">Pictures (Upload)</span>
                      <span className="block text-[11px] text-[#5B6D6B]">
                        PNG, JPG, WebP from your computer
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setOpenMenu(null);
                      imagePickerModeRef.current = "insert";
                      saveCurrentSelection();
                      setImagePickerOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-1.5 text-left text-[13px] font-medium hover:bg-[#EDF3F2] cursor-pointer"
                  >
                    <ImagePlus className="h-4 w-4 text-[#3D5251]" />
                    <div>
                      <span className="block font-semibold">Media Library</span>
                      <span className="block text-[11px] text-[#5B6D6B]">
                        Choose from Klientyora verified images
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setOpenMenu(null);
                      saveCurrentSelection();
                      setLinkBarOpen(false);
                      setVideoBarOpen(false);
                      setOnlineImageError("");
                      setOnlineImageBarOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-1.5 text-left text-[13px] font-medium hover:bg-[#EDF3F2] cursor-pointer"
                  >
                    <Globe className="h-4 w-4 text-[#3D5251]" />
                    <div>
                      <span className="block font-semibold">Online Pictures</span>
                      <span className="block text-[11px] text-[#5B6D6B]">
                        Insert image by direct URL with alt &amp; caption
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setOpenMenu(null);
                      saveCurrentSelection();
                      setLinkBarOpen(false);
                      setOnlineImageBarOpen(false);
                      setVideoError("");
                      setVideoBarOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-1.5 text-left text-[13px] font-medium hover:bg-[#EDF3F2] cursor-pointer"
                  >
                    <Video className="h-4 w-4 text-[#3D5251]" />
                    <div>
                      <span className="block font-semibold">Video Reference</span>
                      <span className="block text-[11px] text-[#5B6D6B]">
                        Insert clickable video card from URL
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => void handleInsertScreenshot()}
                    className="flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-1.5 text-left text-[13px] font-medium hover:bg-[#EDF3F2] cursor-pointer"
                  >
                    <Camera className="h-4 w-4 text-[#3D5251]" />
                    <div>
                      <span className="block font-semibold">Screenshot</span>
                      <span className="block text-[11px] text-[#5B6D6B]">
                        Capture a window, tab, or screen area
                      </span>
                    </div>
                  </button>
                </div>

                <div className="border-t border-[#E4ECEB] pt-2">
                  <p className="px-2 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-[#455655]">
                    Code, Shapes, SmartArt &amp; Charts
                  </p>
                  <div className="grid grid-cols-2 gap-1 px-1">
                    <button
                      type="button"
                      role="menuitem"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => insertShapeOrSmartArt("code")}
                      className="flex items-center gap-1.5 rounded-[6px] border border-[#CBD8D6] bg-[#F8FAFA] px-2 py-1.5 text-left text-[11.5px] font-semibold text-[#111C1B] hover:bg-[#E4ECEB] cursor-pointer"
                    >
                      <Code className="h-3.5 w-3.5 text-[#3D5251] shrink-0" />
                      <span>Code Block</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => insertShapeOrSmartArt("callout")}
                      className="flex items-center gap-1.5 rounded-[6px] border border-[#CBD8D6] bg-[#F8FAFA] px-2 py-1.5 text-left text-[11.5px] font-semibold text-[#111C1B] hover:bg-[#E4ECEB] cursor-pointer"
                    >
                      <Shapes className="h-3.5 w-3.5 text-[#3D5251] shrink-0" />
                      <span>Callout Box</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => insertShapeOrSmartArt("tip")}
                      className="flex items-center gap-1.5 rounded-[6px] border border-[#CBD8D6] bg-[#F8FAFA] px-2 py-1.5 text-left text-[11.5px] font-semibold text-[#111C1B] hover:bg-[#E4ECEB] cursor-pointer"
                    >
                      <Shapes className="h-3.5 w-3.5 text-[#D49E35] shrink-0" />
                      <span>Key Tip Card</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => insertShapeOrSmartArt("smartart-steps")}
                      className="flex items-center gap-1.5 rounded-[6px] border border-[#CBD8D6] bg-[#F8FAFA] px-2 py-1.5 text-left text-[11.5px] font-semibold text-[#111C1B] hover:bg-[#E4ECEB] cursor-pointer"
                    >
                      <Workflow className="h-3.5 w-3.5 text-[#3D5251] shrink-0" />
                      <span>Process Flow</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => insertShapeOrSmartArt("smartart-matrix")}
                      className="col-span-2 flex items-center gap-1.5 rounded-[6px] border border-[#CBD8D6] bg-[#F8FAFA] px-2 py-1.5 text-left text-[11.5px] font-semibold text-[#111C1B] hover:bg-[#E4ECEB] cursor-pointer"
                    >
                      <Workflow className="h-3.5 w-3.5 text-[#3D5251] shrink-0" />
                      <span>Strategy Matrix Grid</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setOpenMenu(null);
                      saveCurrentSelection();
                      setChartModalOpen(true);
                    }}
                    className="mt-1.5 flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-1.5 text-left text-[13px] font-medium hover:bg-[#EDF3F2] cursor-pointer"
                  >
                    <ChartColumnIncreasing className="h-4 w-4 text-[#3D5251]" />
                    <div>
                      <span className="block font-semibold">Chart</span>
                      <span className="block text-[11px] text-[#5B6D6B]">
                        Build a custom Bar or Column data chart
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setOpenMenu(null);
                      saveCurrentSelection();
                      setAlsoReadModalOpen(true);
                    }}
                    className="mt-1 flex w-full items-center gap-2.5 rounded-[7px] border border-[#B91C1C]/20 bg-[#FEF2F2]/60 px-2.5 py-1.5 text-left text-[13px] font-medium hover:bg-[#FEE2E2]/70 cursor-pointer"
                  >
                    <Newspaper className="h-4 w-4 text-[#B91C1C] shrink-0" />
                    <div>
                      <span className="block font-bold text-[#111C1B]">
                        Also Read · Section Cut
                      </span>
                      <span className="block text-[11px] text-[#455655]">
                        Split section &amp; insert ALSO READ link bar
                      </span>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setOpenMenu(null);
              saveCurrentSelection();
              setAlsoReadModalOpen(true);
            }}
            title="Insert ALSO READ section divider"
            aria-label="Insert Also Read"
            className="inline-flex h-8 items-center gap-1.5 rounded-[7px] border border-white/20 bg-[#152524] px-2.5 text-[12.5px] font-semibold text-white hover:bg-[#0F1B1A] transition-colors cursor-pointer"
          >
            <Newspaper className="h-3.5 w-3.5 text-[#FCA5A5]" aria-hidden="true" />
            <span>Also Read</span>
          </button>

          <input
            ref={imageUploadInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.avif,.gif,image/jpeg,image/png,image/webp,image/avif,image/gif"
            onChange={handleImageFileUploadChange}
            className="hidden"
          />
        </div>

        {/* Inline Video Reference Bar */}
        {videoBarOpen && (
          <form
            onSubmit={handleInsertVideoCard}
            className="mx-3.5 mb-2 flex flex-wrap items-center gap-2 rounded-[8px] border border-white/15 bg-[#152524] p-2.5"
          >
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => {
                setVideoUrl(e.target.value);
                setVideoError("");
              }}
              placeholder="https://youtube.com/watch?v=... or https://vimeo.com/..."
              aria-label="Video URL"
              className="h-8.5 min-w-[230px] flex-1 rounded-[6px] border border-[#5B6D6B] bg-white px-2.5 font-mono text-[12.5px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
            />
            <input
              type="text"
              value={videoTitle}
              onChange={(e) => setVideoTitle(e.target.value)}
              placeholder="Video title (optional)"
              aria-label="Video title"
              className="h-8.5 min-w-[160px] flex-1 rounded-[6px] border border-[#5B6D6B] bg-white px-2.5 text-[12.5px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
            />
            <button
              type="submit"
              className="h-8.5 rounded-[6px] bg-[#D49E35] px-3 text-[12px] font-bold text-[#111C1B] hover:bg-[#C38E26] cursor-pointer"
            >
              Insert Video Link
            </button>
            <button
              type="button"
              onClick={() => setVideoBarOpen(false)}
              aria-label="Cancel video"
              className="rounded p-1 text-white/80 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            {videoError && (
              <p className="w-full text-[12px] font-semibold text-[#FCA5A5]">
                {videoError}
              </p>
            )}
          </form>
        )}

        {/* Inline Online Picture Bar */}
        {onlineImageBarOpen && (
          <form
            onSubmit={handleInsertOnlinePicture}
            className="mx-3.5 mb-2 flex flex-wrap items-center gap-2 rounded-[8px] border border-white/15 bg-[#152524] p-2.5"
          >
            <input
              type="text"
              value={onlineImageUrl}
              onChange={(e) => {
                setOnlineImageUrl(e.target.value);
                setOnlineImageError("");
              }}
              placeholder="https://example.com/photo.jpg or /images/articles/..."
              aria-label="Online image URL"
              className="h-8.5 min-w-[230px] flex-1 rounded-[6px] border border-[#5B6D6B] bg-white px-2.5 font-mono text-[12.5px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
            />
            <input
              type="text"
              value={onlineImageAlt}
              onChange={(e) => setOnlineImageAlt(e.target.value)}
              placeholder="Alt text"
              aria-label="Image alt text"
              className="h-8.5 min-w-[140px] rounded-[6px] border border-[#5B6D6B] bg-white px-2.5 text-[12.5px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
            />
            <input
              type="text"
              value={onlineImageCaption}
              onChange={(e) => setOnlineImageCaption(e.target.value)}
              placeholder="Caption (optional)"
              aria-label="Image caption"
              className="h-8.5 min-w-[150px] rounded-[6px] border border-[#5B6D6B] bg-white px-2.5 text-[12.5px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
            />
            <button
              type="submit"
              className="h-8.5 rounded-[6px] bg-[#D49E35] px-3 text-[12px] font-bold text-[#111C1B] hover:bg-[#C38E26] cursor-pointer"
            >
              Insert Picture
            </button>
            <button
              type="button"
              onClick={() => setOnlineImageBarOpen(false)}
              aria-label="Cancel online image"
              className="rounded p-1 text-white/80 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            {onlineImageError && (
              <p className="w-full text-[12px] font-semibold text-[#FCA5A5]">
                {onlineImageError}
              </p>
            )}
          </form>
        )}

        {/* Inline Insert Link Bar */}
        {linkBarOpen && (
          <form
            onSubmit={applyLink}
            className="mx-3.5 mb-2 flex flex-wrap items-center gap-2 rounded-[8px] border border-white/15 bg-[#152524] p-2.5"
          >
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => {
                setLinkUrl(e.target.value);
                setLinkError("");
              }}
              placeholder="https://example.com/reference"
              aria-label="Link URL"
              className="h-8.5 min-w-[220px] flex-1 rounded-[6px] border border-[#5B6D6B] bg-white px-2.5 font-mono text-[12.5px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
            />
            <input
              type="text"
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              placeholder="Link text (optional)"
              aria-label="Link text"
              className="h-8.5 min-w-[160px] flex-1 rounded-[6px] border border-[#5B6D6B] bg-white px-2.5 text-[12.5px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
            />
            <button
              type="submit"
              className="h-8.5 rounded-[6px] bg-[#D49E35] px-3 text-[12px] font-bold text-[#111C1B] hover:bg-[#C38E26] cursor-pointer"
            >
              Insert Link
            </button>
            <button
              type="button"
              onClick={() => setLinkBarOpen(false)}
              aria-label="Cancel link"
              className="rounded p-1 text-white/80 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            {linkError && (
              <p className="w-full text-[12px] font-semibold text-[#FCA5A5]">
                {linkError}
              </p>
            )}
          </form>
        )}

        {clipboardHint && (
          <div className="mx-3.5 mb-2 flex items-center justify-between gap-2 rounded-[8px] border border-[#D49E35]/40 bg-[#152524] px-3 py-1.5 text-[12px] font-medium text-[#F4D078]">
            <span>{clipboardHint}</span>
            <button
              type="button"
              onClick={() => setClipboardHint(null)}
              aria-label="Dismiss notice"
              className="rounded p-0.5 text-white/80 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Selected Image Studio Bar: Crop, Drag/Preset Resize, Align, Alt & Caption, Replace, Delete */}
        {selectedImageMeta && (
          <div
            aria-label="Selected image controls"
            className="mx-3.5 mb-2 flex flex-wrap items-center gap-2 rounded-[9px] border border-[#F4D078]/50 bg-[#152524] px-3 py-2 text-white"
          >
            <span className="inline-flex items-center gap-1 rounded bg-[#F4D078] px-2 py-0.5 text-[11px] font-bold text-[#111C1B]">
              Image Selected · {selectedImageMeta.widthPx}px
            </span>

            <button
              type="button"
              onClick={() => openCropForImage(selectedImageRef.current)}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-white/25 bg-white/10 px-2.5 text-[11.5px] font-bold text-white hover:bg-white/20 cursor-pointer"
            >
              <Crop className="h-3.5 w-3.5 text-[#F4D078]" />
              <span>Crop / Rotate</span>
            </button>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-white/80">
                Width:
              </span>
              <input
                type="range"
                min={160}
                max={820}
                step={10}
                value={Math.min(820, Math.max(160, selectedImageMeta.widthPx))}
                onChange={(e) =>
                  handleSelectedImageResize(`${e.target.value}px`)
                }
                aria-label="Image width slider"
                className="w-24 accent-[#F4D078] cursor-pointer"
              />
              {(
                [
                  { css: "320px", label: "S" },
                  { css: "540px", label: "M" },
                  { css: "100%", label: "Full" },
                  { css: "auto", label: "Auto" },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.css}
                  type="button"
                  onClick={() => handleSelectedImageResize(preset.css)}
                  className="rounded border border-white/20 bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-white/20 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-0.5 border-l border-white/20 pl-2">
              {(
                [
                  { mode: "left", icon: AlignLeft, label: "Align Image Left" },
                  {
                    mode: "center",
                    icon: AlignCenter,
                    label: "Align Image Center",
                  },
                  {
                    mode: "right",
                    icon: AlignRight,
                    label: "Align Image Right",
                  },
                ] as const
              ).map((btn) => {
                const Icon = btn.icon;
                return (
                  <button
                    key={btn.mode}
                    type="button"
                    title={btn.label}
                    aria-label={btn.label}
                    onClick={() => handleSelectedImageAlign(btn.mode)}
                    className={cn(
                      "inline-flex h-7 w-7 items-center justify-center rounded cursor-pointer",
                      selectedImageMeta.align === btn.mode
                        ? "bg-white/25 text-[#F4D078]"
                        : "text-white hover:bg-white/15"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={selectedImageMeta.alt}
              onChange={(e) =>
                handleSelectedImageMetaChange("alt", e.target.value)
              }
              placeholder="Alt text..."
              aria-label="Selected image alt text"
              className="h-7 w-36 rounded border border-[#5B6D6B] bg-white px-2 text-[11.5px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
            />

            <input
              type="text"
              value={selectedImageMeta.caption}
              onChange={(e) =>
                handleSelectedImageMetaChange("caption", e.target.value)
              }
              placeholder="Caption..."
              aria-label="Selected image caption"
              className="h-7 w-40 rounded border border-[#5B6D6B] bg-white px-2 text-[11.5px] text-[#111C1B] placeholder:text-[#5B6D6B] focus:outline-none"
            />

            <button
              type="button"
              onClick={() => {
                imagePickerModeRef.current = "replace";
                setImagePickerOpen(true);
              }}
              className="inline-flex h-7 items-center gap-1 rounded border border-white/25 bg-white/10 px-2 text-[11.5px] font-semibold text-white hover:bg-white/20 cursor-pointer"
            >
              <FlipHorizontal2 className="h-3 w-3 text-[#F4D078]" />
              <span>Replace</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const img = selectedImageRef.current;
                const el = editorRef.current;
                if (!img || !el?.contains(img)) return;
                const target = img.closest("figure") ?? img;
                target.remove();
                selectedImageRef.current = null;
                setSelectedImageMeta(null);
                cleanupEmptyEditorDom(el);
                syncBlocksFromDom();
              }}
              title="Delete Selected Image"
              className="inline-flex h-7 items-center gap-1 rounded bg-[#B91C1C] px-2.5 text-[11.5px] font-bold text-white hover:bg-[#991B1B] cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
              <span>Delete</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const anchor =
                  selectedImageRef.current?.closest("figure") ??
                  selectedImageRef.current;
                const el = editorRef.current;
                if (!anchor || !el?.contains(anchor)) return;
                const p = document.createElement("p");
                p.appendChild(document.createElement("br"));
                anchor.insertAdjacentElement("afterend", p);
                el.focus();
                const range = document.createRange();
                range.setStart(p, 0);
                range.collapse(true);
                const sel = window.getSelection();
                sel?.removeAllRanges();
                sel?.addRange(range);
                selectedImageRef.current = null;
                setSelectedImageMeta(null);
                syncBlocksFromDom();
              }}
              title="Type paragraph below image"
              className="inline-flex h-7 items-center gap-1 rounded border border-white/20 px-2 text-[11.5px] font-semibold text-white hover:bg-white/15 cursor-pointer"
            >
              <CornerDownLeft className="h-3 w-3" />
              <span>Text Below</span>
            </button>

            <button
              type="button"
              onClick={() => {
                selectedImageRef.current = null;
                setSelectedImageMeta(null);
              }}
              aria-label="Done editing image"
              className="ml-auto rounded p-1 text-white/80 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Multilevel List & Nested Sublist Scoped Typography */}
      <style>{`
        .klientyora-doc-canvas li > ul,
        .klientyora-doc-canvas li > ol,
        .klientyora-doc-canvas ul ul,
        .klientyora-doc-canvas ol ol,
        .klientyora-doc-canvas ul ol,
        .klientyora-doc-canvas ol ul {
          margin-top: 0.35rem;
          margin-bottom: 0.35rem;
          padding-left: 1.5rem;
        }
        .klientyora-doc-canvas ol[data-list-preset="multilevel-outline"] {
          list-style-type: decimal;
        }
        .klientyora-doc-canvas ol[data-list-preset="multilevel-outline"] ol {
          list-style-type: lower-alpha;
        }
        .klientyora-doc-canvas ol[data-list-preset="multilevel-outline"] ol ol {
          list-style-type: lower-roman;
        }
        .klientyora-doc-canvas ul[data-list-preset="multilevel-bullets"] {
          list-style-type: disc;
        }
        .klientyora-doc-canvas ul[data-list-preset="multilevel-bullets"] ul {
          list-style-type: circle;
        }
        .klientyora-doc-canvas ul[data-list-preset="multilevel-bullets"] ul ul {
          list-style-type: square;
        }
        .klientyora-doc-canvas ol[data-list-preset="multilevel-numeric"] {
          counter-reset: kl-outline;
          list-style-type: none;
          padding-left: 1.9rem;
        }
        .klientyora-doc-canvas ol[data-list-preset="multilevel-numeric"] ol {
          counter-reset: kl-outline;
          list-style-type: none;
          padding-left: 1.9rem;
        }
        .klientyora-doc-canvas ol[data-list-preset="multilevel-numeric"] li {
          counter-increment: kl-outline;
        }
        .klientyora-doc-canvas ol[data-list-preset="multilevel-numeric"] li::marker {
          content: counters(kl-outline, ".") ". ";
          font-weight: 600;
          color: #243332;
        }
        .klientyora-doc-canvas aside[data-also-read="true"] {
          margin: 1.5rem 0;
          border-left: none;
          border-top: 1px solid #cbd8d6;
          border-bottom: 1px solid #cbd8d6;
          background: #ffffff;
          padding: 0.75rem 0.15rem;
          font-family: Georgia, Newsreader, serif;
          font-size: 16.5px;
          font-weight: 700;
          color: #111c1b;
        }
        .klientyora-doc-canvas aside[data-also-read="true"] strong:first-child {
          color: #b91c1c;
          font-weight: 800;
          letter-spacing: 0.02em;
        }
      `}</style>

      {/* Spacious Google Docs / Word Style Document Canvas */}
      <div className="rounded-[12px] border border-[#C2D2D0] bg-[#EEF3F2] p-3 sm:p-6">
        <div
          ref={paperRef}
          className="relative mx-auto min-h-[580px] max-w-[920px] rounded-[6px] border border-[#C2D2D0] bg-white px-6 py-7 sm:px-12 sm:py-10 shadow-[0_6px_22px_-12px_rgba(17,28,27,0.16)]"
        >
          {isEmpty && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 top-7 sm:inset-x-12 sm:top-10 text-[15.5px] leading-relaxed text-[#5B6D6B]"
            >
              Paste an entire formatted article from Google Docs, Microsoft Word, or any webpage here — or start typing directly...
            </div>
          )}

          {/* Non-mutating Selected Image Selection Outline + Drag Corner Resize Handle */}
          {selectedImageMeta?.rect && (
            <div
              aria-hidden="true"
              style={{
                left: `${selectedImageMeta.rect.left}px`,
                top: `${selectedImageMeta.rect.top}px`,
                width: `${selectedImageMeta.rect.width}px`,
                height: `${selectedImageMeta.rect.height}px`,
              }}
              className="pointer-events-none absolute z-10 rounded-[8px] ring-2 ring-[#314342] ring-offset-2"
            >
              <span className="absolute -top-6 left-0 rounded bg-[#314342] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[#F4D078] shadow">
                {selectedImageMeta.widthPx}px
              </span>
              <button
                type="button"
                aria-label="Drag to resize image"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!selectedImageRef.current) return;
                  resizeDragRef.current = {
                    startX: e.clientX,
                    startWidth: selectedImageMeta.rect?.width ?? 400,
                  };
                }}
                className="pointer-events-auto absolute -bottom-2 -right-2 h-4.5 w-4.5 rounded-sm border-2 border-white bg-[#314342] shadow cursor-nwse-resize"
              />
            </div>
          )}

          <div
            ref={editorRef}
            role="textbox"
            aria-multiline="true"
            aria-label="Copy-Paste Document Editor"
            contentEditable
            suppressContentEditableWarning
            onInput={() => {
              syncBlocksFromDom();
              updateToolbarReadout();
              if (selectedImageRef.current) {
                syncSelectedImageMeta(selectedImageRef.current);
              }
            }}
            onClick={(e) => {
              const target = e.target;
              if (target instanceof HTMLImageElement) {
                syncSelectedImageMeta(target);
              } else {
                syncSelectedImageMeta(null);
              }
            }}
            onContextMenu={(e) => {
              const target = e.target;
              if (target instanceof HTMLImageElement) {
                syncSelectedImageMeta(target);
              }
              handleEditorContextMenu(e);
            }}
            onKeyDown={handleEditorKeyDown}
            onKeyUp={updateToolbarReadout}
            onMouseUp={updateToolbarReadout}
            onPaste={handlePaste}
            className="klientyora-doc-canvas min-h-[500px] w-full text-[16px] leading-[1.78] text-[#111C1B] focus:outline-none [&_h1]:mt-6 [&_h1]:mb-3 [&_h1]:font-serif [&_h1]:text-[32px] [&_h1]:font-bold [&_h1]:leading-tight [&_h1]:text-[#111C1B] [&_h1:first-child]:mt-0 [&_h2]:mt-7 [&_h2]:mb-3 [&_h2]:font-serif [&_h2]:text-[26px] [&_h2]:font-bold [&_h2]:leading-tight [&_h2]:text-[#111C1B] [&_h2:first-child]:mt-0 [&_h3]:mt-5 [&_h3]:mb-2 [&_h3]:text-[20px] [&_h3]:font-bold [&_h3]:text-[#111C1B] [&_h4]:mt-4 [&_h4]:mb-1.5 [&_h4]:text-[16.5px] [&_h4]:font-bold [&_h4]:text-[#111C1B] [&_p]:mb-4 [&_p:last-child]:mb-0 [&_strong]:font-bold [&_em]:italic [&_u]:underline [&_u]:underline-offset-2 [&_s]:line-through [&_sub]:text-[0.75em] [&_sub]:align-sub [&_sup]:text-[0.75em] [&_sup]:align-super [&_code]:rounded [&_code]:bg-[#F1F5F5] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.9em] [&_a]:font-medium [&_a]:text-[#1D4ED8] [&_a]:underline [&_a]:underline-offset-2 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:space-y-1.5 [&_li]:leading-[1.7] [&_blockquote]:my-5 [&_blockquote]:border-l-4 [&_blockquote]:border-[#3D5251] [&_blockquote]:bg-[#F8FAFA] [&_blockquote]:px-5 [&_blockquote]:py-3.5 [&_blockquote]:font-serif [&_blockquote]:text-[17px] [&_blockquote]:italic [&_blockquote]:text-[#111C1B] [&_blockquote_footer]:mt-1.5 [&_blockquote_footer]:font-sans [&_blockquote_footer]:text-[12.5px] [&_blockquote_footer]:not-italic [&_blockquote_footer]:font-semibold [&_blockquote_footer]:text-[#374847] [&_aside]:my-5 [&_aside]:border-l-4 [&_aside]:border-[#D49E35] [&_aside]:bg-[#FBF7EC] [&_aside]:px-5 [&_aside]:py-3.5 [&_table]:my-5 [&_table]:w-full [&_table]:border-collapse [&_table]:border [&_table]:border-[#A9BDBB] [&_table]:text-[14px] [&_th]:border [&_th]:border-[#A9BDBB] [&_th]:bg-[#314342] [&_th]:px-3.5 [&_th]:py-2.5 [&_th]:text-left [&_th]:font-semibold [&_th]:text-white [&_td]:border [&_td]:border-[#C2D2D0] [&_td]:px-3.5 [&_td]:py-2.5 [&_td]:text-[#111C1B] [&_figure]:my-6 [&_img]:h-auto [&_img]:max-h-[560px] [&_img]:w-auto [&_img]:max-w-full [&_img]:cursor-pointer [&_img]:rounded-[8px] [&_img]:border [&_img]:border-[#C2D2D0] [&_figcaption]:mt-2 [&_figcaption]:text-[13px] [&_figcaption]:text-[#374847] [&_pre]:my-5 [&_pre]:overflow-x-auto [&_pre]:rounded-[8px] [&_pre]:bg-[#0B1120] [&_pre]:p-4 [&_pre]:font-mono [&_pre]:text-[13px] [&_pre]:text-slate-100 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-inherit"
          />
        </div>
      </div>

      {contextMenu && (
        <EditorContextMenu
          state={contextMenu}
          actions={{
            onCut: handleContextCut,
            onCopy: handleContextCopy,
            onPasteRich: () => void handleContextPaste(false),
            onPastePlain: () => void handleContextPaste(true),
            onDeleteSelection: handleContextDeleteSelection,
            onDeleteBlock: handleContextDeleteBlock,
            onSelectAll: handleContextSelectAll,
            onFormatCommand: (cmd) => {
              restoreContextRange();
              runCommand(cmd);
            },
            onHighlightYellow: () => {
              restoreContextRange();
              applyHighlightColor("#FEF08A");
            },
            onClearFormat: () => {
              restoreContextRange();
              clearSelectionFormatting();
            },
            onChangeCase: (mode: ContextCaseMode) => {
              restoreContextRange();
              applyChangeCase(mode);
            },
            onAlignBlock: (align: ContextAlignMode) => {
              restoreContextRange();
              applyTextAlign(align);
            },
            onIndent: (dir) => {
              restoreContextRange();
              applyIndent(dir);
            },
            onImageAlign: handleContextImageAlign,
            onImageResize: handleContextImageResize,
            onImageCrop: () => openCropForImage(contextTargetRef.current.imageEl),
            onImageEditCaption: handleContextImageEditCaption,
            onDeleteImage: handleContextDeleteImage,
            onInsertParagraphAfter: handleContextInsertParagraphAfter,
            onTableOp: handleContextTableOp,
            onLinkOpen: handleContextLinkOpen,
            onLinkEdit: handleContextLinkEdit,
            onLinkRemove: handleContextLinkRemove,
            onInsertAlsoRead: () => {
              restoreContextRange();
              setAlsoReadModalOpen(true);
            },
            onClose: () => setContextMenu(null),
          }}
        />
      )}

      <AlsoReadModal
        open={alsoReadModalOpen}
        onClose={() => setAlsoReadModalOpen(false)}
        onSelect={(selection) => {
          insertHtmlAtSelection(`${buildAlsoReadHtml(selection)}<p><br></p>`);
          setAlsoReadModalOpen(false);
        }}
      />

      <ImagePickerModal
        open={imagePickerOpen}
        onClose={() => {
          setImagePickerOpen(false);
          imagePickerModeRef.current = "insert";
        }}
        selectedUrl={
          imagePickerModeRef.current === "replace"
            ? selectedImageMeta?.src
            : undefined
        }
        title={
          imagePickerModeRef.current === "replace"
            ? "Replace Image from Media Library"
            : "Insert Image from Media Library"
        }
        onSelect={(media) => {
          if (
            imagePickerModeRef.current === "replace" &&
            selectedImageRef.current &&
            editorRef.current?.contains(selectedImageRef.current)
          ) {
            selectedImageRef.current.setAttribute("src", media.url);
            selectedImageRef.current.setAttribute("alt", media.alt);
            syncBlocksFromDom();
            syncSelectedImageMeta(selectedImageRef.current);
          } else {
            insertImageFigure(media.url, media.alt, media.caption);
          }
          imagePickerModeRef.current = "insert";
          setImagePickerOpen(false);
        }}
      />

      <InsertChartModal
        open={chartModalOpen}
        onClose={() => setChartModalOpen(false)}
        onInsertChart={async (dataUrl, title) => {
          try {
            const file = await dataUrlToPngFile(dataUrl, `chart-${Date.now()}.png`);
            await uploadAndInsertEditorImage(file, title, title, "lossless");
          } catch (error) {
            showClipboardNotice(
              error instanceof Error ? error.message : "Chart upload failed."
            );
          }
        }}
      />

      <ImageCropModal
        open={Boolean(cropModalSrc)}
        imageSrc={cropModalSrc ?? ""}
        onClose={() => {
          setCropModalSrc(null);
          cropTargetImgRef.current = null;
        }}
        onApplyCrop={handleApplyCropDataUrl}
      />
    </div>
  );
}

function DocToolButton({
  icon: Icon,
  label,
  compact = false,
  active = false,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  compact?: boolean;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onMouseDown={(e) => {
        e.preventDefault();
      }}
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active || undefined}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-[12px] font-semibold transition-colors cursor-pointer",
        active
          ? "bg-white/22 text-white ring-1 ring-white/30"
          : "text-white/90 hover:bg-white/12 hover:text-white",
        !compact && "w-auto px-2.5 gap-1.5"
      )}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {!compact && <span className="hidden xl:inline">{label}</span>}
    </button>
  );
}

function DocDivider() {
  return <span className="mx-1 h-5 w-px bg-white/18 shrink-0" aria-hidden="true" />;
}
