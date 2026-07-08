// Strict allowlist sanitizer for rendering AI-drafted email HTML in the app.
// Keeps only the tags the post-session agent is permitted to produce, strips
// every attribute, and drops everything else (script/style/iframe/on*…).
// Browser-only (uses DOMParser) — used for previews, never for storage.

const ALLOWED_TAGS = new Set([
  "P",
  "STRONG",
  "EM",
  "H2",
  "H3",
  "BLOCKQUOTE",
  "UL",
  "OL",
  "LI",
  "BR",
]);

export function sanitizeEmailHtml(raw: string): string {
  if (typeof window === "undefined") return "";
  const doc = new DOMParser().parseFromString(raw ?? "", "text/html");

  function clean(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) {
      const div = document.createElement("div");
      div.textContent = node.textContent ?? "";
      return div.innerHTML;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const el = node as Element;
    const inner = Array.from(el.childNodes).map(clean).join("");
    if (!ALLOWED_TAGS.has(el.tagName)) {
      // Unknown wrapper: keep its (cleaned) children, drop the tag itself.
      return inner;
    }
    const tag = el.tagName.toLowerCase();
    if (tag === "br") return "<br/>";
    return `<${tag}>${inner}</${tag}>`;
  }

  return Array.from(doc.body.childNodes).map(clean).join("");
}

// HTML → editable plain text (mirrors lib/emailHtml.htmlToPlainText, kept
// dependency-free for the client bundle).
export function htmlToEditableText(html: string): string {
  return (html ?? "")
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<\/(p|li|h\d|ul|ol|blockquote|div)>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
