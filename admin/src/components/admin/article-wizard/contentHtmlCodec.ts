import type { ArticleBlock } from "@/types/admin";

function makeBlockId(): string {
  return `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

export function isSafeHref(raw: string): boolean {
  const val = raw.trim();
  if (!val) return false;
  if (val.startsWith("/") && !val.startsWith("//")) return true;
  if (val.startsWith("#")) return true;
  try {
    const parsed = new URL(val);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

export function isSafeImageSrc(raw: string): boolean {
  const val = raw.trim();
  if (!val) return false;
  if (val.startsWith("/") && !val.startsWith("//")) return true;
  if (val.startsWith("data:") || val.startsWith("blob:")) return false;
  try {
    const parsed = new URL(val);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    if (/^(?:[^.]+\.)?s3(?:[.-][a-z0-9-]+)?\.amazonaws\.com$/i.test(parsed.hostname)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function extractSafeInlineStyle(el: HTMLElement): string {
  const safeParts: string[] = [];

  const rawColor = el.style?.color?.trim() || el.getAttribute("color")?.trim() || "";
  if (
    rawColor &&
    !/^(#000000|#000|#111c1b|rgb\(0,\s*0,\s*0\)|inherit|initial|unset)$/i.test(
      rawColor
    ) &&
    /^(#[0-9a-f]{3,6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i.test(
      rawColor
    )
  ) {
    safeParts.push(`color: ${rawColor}`);
  }

  const bg = el.style?.backgroundColor?.trim() ?? "";
  if (
    bg &&
    !/^(transparent|inherit|initial|unset|#fff|#ffffff|rgb\(255,\s*255,\s*255\)|rgba\(0,\s*0,\s*0,\s*0\))$/i.test(
      bg
    ) &&
    /^(#[0-9a-f]{3,6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(?:0|1|0?\.\d+)\))$/i.test(
      bg
    )
  ) {
    safeParts.push(`background-color: ${bg}`);
  }

  const fontSize = el.style?.fontSize?.trim() ?? "";
  const pxMatch = fontSize.match(/^(\d{1,2}(?:\.\d+)?)px$/i);
  if (pxMatch) {
    const pxNum = Number(pxMatch[1]);
    if (pxNum >= 8 && pxNum <= 72) {
      safeParts.push(`font-size: ${Math.round(pxNum)}px`);
    }
  }

  const rawFamily =
    el.style?.fontFamily?.trim() || el.getAttribute("face")?.trim() || "";
  if (
    rawFamily &&
    !/^(inherit|initial|unset|system-ui)$/i.test(rawFamily) &&
    /^[a-zA-Z0-9\s,'"-]{1,140}$/.test(rawFamily)
  ) {
    safeParts.push(`font-family: ${rawFamily}`);
  }

  return safeParts.join("; ");
}

const ALLOWED_TEXT_ALIGN = new Set(["left", "center", "right", "justify"]);
const ALLOWED_LIST_STYLES = new Set([
  "disc",
  "circle",
  "square",
  "decimal",
  "lower-alpha",
  "upper-alpha",
  "lower-roman",
  "upper-roman",
  "none",
]);

function extractSafeBlockStyle(el: HTMLElement): string {
  const safeParts: string[] = [];

  const textAlign = el.style?.textAlign?.trim().toLowerCase() ?? "";
  if (ALLOWED_TEXT_ALIGN.has(textAlign)) {
    safeParts.push(`text-align: ${textAlign}`);
  }

  const indentSource =
    el.style?.paddingLeft?.trim() || el.style?.marginLeft?.trim() || "";
  const indentMatch = indentSource.match(/^(\d{1,3})px$/i);
  if (indentMatch) {
    const indentPx = Math.min(240, Math.max(0, Number(indentMatch[1])));
    if (indentPx > 0) {
      safeParts.push(`padding-left: ${indentPx}px`);
    }
  }

  const listStyle = el.style?.listStyleType?.trim().toLowerCase() ?? "";
  if (ALLOWED_LIST_STYLES.has(listStyle)) {
    safeParts.push(`list-style-type: ${listStyle}`);
  }

  return safeParts.join("; ");
}

function applySafeBlockAttributes(source: HTMLElement, target: HTMLElement) {
  const styleStr = extractSafeBlockStyle(source);
  if (styleStr) {
    target.setAttribute("style", styleStr);
  }
  const preset = source.getAttribute("data-list-preset") ?? "";
  if (
    preset === "multilevel-outline" ||
    preset === "multilevel-numeric" ||
    preset === "multilevel-bullets"
  ) {
    target.setAttribute("data-list-preset", preset);
  }
}
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function decodePreHtmlText(text: string): string {
  return text.replace(/\u00a0/g, " ");
}

/**
 * Strips Word/Google Docs scaffolding, scripts, event handlers, and unsafe URLs,
 * returning clean semantic HTML suitable for the Copy-Paste Editor.
 */
export function sanitizeRichHtml(dirtyHtml: string): string {
  if (typeof window === "undefined" || !dirtyHtml.trim()) return "";

  const cleanedSource = dirtyHtml
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/?(?:o|v|w|m|st1):[^>]*>/gi, "");

  const parser = new DOMParser();
  const doc = parser.parseFromString(cleanedSource, "text/html");

  const blockedTags = new Set([
    "SCRIPT",
    "STYLE",
    "META",
    "LINK",
    "NOSCRIPT",
    "IFRAME",
    "OBJECT",
    "EMBED",
    "SVG",
    "MATH",
    "FORM",
    "INPUT",
    "BUTTON",
    "TEXTAREA",
    "SELECT",
    "OPTION",
    "HEAD",
    "TITLE",
    "BASE",
    "TEMPLATE",
    "COLGROUP",
    "COL",
  ]);

  function sanitizeNode(node: Node, outDoc: Document): Node | null {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent ?? "";
      if (!text) return null;
      return outDoc.createTextNode(text);
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (blockedTags.has(tag)) {
      return null;
    }

    const styleAttr = (el.getAttribute("style") ?? "").toLowerCase();
    const classAttr = (el.getAttribute("class") ?? "").toLowerCase();

    // Google Docs wraps the entire pasted fragment in <b style="font-weight:normal">
    const hasNormalWeight =
      /font-weight\s*:\s*(normal|400)\b/.test(styleAttr);
    const hasBoldStyle =
      /font-weight\s*:\s*(bold|bolder|[6-9]00)\b/.test(styleAttr);
    const hasItalicStyle = /font-style\s*:\s*italic\b/.test(styleAttr);
    const hasUnderlineStyle = /text-decoration(?:-line)?\s*:[^;]*underline/.test(
      styleAttr
    );
    const hasStrikeStyle = /text-decoration(?:-line)?\s*:[^;]*line-through/.test(
      styleAttr
    );

    const appendSanitizedChildren = (target: Element) => {
      for (const child of Array.from(el.childNodes)) {
        const cleanChild = sanitizeNode(child, outDoc);
        if (cleanChild) target.appendChild(cleanChild);
      }
    };

    const unwrapChildren = (): DocumentFragment => {
      const frag = outDoc.createDocumentFragment();
      for (const child of Array.from(el.childNodes)) {
        const cleanChild = sanitizeNode(child, outDoc);
        if (cleanChild) frag.appendChild(cleanChild);
      }
      return frag;
    };

    // Unwrap Google Docs wrapper <b> with font-weight: normal
    if ((tag === "B" || tag === "STRONG") && hasNormalWeight) {
      return unwrapChildren();
    }

    // Handle <span> with semantic inline styles from Word / Google Docs / Toolbar
    if (tag === "SPAN" || tag === "FONT") {
      const frag = unwrapChildren();
      const safeInline = extractSafeInlineStyle(el);
      let wrapped: Node = frag;
      if (safeInline) {
        const span = outDoc.createElement("span");
        span.setAttribute("style", safeInline);
        span.appendChild(wrapped);
        wrapped = span;
      }
      if (hasUnderlineStyle) {
        const u = outDoc.createElement("u");
        u.appendChild(wrapped);
        wrapped = u;
      }
      if (hasStrikeStyle) {
        const s = outDoc.createElement("s");
        s.appendChild(wrapped);
        wrapped = s;
      }
      if (hasItalicStyle) {
        const em = outDoc.createElement("em");
        em.appendChild(wrapped);
        wrapped = em;
      }
      if (hasBoldStyle) {
        const strong = outDoc.createElement("strong");
        strong.appendChild(wrapped);
        wrapped = strong;
      }
      return wrapped;
    }

    // Normalize Word MsoHeading classes on paragraphs
    if (tag === "P") {
      if (classAttr.includes("msoheading1") || classAttr.includes("msotitle")) {
        const h2 = outDoc.createElement("h2");
        applySafeBlockAttributes(el, h2);
        appendSanitizedChildren(h2);
        return h2;
      }
      if (classAttr.includes("msoheading2") || classAttr.includes("msoheading3")) {
        const h3 = outDoc.createElement("h3");
        applySafeBlockAttributes(el, h3);
        appendSanitizedChildren(h3);
        return h3;
      }
    }

    if (tag === "BR") {
      return outDoc.createElement("br");
    }

    if (tag === "HR") {
      return null;
    }

    if (tag === "H1") {
      const h1 = outDoc.createElement("h1");
      applySafeBlockAttributes(el, h1);
      appendSanitizedChildren(h1);
      return h1;
    }

    if (tag === "H2") {
      const h2 = outDoc.createElement("h2");
      applySafeBlockAttributes(el, h2);
      appendSanitizedChildren(h2);
      return h2;
    }

    if (tag === "H3") {
      const h3 = outDoc.createElement("h3");
      applySafeBlockAttributes(el, h3);
      appendSanitizedChildren(h3);
      return h3;
    }

    if (tag === "H4" || tag === "H5" || tag === "H6") {
      const h4 = outDoc.createElement("h4");
      applySafeBlockAttributes(el, h4);
      appendSanitizedChildren(h4);
      return h4;
    }

    if (tag === "B" || tag === "STRONG") {
      const strong = outDoc.createElement("strong");
      appendSanitizedChildren(strong);
      return strong;
    }

    if (tag === "I" || tag === "EM") {
      const em = outDoc.createElement("em");
      appendSanitizedChildren(em);
      return em;
    }

    if (tag === "U") {
      const u = outDoc.createElement("u");
      appendSanitizedChildren(u);
      return u;
    }

    if (tag === "S" || tag === "STRIKE" || tag === "DEL") {
      const s = outDoc.createElement("s");
      appendSanitizedChildren(s);
      return s;
    }

    if (tag === "SUB") {
      const sub = outDoc.createElement("sub");
      appendSanitizedChildren(sub);
      return sub;
    }

    if (tag === "SUP") {
      const sup = outDoc.createElement("sup");
      appendSanitizedChildren(sup);
      return sup;
    }

    if (tag === "MARK") {
      const span = outDoc.createElement("span");
      const safeInline = extractSafeInlineStyle(el);
      span.setAttribute(
        "style",
        safeInline || "background-color: #FEF08A"
      );
      appendSanitizedChildren(span);
      return span;
    }

    if (tag === "CODE") {
      const code = outDoc.createElement("code");
      appendSanitizedChildren(code);
      return code;
    }

    if (tag === "PRE") {
      const pre = outDoc.createElement("pre");
      const lang = el.getAttribute("data-language");
      const filename = el.getAttribute("data-filename");
      if (lang) pre.setAttribute("data-language", lang);
      if (filename) pre.setAttribute("data-filename", filename);
      const code = outDoc.createElement("code");
      code.textContent = el.textContent ?? "";
      pre.appendChild(code);
      return pre;
    }

    if (tag === "A") {
      const href = (el.getAttribute("href") ?? "").trim();
      if (!isSafeHref(href)) {
        return unwrapChildren();
      }
      const a = outDoc.createElement("a");
      a.setAttribute("href", href);
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer");
      appendSanitizedChildren(a);
      return a;
    }

    if (tag === "IMG") {
      const src = (el.getAttribute("src") ?? "").trim();
      if (!isSafeImageSrc(src)) return null;
      const img = outDoc.createElement("img");
      img.setAttribute("src", src);
      const alt = (el.getAttribute("alt") ?? "").trim();
      if (alt) img.setAttribute("alt", alt);
      const title = (el.getAttribute("title") ?? "").trim();
      if (title) img.setAttribute("title", title);

      const imgStyleParts: string[] = [];
      const width = el.style?.width?.trim() ?? "";
      if (/^(?:\d{2,4}px|100%)$/i.test(width)) {
        imgStyleParts.push(`width: ${width.toLowerCase()}`);
      }
      const mLeft = el.style?.marginLeft?.trim().toLowerCase() ?? "";
      const mRight = el.style?.marginRight?.trim().toLowerCase() ?? "";
      if (mLeft === "auto") imgStyleParts.push("margin-left: auto");
      if (mRight === "auto") imgStyleParts.push("margin-right: auto");
      if (el.style?.display?.trim().toLowerCase() === "block") {
        imgStyleParts.push("display: block");
      }
      if (imgStyleParts.length > 0) {
        img.setAttribute("style", imgStyleParts.join("; "));
      }
      return img;
    }

    if (tag === "ASIDE") {
      const aside = outDoc.createElement("aside");
      if (el.getAttribute("data-also-read") === "true") {
        aside.setAttribute("data-also-read", "true");
        const mode = el.getAttribute("data-mode") === "manual" ? "manual" : "auto";
        aside.setAttribute("data-mode", mode);
        const slug = (el.getAttribute("data-slug") ?? "").trim();
        const title = (el.getAttribute("data-title") ?? "").trim();
        if (slug) aside.setAttribute("data-slug", slug);
        if (title) aside.setAttribute("data-title", title);
      } else if (el.getAttribute("data-callout") === "true") {
        aside.setAttribute("data-callout", "true");
      }
      appendSanitizedChildren(aside);
      return aside;
    }

    const allowedDirectTags = new Set([
      "P",
      "DIV",
      "UL",
      "OL",
      "LI",
      "BLOCKQUOTE",
      "TABLE",
      "THEAD",
      "TBODY",
      "TFOOT",
      "TR",
      "TH",
      "TD",
      "FIGURE",
      "FIGCAPTION",
    ]);

    if (allowedDirectTags.has(tag)) {
      const cleanTag = tag === "DIV" ? "p" : tag.toLowerCase();
      // For DIV containing block elements, unwrap so block structure stays flat
      if (
        tag === "DIV" &&
        Array.from(el.children).some((c) =>
          [
            "P",
            "DIV",
            "H1",
            "H2",
            "H3",
            "H4",
            "UL",
            "OL",
            "TABLE",
            "BLOCKQUOTE",
            "PRE",
            "FIGURE",
            "ASIDE",
          ].includes(c.tagName.toUpperCase())
        )
      ) {
        return unwrapChildren();
      }
      const next = outDoc.createElement(cleanTag);
      applySafeBlockAttributes(el, next);
      appendSanitizedChildren(next);
      return next;
    }

    // Unwrap unknown benign wrappers (e.g. article, section, main, header, u, small, mark)
    return unwrapChildren();
  }

  const outDoc = document.implementation.createHTMLDocument("");
  const container = outDoc.body;

  for (const child of Array.from(doc.body.childNodes)) {
    const clean = sanitizeNode(child, outDoc);
    if (clean) container.appendChild(clean);
  }

  // Unwrap <p> inside <li> (common in Google Docs paste) so lists stay single-level
  for (const li of Array.from(container.querySelectorAll("li"))) {
    for (const p of Array.from(li.querySelectorAll(":scope > p"))) {
      const frag = outDoc.createDocumentFragment();
      while (p.firstChild) frag.appendChild(p.firstChild);
      p.replaceWith(frag);
    }
  }

  // Remove empty spacer paragraphs unless it contains an image
  for (const p of Array.from(container.querySelectorAll("p"))) {
    const hasImg = Boolean(p.querySelector("img"));
    const txt = (p.textContent ?? "").replace(/\u00a0/g, " ").trim();
    if (!hasImg && !txt) {
      p.remove();
    }
  }

  return container.innerHTML.trim();
}

/** Converts plain text (e.g. when clipboard has text/plain only) to clean HTML paragraphs. */
export function plainTextToCleanHtml(text: string): string {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return "";
  const paragraphs = normalized.split(/\n{2,}/);
  return paragraphs
    .map((para) => {
      const lines = para
        .split("\n")
        .map((l) => escapeHtml(l.trim()))
        .filter(Boolean);
      return lines.length > 0 ? `<p>${lines.join("<br />")}</p>` : "";
    })
    .filter(Boolean)
    .join("");
}

/** Serializes an inline DOM subtree into Klientyora inline markdown markers. */
function serializeInlineNodes(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return decodePreHtmlText(node.textContent ?? "");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";

  const el = node as HTMLElement;
  const tag = el.tagName.toUpperCase();

  if (tag === "BR") return "\n";
  if (tag === "IMG") return "";

  const inner = Array.from(el.childNodes).map(serializeInlineNodes).join("");
  if (!inner.trim()) return inner;

  if (tag === "STRONG" || tag === "B") {
    return `**${inner.trim()}**`;
  }
  if (tag === "EM" || tag === "I") {
    return `*${inner.trim()}*`;
  }
  if (tag === "CODE") {
    return `\`${inner.trim()}\``;
  }
  if (tag === "UL" || tag === "OL") {
    const childItems = Array.from(el.querySelectorAll(":scope > li"))
      .map((li) => serializeInlineNodes(li).trim())
      .filter(Boolean);
    return childItems.length > 0 ? ` — ${childItems.join("; ")}` : "";
  }
  if (tag === "A") {
    const href = (el.getAttribute("href") ?? "").trim();
    if (isSafeHref(href)) {
      return `[${inner.trim()}](${href})`;
    }
    return inner;
  }

  return inner;
}

function cleanInlineWhitespace(text: string): string {
  return text
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Converts sanitized HTML from the Copy-Paste Editor into Structured Editor blocks. */
export function htmlToArticleBlocks(html: string): ArticleBlock[] {
  if (typeof window === "undefined") {
    return [{ id: makeBlockId(), type: "paragraph", text: "" }];
  }

  const sanitized = sanitizeRichHtml(html);
  if (!sanitized) {
    return [{ id: makeBlockId(), type: "paragraph", text: "" }];
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(sanitized, "text/html");
  const blocks: ArticleBlock[] = [];

  function pushImageFromElement(img: HTMLImageElement, caption = "") {
    const src = (img.getAttribute("src") ?? "").trim();
    if (!isSafeImageSrc(src)) return;
    blocks.push({
      id: makeBlockId(),
      type: "image",
      src,
      alt: (img.getAttribute("alt") ?? "").trim(),
      ...(caption.trim() ? { caption: caption.trim() } : {}),
      ...(img.getAttribute("title")?.trim()
        ? { title: img.getAttribute("title")!.trim() }
        : {}),
    });
  }

  function processElement(el: HTMLElement) {
    const tag = el.tagName.toUpperCase();

    if (tag === "H1" || tag === "H2") {
      const text = cleanInlineWhitespace(el.textContent ?? "");
      if (text) blocks.push({ id: makeBlockId(), type: "h2", text });
      return;
    }

    if (tag === "H3" || tag === "H4" || tag === "H5" || tag === "H6") {
      const text = cleanInlineWhitespace(el.textContent ?? "");
      if (text) blocks.push({ id: makeBlockId(), type: "h3", text });
      return;
    }

    if (tag === "UL" || tag === "OL") {
      const items = Array.from(el.querySelectorAll(":scope > li"))
        .map((li) => cleanInlineWhitespace(serializeInlineNodes(li)))
        .filter(Boolean);
      if (items.length > 0) {
        blocks.push({
          id: makeBlockId(),
          type: tag === "OL" ? "orderedList" : "unorderedList",
          items,
        });
      }
      return;
    }

    if (tag === "BLOCKQUOTE") {
      const footer = el.querySelector("footer");
      const attribution = footer
        ? cleanInlineWhitespace(footer.textContent ?? "").replace(/^[—–-]\s*/, "")
        : undefined;
      const clone = el.cloneNode(true) as HTMLElement;
      clone.querySelector("footer")?.remove();
      const quote = cleanInlineWhitespace(serializeInlineNodes(clone));
      if (quote) {
        blocks.push({
          id: makeBlockId(),
          type: "blockquote",
          quote,
          ...(attribution ? { attribution } : {}),
        });
      }
      return;
    }

    if (tag === "ASIDE") {
      if (el.getAttribute("data-also-read") === "true") {
        const mode =
          el.getAttribute("data-mode") === "manual" ? "manual" : "auto";
        const articleSlug = (el.getAttribute("data-slug") ?? "").trim();
        const articleTitle = (el.getAttribute("data-title") ?? "").trim();
        blocks.push({
          id: makeBlockId(),
          type: "alsoRead",
          mode,
          ...(articleSlug ? { articleSlug } : {}),
          ...(articleTitle ? { articleTitle } : {}),
        });
        return;
      }

      const paragraphs = Array.from(el.querySelectorAll("p"));
      if (paragraphs.length >= 2) {
        const title = cleanInlineWhitespace(paragraphs[0].textContent ?? "");
        const body = paragraphs
          .slice(1)
          .map((p) => cleanInlineWhitespace(serializeInlineNodes(p)))
          .filter(Boolean)
          .join("\n\n");
        if (title || body) {
          blocks.push({
            id: makeBlockId(),
            type: "callout",
            title: title || "Editorial Note",
            body,
          });
        }
      } else {
        const body = cleanInlineWhitespace(serializeInlineNodes(el));
        if (body) {
          blocks.push({
            id: makeBlockId(),
            type: "callout",
            title: "Editorial Note",
            body,
          });
        }
      }
      return;
    }

    if (tag === "PRE") {
      const code = decodePreHtmlText(el.textContent ?? "").replace(/^\n+|\n+$/g, "");
      if (code.trim()) {
        blocks.push({
          id: makeBlockId(),
          type: "codeBlock",
          language: el.getAttribute("data-language") || "typescript",
          ...(el.getAttribute("data-filename")
            ? { filename: el.getAttribute("data-filename")! }
            : {}),
          code,
        });
      }
      return;
    }

    if (tag === "TABLE") {
      const allRows = Array.from(el.querySelectorAll("tr"))
        .map((tr) =>
          Array.from(tr.querySelectorAll("th, td")).map((cell) => {
            const pNodes = Array.from(cell.querySelectorAll("p"));
            if (pNodes.length > 1) {
              return cleanInlineWhitespace(
                pNodes.map((p) => p.textContent ?? "").join(" ")
              );
            }
            return cleanInlineWhitespace(cell.textContent ?? "");
          })
        )
        .filter((r) => r.length > 0);

      if (allRows.length > 0) {
        const maxCols = Math.max(...allRows.map((r) => r.length));
        const padRow = (r: string[]) => [
          ...r,
          ...new Array(Math.max(0, maxCols - r.length)).fill(""),
        ];
        const headers = padRow(allRows[0]);
        const bodyRows = allRows.slice(1).map(padRow);
        blocks.push({
          id: makeBlockId(),
          type: "table",
          headers,
          rows: bodyRows.length > 0 ? bodyRows : [new Array(maxCols).fill("")],
        });
      }
      return;
    }

    if (tag === "FIGURE") {
      const img = el.querySelector("img");
      const caption = cleanInlineWhitespace(
        el.querySelector("figcaption")?.textContent ?? ""
      );
      if (img) pushImageFromElement(img, caption);
      return;
    }

    if (tag === "IMG") {
      pushImageFromElement(el as HTMLImageElement);
      return;
    }

    if (tag === "P") {
      const imgs = Array.from(el.querySelectorAll("img"));
      const text = cleanInlineWhitespace(serializeInlineNodes(el));
      if (text) {
        blocks.push({ id: makeBlockId(), type: "paragraph", text });
      }
      for (const img of imgs) {
        pushImageFromElement(img);
      }
      return;
    }

    // Fallback for any other element containing text
    const fallbackText = cleanInlineWhitespace(serializeInlineNodes(el));
    if (fallbackText) {
      blocks.push({ id: makeBlockId(), type: "paragraph", text: fallbackText });
    }
  }

  let looseTextBuffer = "";
  const flushLooseText = () => {
    const cleaned = cleanInlineWhitespace(looseTextBuffer);
    if (cleaned) {
      blocks.push({ id: makeBlockId(), type: "paragraph", text: cleaned });
    }
    looseTextBuffer = "";
  };

  for (const child of Array.from(doc.body.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      looseTextBuffer += child.textContent ?? "";
      continue;
    }
    if (child.nodeType === Node.ELEMENT_NODE) {
      const el = child as HTMLElement;
      const tag = el.tagName.toUpperCase();
      if (
        ["STRONG", "B", "EM", "I", "U", "S", "STRIKE", "DEL", "SUB", "SUP", "CODE", "A", "SPAN"].includes(
          tag
        )
      ) {
        looseTextBuffer += serializeInlineNodes(el);
        continue;
      }
      flushLooseText();
      processElement(el);
    }
  }
  flushLooseText();

  return blocks.length > 0
    ? blocks
    : [{ id: makeBlockId(), type: "paragraph", text: "" }];
}

/** Converts inline Klientyora markdown markers (**bold**, *italic*, `code`, [link](url)) to clean HTML. */
function inlineMarkdownToHtml(text: string): string {
  const tokenRegex =
    /(\[[^\]]+\]\((?:https?:\/\/|\/)[^)\s]+\)|\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);

  return parts
    .map((part) => {
      if (!part) return "";
      const linkMatch = part.match(/^\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]+)\)$/);
      if (linkMatch) {
        const [, label, url] = linkMatch;
        return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
      }
      if (part.startsWith("***") && part.endsWith("***") && part.length > 6) {
        return `<strong><em>${escapeHtml(part.slice(3, -3))}</em></strong>`;
      }
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
        return `<strong>${escapeHtml(part.slice(2, -2))}</strong>`;
      }
      if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
        return `<em>${escapeHtml(part.slice(1, -1))}</em>`;
      }
      if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
        return `<code>${escapeHtml(part.slice(1, -1))}</code>`;
      }
      return escapeHtml(part).replace(/\n/g, "<br />");
    })
    .join("");
}

/** Builds clean editorial HTML for inserting an ALSO READ section cut inside Copy-Paste Editor. */
export function buildAlsoReadHtml(options: {
  mode: "manual" | "auto";
  articleSlug?: string;
  articleTitle?: string;
}): string {
  const modeAttr = options.mode === "manual" ? "manual" : "auto";
  const slugAttr = options.articleSlug?.trim() ?? "";
  const titleAttr = options.articleTitle?.trim() ?? "";
  const displayHeadline =
    modeAttr === "manual" && titleAttr
      ? escapeHtml(titleAttr)
      : "Auto-matched related story";
  return `<aside data-also-read="true" data-mode="${modeAttr}"${
    slugAttr ? ` data-slug="${escapeHtml(slugAttr)}"` : ""
  }${titleAttr ? ` data-title="${escapeHtml(titleAttr)}"` : ""}><strong>ALSO READ</strong> | ${displayHeadline}</aside>`;
}

/** Converts Structured Editor blocks into clean semantic HTML for the Copy-Paste Editor. */
export function articleBlocksToHtml(blocks: ArticleBlock[]): string {
  const chunks: string[] = [];

  for (const blk of blocks) {
    switch (blk.type) {
      case "h2":
        if (blk.text.trim()) chunks.push(`<h2>${escapeHtml(blk.text)}</h2>`);
        break;
      case "h3":
        if (blk.text.trim()) chunks.push(`<h3>${escapeHtml(blk.text)}</h3>`);
        break;
      case "paragraph":
        if (blk.text.trim()) {
          chunks.push(`<p>${inlineMarkdownToHtml(blk.text)}</p>`);
        }
        break;
      case "blockquote":
        if (blk.quote.trim()) {
          const attr = blk.attribution?.trim()
            ? `<footer>— ${escapeHtml(blk.attribution.trim())}</footer>`
            : "";
          chunks.push(
            `<blockquote><p>${inlineMarkdownToHtml(blk.quote)}</p>${attr}</blockquote>`
          );
        }
        break;
      case "unorderedList": {
        const items = blk.items.filter((i) => i.trim());
        if (items.length > 0) {
          chunks.push(
            `<ul>${items.map((i) => `<li>${inlineMarkdownToHtml(i)}</li>`).join("")}</ul>`
          );
        }
        break;
      }
      case "orderedList": {
        const items = blk.items.filter((i) => i.trim());
        if (items.length > 0) {
          chunks.push(
            `<ol>${items.map((i) => `<li>${inlineMarkdownToHtml(i)}</li>`).join("")}</ol>`
          );
        }
        break;
      }
      case "image":
        if (blk.src.trim()) {
          const cap = blk.caption?.trim()
            ? `<figcaption>${escapeHtml(blk.caption.trim())}</figcaption>`
            : "";
          chunks.push(
            `<figure><img src="${escapeHtml(blk.src.trim())}" alt="${escapeHtml(blk.alt || "")}" />${cap}</figure>`
          );
        }
        break;
      case "codeBlock":
        if (blk.code.trim()) {
          const langAttr = ` data-language="${escapeHtml(blk.language || "typescript")}"`;
          const fileAttr = blk.filename
            ? ` data-filename="${escapeHtml(blk.filename)}"`
            : "";
          chunks.push(
            `<pre${langAttr}${fileAttr}><code>${escapeHtml(blk.code)}</code></pre>`
          );
        }
        break;
      case "table": {
        const ths = blk.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
        const trs = blk.rows
          .map(
            (r) =>
              `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`
          )
          .join("");
        chunks.push(
          `<table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`
        );
        break;
      }
      case "callout":
        if (blk.title.trim() || blk.body.trim()) {
          chunks.push(
            `<aside data-callout="true"><p><strong>${escapeHtml(blk.title || "Note")}</strong></p><p>${inlineMarkdownToHtml(blk.body)}</p></aside>`
          );
        }
        break;
      case "expertCommentary":
        if (blk.quote.trim()) {
          chunks.push(
            `<blockquote><p>${escapeHtml(blk.quote)}</p><footer>— ${escapeHtml(blk.expertName || "Expert")}</footer></blockquote>`
          );
        }
        break;
      case "caseStudy":
        if (blk.title.trim() || blk.context.trim()) {
          chunks.push(
            `<aside data-callout="true"><p><strong>${escapeHtml(blk.title || "Case Study")}</strong></p><p>${escapeHtml(blk.context)}</p></aside>`
          );
        }
        break;
      case "alsoRead":
        chunks.push(
          buildAlsoReadHtml({
            mode: blk.mode,
            articleSlug: blk.articleSlug,
            articleTitle: blk.articleTitle,
          })
        );
        break;
    }
  }

  return chunks.join("");
}
