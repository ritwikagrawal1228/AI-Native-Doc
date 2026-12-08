import mammoth from "mammoth";
import { marked } from "marked";
import TurndownService from "turndown";
import { sanitizeHtml } from "./sanitize";
import { IMPORT_EXTENSIONS, MAX_TITLE_LENGTH, MAX_UPLOAD_BYTES } from "./types";

export class ImportError extends Error {
  constructor(
    public status: 400 | 413,
    message: string,
  ) {
    super(message);
  }
}

type Extension = (typeof IMPORT_EXTENSIONS)[number];

function extensionOf(fileName: string): Extension {
  const dot = fileName.lastIndexOf(".");
  const ext = dot >= 0 ? fileName.slice(dot).toLowerCase() : "";
  const match = IMPORT_EXTENSIONS.find((e) => e === ext);
  if (!match) throw new ImportError(400, `Unsupported file type. Supported types: ${IMPORT_EXTENSIONS.join(", ")}`);
  return match;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Plain text: blank lines separate paragraphs, single newlines become line breaks. */
function textToHtml(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/** The document title for an uploaded file: its name without the extension. */
export function titleFromFileName(fileName: string): string {
  const base = fileName.replace(/^.*[\\/]/, "");
  const dot = base.lastIndexOf(".");
  const title = (dot > 0 ? base.slice(0, dot) : base).trim().slice(0, MAX_TITLE_LENGTH);
  return title || "Untitled";
}

/** Converts an uploaded .txt, .md or .docx file to sanitized HTML. Throws ImportError (400, 413). */
export async function fileToHtml(fileName: string, data: Buffer): Promise<string> {
  const ext = extensionOf(fileName);
  if (data.byteLength > MAX_UPLOAD_BYTES) throw new ImportError(413, `File is larger than ${MAX_UPLOAD_BYTES / 1_000_000} MB`);
  if (ext === ".docx") {
    try {
      const result = await mammoth.convertToHtml({ buffer: data });
      return sanitizeHtml(result.value);
    } catch {
      throw new ImportError(400, "Could not read the .docx file");
    }
  }
  const text = data.toString("utf8");
  if (ext === ".md") return sanitizeHtml(marked.parse(text, { async: false }));
  return sanitizeHtml(textToHtml(text));
}

export function htmlToMarkdown(html: string): string {
  return new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-" }).turndown(html);
}

export function htmlDocument(title: string, html: string): string {
  return `<!DOCTYPE html>\n<html>\n<head>\n<meta charset="utf-8">\n<title>${escapeHtml(title)}</title>\n</head>\n<body>\n${html}\n</body>\n</html>\n`;
}

/** A download file name made only of safe characters, with the given extension. */
export function exportFileName(title: string, ext: "md" | "html"): string {
  const base = title
    .replace(/[^A-Za-z0-9 ._-]+/g, "_")
    .replace(/^[\s._]+|[\s._]+$/g, "")
    .slice(0, 100);
  return `${base || "document"}.${ext}`;
}
