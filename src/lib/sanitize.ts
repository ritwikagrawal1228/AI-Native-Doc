import sanitize from "sanitize-html";

// The only tags the editor produces. Everything else is dropped on write.
export function sanitizeHtml(html: string): string {
  return sanitize(html, {
    allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "s", "h1", "h2", "h3", "ul", "ol", "li", "blockquote", "code", "pre", "hr"],
    allowedAttributes: {},
  });
}
