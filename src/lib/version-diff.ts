import { diffWords } from "diff";

// No server imports here, so the history panel can use it in the browser.

export interface DiffSegment {
  value: string;
  added: boolean;
  removed: boolean;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** Text content of sanitized HTML, with block boundaries kept as line breaks. */
export function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|h[1-6]|li|blockquote|pre|div|tr)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === "#") {
        const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : m;
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .trim();
}

/** Word-level changes from version a to version b, on their text content. */
export function diffVersions(aHtml: string, bHtml: string): DiffSegment[] {
  return diffWords(htmlToText(aHtml), htmlToText(bHtml)).map((c) => ({
    value: c.value,
    added: c.added,
    removed: c.removed,
  }));
}
