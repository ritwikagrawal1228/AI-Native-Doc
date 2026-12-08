import { beforeAll, expect, test, vi } from "vitest";
import * as Y from "yjs";
import { getDb, schema } from "../lib/db";
import { CLERK_SESSION_COOKIE } from "../lib/session";
import { authenticate, htmlToYdoc, loadDocument, storeDocument, ydocToHtml } from "./collab";
import { eq } from "drizzle-orm";

// Clerk session tokens without network: "valid-<id>" verifies as user <id>, anything else is rejected.
vi.mock("@clerk/backend", () => ({
  verifyToken: async (token: string) => {
    if (!token.startsWith("valid-")) throw new Error("invalid token");
    return { sub: token.slice(6) };
  },
  createClerkClient: () => {
    throw new Error("no Clerk API in tests");
  },
}));
const sessionCookie = (id: string) => `${CLERK_SESSION_COOKIE}=valid-${id}`;

// session.ts and access.ts use the process-wide connection; point it at a fresh in-memory database.
(globalThis as unknown as { __db?: ReturnType<typeof getDb> }).__db = getDb("file::memory:");

const HTML = "<h1>Title</h1><p>Hello <strong>bold</strong> <em>it</em> <u>under</u></p><ul><li><p>one</p></li></ul>";
const DOC_ID = "doc-collab-test";
const cookies: Record<string, string> = {};

beforeAll(async () => {
  const db = await getDb();
  await db.insert(schema.users).values([
    { id: "alice", name: "Alice Chen", email: "alice@example.com", color: "#1f4fd1" },
    { id: "bob", name: "Bob Ortiz", email: "bob@example.com", color: "#b4530a" },
    { id: "carol", name: "Carol Diaz", email: "carol@example.com", color: "#0f766e" },
  ]);
  await db.insert(schema.documents).values({ id: DOC_ID, title: "T", content: HTML, ownerId: "alice", createdAt: 1, updatedAt: 1 });
  await db.insert(schema.shares).values([
    { docId: DOC_ID, userId: "bob", role: "viewer" },
    { docId: DOC_ID, userId: "carol", role: "editor" },
  ]);
  for (const id of ["alice", "bob", "carol"]) cookies[id] = `other=1; ${sessionCookie(id)}`;
});

function connect(cookie: string | null) {
  const connectionConfig = { readOnly: false, isAuthenticated: false };
  const requestHeaders = new Headers(cookie ? { cookie } : {});
  return { connectionConfig, run: () => authenticate({ documentName: DOC_ID, requestHeaders, connectionConfig }) };
}

test("seeding from HTML round-trips to the same HTML", () => {
  expect(ydocToHtml(htmlToYdoc(HTML))).toBe(HTML);
});

test("owner and editor are read-write", async () => {
  for (const id of ["alice", "carol"]) {
    const c = connect(cookies[id]);
    await expect(c.run()).resolves.toMatchObject({ user: { id } });
    expect(c.connectionConfig.readOnly).toBe(false);
  }
});

test("a viewer connection is read-only", async () => {
  const c = connect(cookies.bob);
  await expect(c.run()).resolves.toMatchObject({ user: { id: "bob" }, role: "viewer" });
  expect(c.connectionConfig.readOnly).toBe(true);
});

test("a stranger and a signed-out client are rejected", async () => {
  const db = await getDb();
  await db.insert(schema.users).values({ id: "dave", name: "Dave", email: "dave@example.com", color: "#000000" });
  const stranger = sessionCookie("dave");
  await expect(connect(stranger).run()).rejects.toThrow("no access");
  await expect(connect(null).run()).rejects.toThrow("not signed in");
  await expect(connect(`${CLERK_SESSION_COOKIE}=bogus`).run()).rejects.toThrow("not signed in");
});

test("load seeds from content, store writes ydoc and sanitized HTML back", async () => {
  const doc = new Y.Doc();
  await loadDocument({ documentName: DOC_ID, document: doc });
  expect(ydocToHtml(doc)).toBe(HTML);

  const para = new Y.XmlElement("paragraph");
  para.insert(0, [new Y.XmlText("added")]);
  doc.getXmlFragment("default").push([para]);
  await storeDocument({ documentName: DOC_ID, document: doc });

  const db = await getDb();
  const [row] = await db.select().from(schema.documents).where(eq(schema.documents.id, DOC_ID));
  expect(row.content).toBe(`${HTML}<p>added</p>`);
  expect(row.updatedAt).toBeGreaterThan(1);

  const reloaded = new Y.Doc();
  await loadDocument({ documentName: DOC_ID, document: reloaded });
  expect(ydocToHtml(reloaded)).toBe(`${HTML}<p>added</p>`);
});

test("an unseeded empty document loads with exactly one paragraph", async () => {
  const db = await getDb();
  await db.insert(schema.documents).values({ id: "doc-empty", title: "E", content: "", ownerId: "alice", createdAt: 1, updatedAt: 1 });
  const doc = new Y.Doc();
  await loadDocument({ documentName: "doc-empty", document: doc });
  const fragment = doc.getXmlFragment("default");
  expect(fragment.length).toBe(1);
  expect((fragment.get(0) as Y.XmlElement).nodeName).toBe("paragraph");
});
