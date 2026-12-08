import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { can, getDocRole } from "./access";
import { getDb, schema } from "./db";
import type { ApiError, Version, VersionSummary } from "./types";

export { diffVersions, htmlToText, type DiffSegment } from "./version-diff";

export const MAX_VERSION_MESSAGE_LENGTH = 500;

export const createVersionBody = z.object({
  message: z.string().trim().max(MAX_VERSION_MESSAGE_LENGTH).optional(),
});

/** What a route handler sends back: a status and a JSON body. */
export type VersionResult<T> = { status: 200 | 201; body: T } | { status: 400 | 403 | 404; body: ApiError };

const NOT_FOUND = { status: 404, body: { error: "Document not found" } } as const;

/** sha256 (hex) of title + content. A NUL separates them so "ab"+"c" and "a"+"bc" differ. */
export function versionHash(title: string, content: string): string {
  return createHash("sha256").update(`${title}\u0000${content}`).digest("hex");
}

const summaryColumns = {
  id: schema.versions.id,
  parentId: schema.versions.parentId,
  hash: schema.versions.hash,
  title: schema.versions.title,
  message: schema.versions.message,
  authorId: schema.versions.authorId,
  authorName: schema.users.name,
  createdAt: schema.versions.createdAt,
};

// Newest first; rowid breaks ties between versions made in the same millisecond.
const newestFirst = [desc(schema.versions.createdAt), desc(sql`${schema.versions}.rowid`)];

async function headVersion(docId: string): Promise<Version | null> {
  const db = await getDb();
  const [head] = await db
    .select({ ...summaryColumns, content: schema.versions.content })
    .from(schema.versions)
    .innerJoin(schema.users, eq(schema.users.id, schema.versions.authorId))
    .where(eq(schema.versions.docId, docId))
    .orderBy(...newestFirst)
    .limit(1);
  return head ?? null;
}

export async function listVersions(docId: string, userId: string): Promise<VersionResult<{ versions: VersionSummary[] }>> {
  if (!can(await getDocRole(docId, userId), "read")) return NOT_FOUND;
  const db = await getDb();
  const versions = await db
    .select(summaryColumns)
    .from(schema.versions)
    .innerJoin(schema.users, eq(schema.users.id, schema.versions.authorId))
    .where(eq(schema.versions.docId, docId))
    .orderBy(...newestFirst);
  return { status: 200, body: { versions } };
}

export async function getVersion(docId: string, versionId: string, userId: string): Promise<VersionResult<{ version: Version }>> {
  if (!can(await getDocRole(docId, userId), "read")) return NOT_FOUND;
  const db = await getDb();
  const [version] = await db
    .select({ ...summaryColumns, content: schema.versions.content })
    .from(schema.versions)
    .innerJoin(schema.users, eq(schema.users.id, schema.versions.authorId))
    .where(and(eq(schema.versions.docId, docId), eq(schema.versions.id, versionId)));
  if (!version) return { status: 404, body: { error: "Version not found" } };
  return { status: 200, body: { version } };
}

// One snapshot at a time per document, so two concurrent saves cannot both take the same parent.
// The app runs as one Node process, so an in-process queue is enough.
const g = globalThis as unknown as { __versionLocks?: Map<string, Promise<unknown>> };
const locks = (g.__versionLocks ??= new Map());

function withDocLock<T>(docId: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(docId) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  const tail = run.catch(() => undefined);
  locks.set(docId, tail);
  void tail.then(() => {
    if (locks.get(docId) === tail) locks.delete(docId);
  });
  return run;
}

/** Snapshot the document's current title and content. Returns the head (200) when nothing changed. */
export async function createVersion(
  docId: string,
  userId: string,
  input: unknown,
): Promise<VersionResult<{ version: Version }>> {
  const role = await getDocRole(docId, userId);
  if (!can(role, "read")) return NOT_FOUND;
  if (!can(role, "edit")) return { status: 403, body: { error: "You need edit access to save a version" } };
  const parsed = createVersionBody.safeParse(input ?? {});
  if (!parsed.success) return { status: 400, body: { error: parsed.error.issues[0]?.message ?? "Invalid body" } };
  const message = parsed.data.message ?? "";

  return withDocLock(docId, async () => {
    const db = await getDb();
    const [doc] = await db
      .select({ title: schema.documents.title, content: schema.documents.content })
      .from(schema.documents)
      .where(eq(schema.documents.id, docId));
    if (!doc) return NOT_FOUND;
    const hash = versionHash(doc.title, doc.content);
    const head = await headVersion(docId);
    if (head && head.hash === hash) return { status: 200, body: { version: head } };

    const [author] = await db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, userId));
    if (!author) return NOT_FOUND;
    const { authorName, ...row } = {
      id: randomUUID(),
      parentId: head?.id ?? null,
      hash,
      title: doc.title,
      content: doc.content,
      message,
      authorId: userId,
      authorName: author.name,
      createdAt: Date.now(),
    };
    await db.insert(schema.versions).values({ ...row, docId });
    return { status: 201, body: { version: { ...row, authorName } } };
  });
}
