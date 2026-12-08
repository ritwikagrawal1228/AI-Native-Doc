import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { getDb, schema } from "./db";
import { createVersion, diffVersions, getVersion, listVersions, versionHash } from "./versions";

// getDb() without a URL reads DATABASE_URL once per process: point it at a throwaway file.
const dir = mkdtempSync(path.join(tmpdir(), "versions-test-"));
beforeAll(async () => {
  process.env.DATABASE_URL = `file:${path.join(dir, "test.db")}`;
  delete (globalThis as { __db?: unknown }).__db;
  // Clerk now owns accounts (no start-up seed), so the tests create their users.
  await (await getDb()).insert(schema.users).values([
    { id: "alice", name: "Alice Chen", email: "alice@example.com", color: "#1f4fd1" },
    { id: "bob", name: "Bob Ortiz", email: "bob@example.com", color: "#b4530a" },
    { id: "carol", name: "Carol Diaz", email: "carol@example.com", color: "#0f766e" },
  ]);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

async function makeDoc(title = "Plan", content = "<p>Hello world.</p>") {
  const db = await getDb();
  const id = randomUUID();
  const now = Date.now();
  await db.insert(schema.documents).values({ id, title, content, ownerId: "alice", createdAt: now, updatedAt: now });
  return id;
}

async function setContent(id: string, content: string) {
  const db = await getDb();
  await db.update(schema.documents).set({ content, updatedAt: Date.now() }).where(eq(schema.documents.id, id));
}

test("each version's parent is the previous head", async () => {
  const id = await makeDoc();
  const v1 = await createVersion(id, "alice", { message: "first" });
  expect(v1.status).toBe(201);
  if (v1.status !== 201) return;
  expect(v1.body.version.parentId).toBeNull();
  expect(v1.body.version.hash).toBe(versionHash("Plan", "<p>Hello world.</p>"));
  expect(v1.body.version.authorName).toBe("Alice Chen");

  await setContent(id, "<p>Hello world. Second.</p>");
  const v2 = await createVersion(id, "alice", {});
  await setContent(id, "<p>Third.</p>");
  const v3 = await createVersion(id, "alice", {});
  if (v2.status !== 201 || v3.status !== 201) throw new Error("expected 201");
  expect(v2.body.version.parentId).toBe(v1.body.version.id);
  expect(v3.body.version.parentId).toBe(v2.body.version.id);

  const list = await listVersions(id, "alice");
  if (list.status !== 200) throw new Error("expected 200");
  expect(list.body.versions.map((v) => v.id)).toEqual([v3.body.version.id, v2.body.version.id, v1.body.version.id]);
  expect(list.body.versions[0]).not.toHaveProperty("content");

  const got = await getVersion(id, v2.body.version.id, "alice");
  if (got.status !== 200) throw new Error("expected 200");
  expect(got.body.version.content).toBe("<p>Hello world. Second.</p>");
  expect((await getVersion(id, randomUUID(), "alice")).status).toBe(404);
});

test("saving an unchanged document returns the head instead of a duplicate", async () => {
  const id = await makeDoc();
  const first = await createVersion(id, "alice", {});
  const again = await createVersion(id, "alice", { message: "nothing changed" });
  expect(first.status).toBe(201);
  expect(again.status).toBe(200);
  if (first.status !== 201 || again.status !== 200) return;
  expect(again.body.version.id).toBe(first.body.version.id);

  const [a, b] = await Promise.all([createVersion(id, "alice", {}), createVersion(id, "alice", {})]);
  expect([a.status, b.status]).toEqual([200, 200]);
  const list = await listVersions(id, "alice");
  if (list.status !== 200) throw new Error("expected 200");
  expect(list.body.versions).toHaveLength(1);
});

test("a viewer can list and read but not create", async () => {
  const id = await makeDoc();
  const db = await getDb();
  await db.insert(schema.shares).values({ docId: id, userId: "bob", role: "viewer" });
  const made = await createVersion(id, "alice", {});
  if (made.status !== 201) throw new Error("expected 201");

  expect((await createVersion(id, "bob", {})).status).toBe(403);
  const list = await listVersions(id, "bob");
  expect(list.status).toBe(200);
  if (list.status === 200) expect(list.body.versions).toHaveLength(1);
  expect((await getVersion(id, made.body.version.id, "bob")).status).toBe(200);
});

test("a stranger gets not-found on every call", async () => {
  const id = await makeDoc();
  const made = await createVersion(id, "alice", {});
  if (made.status !== 201) throw new Error("expected 201");
  expect((await listVersions(id, "carol")).status).toBe(404);
  expect((await createVersion(id, "carol", {})).status).toBe(404);
  expect((await getVersion(id, made.body.version.id, "carol")).status).toBe(404);
  expect((await listVersions(randomUUID(), "alice")).status).toBe(404);
});

test("an invalid body is rejected", async () => {
  const id = await makeDoc();
  expect((await createVersion(id, "alice", { message: 42 })).status).toBe(400);
  expect((await createVersion(id, "alice", { message: "x".repeat(501) })).status).toBe(400);
});

test("diff marks an added sentence", () => {
  const segments = diffVersions("<p>The plan is ready.</p>", "<p>The plan is ready. We ship on Friday.</p>");
  const added = segments.filter((s) => s.added).map((s) => s.value).join("");
  expect(added.trim()).toBe("We ship on Friday.");
  expect(segments.some((s) => s.removed)).toBe(false);
  expect(segments.filter((s) => !s.added && !s.removed).map((s) => s.value).join("")).toContain("The plan is ready.");
});

test("diff reads text content, not markup", () => {
  const segments = diffVersions("<p>Fish &amp; chips</p><p>Tea</p>", "<p><strong>Fish</strong> &amp; chips</p><p>Coffee</p>");
  expect(segments.filter((s) => s.removed).map((s) => s.value.trim())).toEqual(["Tea"]);
  expect(segments.filter((s) => s.added).map((s) => s.value.trim())).toEqual(["Coffee"]);
  expect(segments.map((s) => s.value).join("")).not.toContain("<");
});
