"use client";

import { useMemo, useRef, useState } from "react";

const FONT_SIZES = [
  { label: "ขนาดตัวอักษร", value: "" },
  { label: "12", value: "12px" },
  { label: "14", value: "14px" },
  { label: "16", value: "16px" },
  { label: "18", value: "18px" },
  { label: "20", value: "20px" },
  { label: "24", value: "24px" },
  { label: "28", value: "28px" },
  { label: "32", value: "32px" },
] as const;

const TEXT_COLORS = [
  { label: "Deep Teal", value: "#0B1F33" },
  { label: "Charcoal", value: "#3B3B3B" },
  { label: "Body", value: "#555555" },
  { label: "Teal", value: "#0B6660" },
  { label: "Lime", value: "#A3CE39" },
  { label: "Red", value: "#C62828" },
  { label: "Blue", value: "#1565C0" },
  { label: "White", value: "#FFFFFF" },
] as const;

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function normalizeColor(value: string): string | null {
  const raw = value.trim().toLowerCase();
  if (!raw) return null;
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw)) return raw;
  const rgb = raw.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/);
  if (rgb) {
    const hex = rgb
      .slice(1)
      .map((part) => Number(part).toString(16).padStart(2, "0"))
      .join("");
    return `#${hex}`;
  }
  return null;
}

function normalizeFontSize(value: string): string | null {
  const raw = value.trim().toLowerCase();
  if (!raw) return null;
  if (/^\d+(\.\d+)?(px|rem|em)$/.test(raw)) return raw;
  return null;
}

function styleFromElement(el: HTMLElement): string {
  const parts: string[] = [];
  const color = normalizeColor(el.style.color || el.getAttribute("color") || "");
  const fontSize = normalizeFontSize(el.style.fontSize || "");
  if (color) parts.push(`color: ${color}`);
  if (fontSize) parts.push(`font-size: ${fontSize}`);
  return parts.join("; ");
}

function wrapStyledMarkdown(children: string, style: string) {
  if (!style || !children) return children;
  return `<span style="${style}">${children}</span>`;
}

function inlineMarkdown(value: string) {
  // Allow previously saved styled spans through; escape everything else first via placeholders.
  const spans: string[] = [];
  let text = value.replace(/<span\s+style="([^"]*)">([\s\S]*?)<\/span>/gi, (_, style: string, inner: string) => {
    const parts: string[] = [];
    const colorMatch = style.match(/color\s*:\s*([^;]+)/i);
    const sizeMatch = style.match(/font-size\s*:\s*([^;]+)/i);
    const color = colorMatch ? normalizeColor(colorMatch[1]) : null;
    const fontSize = sizeMatch ? normalizeFontSize(sizeMatch[1]) : null;
    if (color) parts.push(`color: ${color}`);
    if (fontSize) parts.push(`font-size: ${fontSize}`);
    if (!parts.length) return inner;
    const token = `\u0000SPAN${spans.length}\u0000`;
    spans.push(`<span style="${parts.join("; ")}">${inlineMarkdown(inner)}</span>`);
    return token;
  });

  text = escapeHtml(text);
  text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" />');
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  text = text.replace(/\u0000SPAN(\d+)\u0000/g, (_, index: string) => spans[Number(index)] || "");
  return text;
}

function markdownToHtml(source: string) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let listItems: string[] = [];

  const flushList = () => {
    if (!listItems.length) return;
    html.push(`<ul>${listItems.map((item) => `<li>${inlineMarkdown(item)}</li>`).join("")}</ul>`);
    listItems = [];
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flushList();
      continue;
    }
    if (line.startsWith("- ")) {
      listItems.push(line.slice(2));
      continue;
    }
    flushList();
    if (line.startsWith("###### ")) html.push(`<h6>${inlineMarkdown(line.slice(7))}</h6>`);
    else if (line.startsWith("##### ")) html.push(`<h5>${inlineMarkdown(line.slice(6))}</h5>`);
    else if (line.startsWith("#### ")) html.push(`<h4>${inlineMarkdown(line.slice(5))}</h4>`);
    else if (line.startsWith("### ")) html.push(`<h3>${inlineMarkdown(line.slice(4))}</h3>`);
    else if (line.startsWith("## ")) html.push(`<h2>${inlineMarkdown(line.slice(3))}</h2>`);
    else if (line.startsWith("# ")) html.push(`<h1>${inlineMarkdown(line.slice(2))}</h1>`);
    else html.push(`<p>${inlineMarkdown(line)}</p>`);
  }
  flushList();
  return html.join("");
}

function inlineHtmlToMarkdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent || "").replace(/\s+/g, " ");
  if (!(node instanceof HTMLElement)) return "";

  const children = Array.from(node.childNodes).map(inlineHtmlToMarkdown).join("");
  const tag = node.tagName.toLowerCase();
  if (tag === "strong" || tag === "b") return `**${children}**`;
  if (tag === "em" || tag === "i") return `*${children}*`;
  if (tag === "u") return children;
  if (tag === "a") return `[${children || "ลิงก์"}](${node.getAttribute("href") || "/path"})`;
  if (tag === "img") return `![${node.getAttribute("alt") || "รูป"}](${node.getAttribute("src") || "/media/cms/example.jpg"})`;
  if (tag === "br") return "\n";
  if (tag === "span" || tag === "font") {
    const style = styleFromElement(node);
    return wrapStyledMarkdown(children, style);
  }
  return children;
}

function htmlToMarkdown(root: HTMLElement): string {
  const blocks: string[] = [];
  const pushParagraph = (text: string) => {
    const cleaned = text.replace(/\u00a0/g, " ").trim();
    if (cleaned) blocks.push(cleaned);
  };

  Array.from(root.childNodes).forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      pushParagraph(node.textContent || "");
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    const tag = node.tagName.toLowerCase();
    if (tag === "h1") blocks.push(`# ${inlineHtmlToMarkdown(node).trim()}`);
    else if (tag === "h2") blocks.push(`## ${inlineHtmlToMarkdown(node).trim()}`);
    else if (tag === "h3") blocks.push(`### ${inlineHtmlToMarkdown(node).trim()}`);
    else if (tag === "h4") blocks.push(`#### ${inlineHtmlToMarkdown(node).trim()}`);
    else if (tag === "h5") blocks.push(`##### ${inlineHtmlToMarkdown(node).trim()}`);
    else if (tag === "h6") blocks.push(`###### ${inlineHtmlToMarkdown(node).trim()}`);
    else if (tag === "ul" || tag === "ol") {
      const items = Array.from(node.querySelectorAll(":scope > li")).map((li) => `- ${inlineHtmlToMarkdown(li).trim() || "รายการ"}`);
      if (items.length) blocks.push(items.join("\n"));
    } else if (tag === "p" || tag === "div") pushParagraph(inlineHtmlToMarkdown(node));
    else pushParagraph(inlineHtmlToMarkdown(node));
  });

  return blocks.join("\n\n").trim();
}

function runVisualCommand(command: string, value?: string) {
  document.execCommand(command, false, value);
}

function applyInlineStyle(styles: Partial<{ color: string; fontSize: string }>) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return;

  const range = selection.getRangeAt(0);
  if (range.collapsed) {
    const span = document.createElement("span");
    if (styles.color) span.style.color = styles.color;
    if (styles.fontSize) span.style.fontSize = styles.fontSize;
    span.appendChild(document.createTextNode("\u200b"));
    range.insertNode(span);
    selection.removeAllRanges();
    const next = document.createRange();
    next.selectNodeContents(span);
    next.collapse(false);
    selection.addRange(next);
    return;
  }

  const span = document.createElement("span");
  if (styles.color) span.style.color = styles.color;
  if (styles.fontSize) span.style.fontSize = styles.fontSize;

  try {
    range.surroundContents(span);
  } catch {
    const fragment = range.extractContents();
    span.appendChild(fragment);
    range.insertNode(span);
  }

  selection.removeAllRanges();
  const next = document.createRange();
  next.selectNodeContents(span);
  selection.addRange(next);
}

function ToolButton({
  label,
  title,
  active,
  mark,
  onClick,
}: {
  label: string;
  title: string;
  active?: boolean;
  mark?: "bold" | "italic" | "underline";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`crm-rte-btn${active ? " is-active" : ""}${mark ? ` is-${mark}` : ""}`}
      title={title}
      aria-label={title}
      aria-pressed={active || undefined}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function ToolDivider() {
  return <span className="crm-rte-divider" aria-hidden="true" />;
}

export function MarkdownBodyEditor({
  name,
  defaultValue,
  placeholder,
}: {
  name: string;
  defaultValue?: string;
  placeholder?: string;
  rows?: number;
}) {
  const visualRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState(defaultValue ?? "");
  const [active, setActive] = useState({ bold: false, italic: false, ul: false });
  const [textColor, setTextColor] = useState("#0B1F33");
  const visualSeed = useMemo(() => markdownToHtml(defaultValue ?? "") || "<p><br></p>", [defaultValue]);

  function syncFromVisual() {
    const el = visualRef.current;
    if (!el) return;
    setDraft(htmlToMarkdown(el));
    refreshActive();
  }

  function refreshActive() {
    try {
      setActive({
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        ul: document.queryCommandState("insertUnorderedList"),
      });
    } catch {
      // ignore
    }
  }

  function runVisual(action: () => void) {
    visualRef.current?.focus();
    action();
    syncFromVisual();
  }

  function applyBlock(tag: "p" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6") {
    runVisual(() => runVisualCommand("formatBlock", tag));
  }

  function applyFontSize(size: string) {
    if (!size) return;
    runVisual(() => applyInlineStyle({ fontSize: size }));
  }

  function applyTextColor(color: string) {
    const next = normalizeColor(color) || color;
    setTextColor(next);
    runVisual(() => {
      runVisualCommand("styleWithCSS", "true");
      runVisualCommand("foreColor", next);
    });
  }

  function insertVisualLink() {
    const href = window.prompt("ใส่ลิงก์ (เช่น /insights หรือ https://...)", "https://");
    if (!href) return;
    runVisual(() => runVisualCommand("createLink", href.trim()));
  }

  function insertVisualImage() {
    const src = window.prompt("ที่อยู่รูป (เช่น /media/cms/example.jpg)", "/media/cms/");
    if (!src) return;
    const alt = window.prompt("คำอธิบายรูป", "รูปประกอบบทความ") || "รูปประกอบบทความ";
    runVisual(() => {
      runVisualCommand("insertHTML", `<img src="${escapeHtml(src.trim())}" alt="${escapeHtml(alt)}" />`);
    });
  }

  return (
    <div className="crm-rte">
      <div className="crm-rte-toolbar" role="toolbar" aria-label="Rich text toolbar">
        <div className="crm-rte-tools">
          <div className="crm-rte-group">
            <ToolButton label="↶" title="Undo" onClick={() => runVisual(() => runVisualCommand("undo"))} />
            <ToolButton label="↷" title="Redo" onClick={() => runVisual(() => runVisualCommand("redo"))} />
          </div>
          <ToolDivider />
          <div className="crm-rte-group">
            <label className="crm-rte-select-wrap">
              <select
                className="crm-rte-select"
                aria-label="รูปแบบข้อความ"
                defaultValue="p"
                onMouseDown={(event) => event.stopPropagation()}
                onChange={(event) => {
                  const value = event.target.value as "p" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
                  applyBlock(value);
                  event.currentTarget.value = "p";
                }}
              >
                <option value="p">ย่อหน้า</option>
                <option value="h1">H1</option>
                <option value="h2">H2</option>
                <option value="h3">H3</option>
                <option value="h4">H4</option>
                <option value="h5">H5</option>
                <option value="h6">H6</option>
              </select>
            </label>
            <label className="crm-rte-select-wrap">
              <select
                className="crm-rte-select crm-rte-select-size"
                aria-label="ขนาดตัวอักษร"
                defaultValue=""
                onMouseDown={(event) => event.stopPropagation()}
                onChange={(event) => {
                  applyFontSize(event.target.value);
                  event.currentTarget.value = "";
                }}
              >
                {FONT_SIZES.map((size) => (
                  <option key={size.label} value={size.value} disabled={!size.value}>
                    {size.value ? size.label : size.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <ToolDivider />
          <div className="crm-rte-group">
            <ToolButton label="B" title="ตัวหนา" mark="bold" active={active.bold} onClick={() => runVisual(() => runVisualCommand("bold"))} />
            <ToolButton label="I" title="ตัวเอียง" mark="italic" active={active.italic} onClick={() => runVisual(() => runVisualCommand("italic"))} />
            <ToolButton label="U" title="ขีดเส้นใต้" mark="underline" onClick={() => runVisual(() => runVisualCommand("underline"))} />
          </div>
          <ToolDivider />
          <div className="crm-rte-group crm-rte-color-group">
            <span className="crm-rte-color-label" aria-hidden="true" style={{ color: textColor, borderBottomColor: textColor }}>
              A
            </span>
            <div className="crm-rte-swatches" role="group" aria-label="สีตัวอักษร">
              {TEXT_COLORS.map((swatch) => (
                <button
                  key={swatch.value}
                  type="button"
                  className={`crm-rte-swatch${textColor.toLowerCase() === swatch.value.toLowerCase() ? " is-active" : ""}`}
                  title={swatch.label}
                  aria-label={`สี ${swatch.label}`}
                  style={{ background: swatch.value }}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => applyTextColor(swatch.value)}
                />
              ))}
            </div>
            <label className="crm-rte-color-picker" title="เลือกสีเอง">
              <span className="crm-rte-color-picker-text">สี</span>
              <input
                type="color"
                aria-label="เลือกสีตัวอักษร"
                value={normalizeColor(textColor) || "#0B1F33"}
                onMouseDown={(event) => event.preventDefault()}
                onChange={(event) => applyTextColor(event.target.value)}
              />
            </label>
          </div>
          <ToolDivider />
          <div className="crm-rte-group">
            <ToolButton label="• List" title="รายการ" active={active.ul} onClick={() => runVisual(() => runVisualCommand("insertUnorderedList"))} />
            <ToolButton label="1. List" title="รายการเลข" onClick={() => runVisual(() => runVisualCommand("insertOrderedList"))} />
          </div>
          <ToolDivider />
          <div className="crm-rte-group">
            <ToolButton label="Link" title="แทรกลิงก์" onClick={insertVisualLink} />
            <ToolButton label="Image" title="แทรกรูป" onClick={insertVisualImage} />
            <ToolButton label="Clear" title="ล้างรูปแบบ" onClick={() => runVisual(() => runVisualCommand("removeFormat"))} />
          </div>
        </div>
      </div>

      <div className="crm-rte-surface">
        <input type="hidden" name={name} value={draft} />
        <div
          ref={visualRef}
          className="crm-rte-visual"
          contentEditable
          role="textbox"
          aria-multiline="true"
          aria-label="Rich text editor"
          data-placeholder={placeholder || "พิมพ์เนื้อหาบทความที่นี่..."}
          suppressContentEditableWarning
          dangerouslySetInnerHTML={{ __html: visualSeed }}
          onInput={syncFromVisual}
          onBlur={syncFromVisual}
          onKeyUp={refreshActive}
          onMouseUp={refreshActive}
        />
      </div>
    </div>
  );
}
