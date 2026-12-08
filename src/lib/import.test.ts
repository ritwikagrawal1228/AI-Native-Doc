import { expect, test } from "vitest";
import { exportFileName, fileToHtml, htmlToMarkdown, ImportError, titleFromFileName } from "./import";
import { MAX_UPLOAD_BYTES } from "./types";

async function importError(name: string, data: Buffer): Promise<ImportError> {
  try {
    await fileToHtml(name, data);
  } catch (e) {
    if (e instanceof ImportError) return e;
    throw e;
  }
  throw new Error("expected an ImportError");
}

test("markdown with a heading and a list imports to h1 and ul", async () => {
  const html = await fileToHtml("notes.md", Buffer.from("# Title\n\n- one\n- two\n\n<script>alert(1)</script>"));
  expect(html).toContain("<h1>Title</h1>");
  expect(html).toMatch(/<ul>\s*<li>one<\/li>\s*<li>two<\/li>\s*<\/ul>/);
  expect(html).not.toContain("script");
});

test("text imports as escaped paragraphs", async () => {
  const html = await fileToHtml("a.TXT", Buffer.from("first line\nsecond <b>\r\n\r\nnext para"));
  expect(html).toBe("<p>first line<br />second &lt;b&gt;</p><p>next para</p>");
});

test("a .pdf is rejected with the supported types", async () => {
  const e = await importError("report.pdf", Buffer.from("%PDF-1.4"));
  expect(e.status).toBe(400);
  expect(e.message).toContain(".txt, .md, .docx");
});

test("a file over the limit is rejected with 413", async () => {
  const e = await importError("big.txt", Buffer.alloc(MAX_UPLOAD_BYTES + 1, "a"));
  expect(e.status).toBe(413);
});

test("an unreadable .docx is rejected", async () => {
  expect((await importError("broken.docx", Buffer.from("not a zip"))).status).toBe(400);
});

test("title from file name", () => {
  expect(titleFromFileName("Meeting notes.md")).toBe("Meeting notes");
  expect(titleFromFileName("C:\\x\\plan.v2.docx")).toBe("plan.v2");
  expect(titleFromFileName(".md")).toBe(".md");
  expect(titleFromFileName("   .txt")).toBe("Untitled");
});

test("export helpers", () => {
  expect(htmlToMarkdown("<h1>Hi</h1><ul><li>a</li></ul>")).toBe("# Hi\n\n-   a");
  expect(exportFileName('My "doc"/../x', "md")).toBe("My _doc_.._x.md");
  expect(exportFileName("???", "html")).toBe("document.html");
});
