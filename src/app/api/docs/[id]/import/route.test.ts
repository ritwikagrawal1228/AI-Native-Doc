import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";
import { getCurrentUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { createDoc, upsertShare } from "@/lib/docs";
import { MAX_UPLOAD_BYTES, type User } from "@/lib/types";
import { POST as importNew } from "../../../import/route";
import { POST } from "./route";

vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn() }));
process.env.DATABASE_URL = `file:${path.join(mkdtempSync(path.join(tmpdir(), "import-route-test-")), "test.db")}`;

const mk = (id: string): User => ({ id, name: id, email: `${id}@test.local`, color: "#000000" });
const owner = mk("owner");
const editor = mk("editor");
const viewer = mk("viewer");
const stranger = mk("stranger");
let docId: string;

function as(user: User | null) {
  vi.mocked(getCurrentUser).mockResolvedValue(user as Awaited<ReturnType<typeof getCurrentUser>>);
}

function upload(name: string, data: string | Buffer) {
  const body = new FormData();
  body.set("file", new File([new Uint8Array(Buffer.from(data))], name));
  return new Request("http://test/api", { method: "POST", body });
}

function parse(name: string, data: string | Buffer) {
  return POST(upload(name, data), { params: Promise.resolve({ id: docId }) } as Parameters<typeof POST>[1]);
}

beforeAll(async () => {
  const db = await getDb();
  await db.insert(schema.users).values([owner, editor, viewer, stranger]);
});

beforeEach(async () => {
  docId = (await createDoc(owner, { title: "Plan", content: "<p>hi</p>" })).id;
  await upsertShare(owner, docId, { email: editor.email, role: "editor" });
  await upsertShare(owner, docId, { email: viewer.email, role: "viewer" });
});

test("an editor gets parsed HTML for .md and .txt, and the document is unchanged", async () => {
  as(editor);
  const md = await parse("notes.md", "# Title\n\n- one\n\n<script>alert(1)</script>");
  expect(md.status).toBe(200);
  const { html } = await md.json();
  expect(html).toContain("<h1>Title</h1>");
  expect(html).not.toContain("script");
  const txt = await parse("a.txt", "first\n\nsecond");
  expect(await txt.json()).toEqual({ html: "<p>first</p><p>second</p>" });
  const db = await getDb();
  expect((await db.select().from(schema.documents)).find((d) => d.id === docId)?.content).toBe("<p>hi</p>");
});

test("an unsupported type is 400 and an oversized file is 413", async () => {
  as(owner);
  const pdf = await parse("report.pdf", "%PDF-1.4");
  expect(pdf.status).toBe(400);
  expect((await pdf.json()).error).toContain(".txt, .md, .docx");
  expect((await parse("big.txt", Buffer.alloc(MAX_UPLOAD_BYTES + 1, "a"))).status).toBe(413);
});

test("signed out 401, stranger 404, viewer 403", async () => {
  as(null);
  expect((await parse("a.txt", "x")).status).toBe(401);
  as(stranger);
  expect((await parse("a.txt", "x")).status).toBe(404);
  as(viewer);
  expect((await parse("a.txt", "x")).status).toBe(403);
});

test("importing as a new document still creates one", async () => {
  as(owner);
  const res = await importNew(upload("Meeting notes.md", "# Hi"));
  expect(res.status).toBe(201);
  const { doc } = await res.json();
  expect(doc).toMatchObject({ title: "Meeting notes", content: "<h1>Hi</h1>\n", role: "owner" });
});
