import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createClient } from "@libsql/client";
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { getDb, schema } from "./db";
import {
  createDoc,
  DEFAULT_TITLE,
  deleteDoc,
  DocError,
  getDoc,
  listDocs,
  listShares,
  removeShare,
  setLinkAccess,
  updateDoc,
  upsertShare,
} from "./docs";
import { MAX_CONTENT_BYTES, MAX_TITLE_LENGTH, type ShareRole, type User } from "./types";

// getDocRole() uses the process-wide connection, so point it at a fresh file before first use.
process.env.DATABASE_URL = `file:${path.join(mkdtempSync(path.join(tmpdir(), "docs-test-")), "test.db")}`;

const mk = (id: string): User => ({ id, name: id, email: `${id}@test.local`, color: "#000000" });
const owner = mk("owner");
const editor = mk("editor");
const commenter = mk("commenter");
const viewer = mk("viewer");
const stranger = mk("stranger");
const people = { owner, editor, commenter, viewer, stranger };

async function status(p: Promise<unknown>): Promise<number> {
  try {
    await p;
    return 200;
  } catch (e) {
    if (e instanceof DocError) return e.status;
    throw e;
  }
}

let docId: string;

beforeAll(async () => {
  const db = await getDb();
  await db.insert(schema.users).values(Object.values(people));
  // Clerk now owns accounts (no start-up seed), so the share target is created here.
  await db.insert(schema.users).values({ id: "carol", name: "Carol Diaz", email: "carol@example.com", color: "#0f766e" });
});

beforeEach(async () => {
  docId = (await createDoc(owner, { title: "Plan", content: "<p>hi</p>" })).id;
  for (const [u, role] of [
    [editor, "editor"],
    [commenter, "commenter"],
    [viewer, "viewer"],
  ] as [User, ShareRole][]) {
    await upsertShare(owner, docId, { email: u.email, role });
  }
});

describe("role matrix", () => {
  const expected = {
    read: { owner: 200, editor: 200, commenter: 200, viewer: 200, stranger: 404 },
    patch: { owner: 200, editor: 200, commenter: 403, viewer: 403, stranger: 404 },
    share: { owner: 200, editor: 403, commenter: 403, viewer: 403, stranger: 404 },
    unshare: { owner: 200, editor: 403, commenter: 403, viewer: 403, stranger: 404 },
    listShares: { owner: 200, editor: 200, commenter: 200, viewer: 200, stranger: 404 },
    delete: { owner: 200, editor: 403, commenter: 403, viewer: 403, stranger: 404 },
  };
  for (const [name, u] of Object.entries(people)) {
    const who = name as keyof typeof people;
    test(`${who}: read`, async () => expect(await status(getDoc(u, docId))).toBe(expected.read[who]));
    test(`${who}: patch`, async () => expect(await status(updateDoc(u, docId, { title: "New" }))).toBe(expected.patch[who]));
    test(`${who}: share`, async () =>
      expect(await status(upsertShare(u, docId, { email: "carol@example.com", role: "viewer" }))).toBe(expected.share[who]));
    test(`${who}: remove share`, async () => expect(await status(removeShare(u, docId, viewer.id))).toBe(expected.unshare[who]));
    test(`${who}: list shares`, async () => expect(await status(listShares(u, docId))).toBe(expected.listShares[who]));
    test(`${who}: delete`, async () => expect(await status(deleteDoc(u, docId))).toBe(expected.delete[who]));
  }

  test("a document returns the caller's role", async () => {
    expect((await getDoc(owner, docId)).role).toBe("owner");
    expect((await getDoc(commenter, docId)).role).toBe("commenter");
  });

  test("a missing document is not found", async () => {
    expect(await status(getDoc(owner, crypto.randomUUID()))).toBe(404);
  });

  test("a deleted document is gone for everyone", async () => {
    await deleteDoc(owner, docId);
    expect(await status(getDoc(owner, docId))).toBe(404);
    expect(await status(getDoc(editor, docId))).toBe(404);
  });
});

describe("create and update", () => {
  test("defaults the title and sanitizes content", async () => {
    const doc = await createDoc(owner, { content: '<p onclick="x()">a</p><script>alert(1)</script><img src=x>' });
    expect(doc.title).toBe(DEFAULT_TITLE);
    expect(doc.content).toBe("<p>a</p>");
    expect(doc.ownerName).toBe("owner");
    expect((await createDoc(owner, {})).title).toBe(DEFAULT_TITLE);
  });

  test("patch sanitizes and bumps updatedAt", async () => {
    const before = await getDoc(owner, docId);
    await new Promise((r) => setTimeout(r, 5));
    const doc = await updateDoc(editor, docId, { content: "<h1>T</h1><iframe></iframe>" });
    expect(doc.content).toBe("<h1>T</h1>");
    expect(doc.title).toBe("Plan");
    expect(doc.role).toBe("editor");
    expect(doc.updatedAt).toBeGreaterThan(before.updatedAt);
  });

  test("rejects a title that is too long with 400", async () => {
    const long = "x".repeat(MAX_TITLE_LENGTH + 1);
    expect(await status(createDoc(owner, { title: long }))).toBe(400);
    expect(await status(updateDoc(owner, docId, { title: long }))).toBe(400);
    expect((await createDoc(owner, { title: "x".repeat(MAX_TITLE_LENGTH) })).title).toHaveLength(MAX_TITLE_LENGTH);
  });

  test("rejects content that is too large with 413", async () => {
    const big = "x".repeat(MAX_CONTENT_BYTES + 1);
    expect(await status(createDoc(owner, { content: big }))).toBe(413);
    expect(await status(updateDoc(owner, docId, { content: big }))).toBe(413);
  });

  test("rejects malformed bodies with 400", async () => {
    expect(await status(createDoc(owner, { title: 5 }))).toBe(400);
    expect(await status(updateDoc(owner, docId, null))).toBe(400);
  });
});

describe("listing", () => {
  test("owned and shared are separated with the right roles", async () => {
    const mine = await listDocs(owner);
    expect(mine.owned.some((d) => d.id === docId && d.role === "owner")).toBe(true);
    const theirs = await listDocs(commenter);
    expect(theirs.owned.some((d) => d.id === docId)).toBe(false);
    expect(theirs.shared.find((d) => d.id === docId)).toMatchObject({ role: "commenter", ownerName: "owner" });
    expect((await listDocs(stranger)).shared.some((d) => d.id === docId)).toBe(false);
  });
});

describe("sharing", () => {
  test("upsert changes the role", async () => {
    expect(await status(updateDoc(viewer, docId, { title: "v" }))).toBe(403);
    const share = await upsertShare(owner, docId, { email: viewer.email, role: "editor" });
    expect(share).toEqual({ userId: viewer.id, name: viewer.name, email: viewer.email, role: "editor" });
    expect((await getDoc(viewer, docId)).role).toBe("editor");
    expect(await status(updateDoc(viewer, docId, { title: "v" }))).toBe(200);
    const shares = await listShares(owner, docId);
    expect(shares.filter((s) => s.userId === viewer.id)).toEqual([share]);
  });

  test("email is matched case-insensitively", async () => {
    const share = await upsertShare(owner, docId, { email: "  Carol@Example.com ", role: "viewer" });
    expect(share.userId).toBe("carol");
  });

  test("removing a share removes access", async () => {
    await removeShare(owner, docId, editor.id);
    expect(await status(getDoc(editor, docId))).toBe(404);
    expect((await listDocs(editor)).shared.some((d) => d.id === docId)).toBe(false);
    expect((await listShares(owner, docId)).some((s) => s.userId === editor.id)).toBe(false);
  });

  test("unknown email is 404, sharing with self is 400, bad input is 400", async () => {
    expect(await status(upsertShare(owner, docId, { email: "nobody@test.local", role: "viewer" }))).toBe(404);
    expect(await status(upsertShare(owner, docId, { email: owner.email, role: "viewer" }))).toBe(400);
    expect(await status(upsertShare(owner, docId, { email: viewer.email, role: "owner" }))).toBe(400);
    expect(await status(upsertShare(owner, docId, { email: "not-an-email", role: "viewer" }))).toBe(400);
  });
});

describe("link access", () => {
  test("defaults to none, so strangers stay out", async () => {
    expect((await getDoc(owner, docId)).linkAccess).toBe("none");
    expect(await status(getDoc(stranger, docId))).toBe(404);
  });

  test("applies the link role to a signed-in stranger", async () => {
    expect(await setLinkAccess(owner, docId, { access: "commenter" })).toBe("commenter");
    const doc = await getDoc(stranger, docId);
    expect(doc).toMatchObject({ role: "commenter", linkAccess: "commenter" });
    expect(await status(updateDoc(stranger, docId, { title: "x" }))).toBe(403);
    await setLinkAccess(owner, docId, { access: "editor" });
    expect(await status(updateDoc(stranger, docId, { title: "x" }))).toBe(200);
    await setLinkAccess(owner, docId, { access: "none" });
    expect(await status(getDoc(stranger, docId))).toBe(404);
  });

  test("the effective role is the higher of share and link; the owner stays owner", async () => {
    await setLinkAccess(owner, docId, { access: "commenter" });
    expect((await getDoc(viewer, docId)).role).toBe("commenter");
    expect((await getDoc(editor, docId)).role).toBe("editor");
    expect((await getDoc(owner, docId)).role).toBe("owner");
    await setLinkAccess(owner, docId, { access: "editor" });
    expect((await getDoc(owner, docId)).role).toBe("owner");
  });

  test("a link role never grants share or delete", async () => {
    await setLinkAccess(owner, docId, { access: "editor" });
    for (const u of [stranger, viewer, editor]) {
      expect(await status(upsertShare(u, docId, { email: "carol@example.com", role: "viewer" }))).toBe(403);
      expect(await status(removeShare(u, docId, viewer.id))).toBe(403);
      expect(await status(setLinkAccess(u, docId, { access: "viewer" }))).toBe(403);
      expect(await status(deleteDoc(u, docId))).toBe(403);
    }
    expect((await getDoc(owner, docId)).linkAccess).toBe("editor");
  });

  test("only someone who can share may change it, with a valid value", async () => {
    for (const u of [editor, commenter, viewer]) expect(await status(setLinkAccess(u, docId, { access: "editor" }))).toBe(403);
    expect(await status(setLinkAccess(stranger, docId, { access: "editor" }))).toBe(404);
    for (const access of ["owner", "public", "", null]) expect(await status(setLinkAccess(owner, docId, { access }))).toBe(400);
    expect(await status(setLinkAccess(owner, docId, {}))).toBe(400);
    expect((await getDoc(owner, docId)).linkAccess).toBe("none");
  });

  test("an existing database gains the column with every document restricted", async () => {
    const url = `file:${path.join(mkdtempSync(path.join(tmpdir(), "docs-migrate-")), "old.db")}`;
    const old = createClient({ url });
    await old.executeMultiple(`
      CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, color TEXT NOT NULL);
      CREATE TABLE documents (id TEXT PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL DEFAULT '', ydoc BLOB, owner_id TEXT NOT NULL REFERENCES users(id), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
      INSERT INTO users VALUES ('u', 'u', 'u@test.local', '#000000');
      INSERT INTO documents (id, title, owner_id, created_at, updated_at) VALUES ('d', 'Old', 'u', 1, 1);
    `);
    old.close();
    await getDb(url);
    const db = await getDb(url); // a second start-up must not fail
    expect(await db.select({ linkAccess: schema.documents.linkAccess }).from(schema.documents)).toEqual([{ linkAccess: "none" }]);
  });
});
