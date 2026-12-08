import { beforeEach, describe, expect, test } from "vitest";
import { CommentError, createComment, createCommentBody, deleteComment, listThreads, setResolved } from "./comments";
import { getDb, schema, type Db } from "./db";
import { MAX_COMMENT_LENGTH, type Role } from "./types";

let db: Db;
const docId = "doc1";
const alice = { id: "alice", name: "Alice Chen" };
const bob = { id: "bob", name: "Bob Ortiz" };

beforeEach(async () => {
  db = await getDb(":memory:");
  // Clerk now owns accounts (no start-up seed), so the tests create their users.
  await db.insert(schema.users).values([
    { id: "alice", name: "Alice Chen", email: "alice@example.com", color: "#1f4fd1" },
    { id: "bob", name: "Bob Ortiz", email: "bob@example.com", color: "#b4530a" },
    { id: "carol", name: "Carol Diaz", email: "carol@example.com", color: "#0f766e" },
  ]);
  await db.insert(schema.documents).values({ id: docId, title: "T", content: "", ownerId: "alice", createdAt: 1, updatedAt: 1 });
});

async function status(p: Promise<unknown>): Promise<number> {
  try {
    await p;
    return 200;
  } catch (e) {
    if (e instanceof CommentError) return e.status;
    throw e;
  }
}

describe("permission matrix", () => {
  const roles: (Role | null)[] = ["owner", "editor", "commenter", "viewer", null];
  const expected: Record<string, { read: number; post: number; resolve: number }> = {
    owner: { read: 200, post: 200, resolve: 200 },
    editor: { read: 200, post: 200, resolve: 200 },
    commenter: { read: 200, post: 200, resolve: 200 },
    viewer: { read: 200, post: 403, resolve: 403 },
    null: { read: 404, post: 404, resolve: 404 },
  };
  for (const role of roles) {
    test(`role ${role}`, async () => {
      const root = await createComment(db, docId, "owner", alice, { body: "root" });
      const want = expected[String(role)];
      expect(await status(listThreads(db, docId, role))).toBe(want.read);
      expect(await status(createComment(db, docId, role, bob, { body: "hi" }))).toBe(want.post);
      expect(await status(setResolved(db, docId, role, root.id, true))).toBe(want.resolve);
    });
  }

  test("delete: author or owner only", async () => {
    const byAlice = await createComment(db, docId, "owner", alice, { body: "a" });
    const byBob = await createComment(db, docId, "commenter", bob, { body: "b" });
    expect(await status(deleteComment(db, docId, "commenter", bob.id, byAlice.id))).toBe(403);
    expect(await status(deleteComment(db, docId, "editor", bob.id, byAlice.id))).toBe(403);
    expect(await status(deleteComment(db, docId, null, bob.id, byBob.id))).toBe(404);
    expect(await status(deleteComment(db, docId, "commenter", bob.id, byBob.id))).toBe(200);
    expect(await status(deleteComment(db, docId, "owner", alice.id, byAlice.id))).toBe(200);
    expect(await listThreads(db, docId, "owner")).toEqual([]);
  });

  test("owner can delete another user's comment", async () => {
    const byBob = await createComment(db, docId, "commenter", bob, { body: "b" });
    expect(await status(deleteComment(db, docId, "owner", alice.id, byBob.id))).toBe(200);
  });
});

test("threads, replies and cascading delete", async () => {
  const root = await createComment(db, docId, "owner", alice, { body: "root", quote: "selected" });
  const reply = await createComment(db, docId, "commenter", bob, { body: "reply", parentId: root.id, quote: "ignored" });
  expect(reply.parentId).toBe(root.id);
  expect(reply.quote).toBeNull();
  const threads = await listThreads(db, docId, "viewer");
  expect(threads).toHaveLength(1);
  expect(threads[0].quote).toBe("selected");
  expect(threads[0].replies.map((r) => r.body)).toEqual(["reply"]);
  expect(threads[0].replies[0].authorName).toBe("Bob Ortiz");
  const resolved = await setResolved(db, docId, "commenter", root.id, true);
  expect(resolved.resolved).toBe(true);
  expect(await status(setResolved(db, docId, "owner", reply.id, true))).toBe(400);
  await deleteComment(db, docId, "owner", alice.id, root.id);
  expect(await db.select().from(schema.comments)).toEqual([]);
});

test("reply to a reply is rejected", async () => {
  const root = await createComment(db, docId, "owner", alice, { body: "root" });
  const reply = await createComment(db, docId, "owner", alice, { body: "reply", parentId: root.id });
  expect(await status(createComment(db, docId, "owner", alice, { body: "nested", parentId: reply.id }))).toBe(400);
});

test("parent must be in the same document", async () => {
  await db.insert(schema.documents).values({ id: "doc2", title: "T2", content: "", ownerId: "alice", createdAt: 1, updatedAt: 1 });
  const other = await createComment(db, "doc2", "owner", alice, { body: "other" });
  expect(await status(createComment(db, docId, "owner", alice, { body: "x", parentId: other.id }))).toBe(400);
});

test("MAX_COMMENT_LENGTH is enforced", () => {
  expect(createCommentBody.safeParse({ body: "x".repeat(MAX_COMMENT_LENGTH) }).success).toBe(true);
  expect(createCommentBody.safeParse({ body: "x".repeat(MAX_COMMENT_LENGTH + 1) }).success).toBe(false);
  expect(createCommentBody.safeParse({ body: "   " }).success).toBe(false);
});
