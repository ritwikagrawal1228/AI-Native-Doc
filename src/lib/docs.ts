import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { can, getDocRole } from "./access";
import { getDb, schema } from "./db";
import { sanitizeHtml } from "./sanitize";
import {
  MAX_CONTENT_BYTES,
  MAX_TITLE_LENGTH,
  type Action,
  type Doc,
  type DocSummary,
  type LinkAccess,
  type Role,
  type Share,
  type User,
} from "./types";

export const DEFAULT_TITLE = "Untitled document";

/** An expected failure with the HTTP status the route should answer with. */
export class DocError extends Error {
  constructor(
    public status: 400 | 403 | 404 | 413,
    message: string,
  ) {
    super(message);
  }
}

/** Runs a route body and turns DocError into `{ error }` with its status. */
export async function respond(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof DocError) return Response.json({ error: e.message }, { status: e.status });
    throw e;
  }
}

/** Reads a JSON body; an empty body is `{}`, malformed JSON is a 400. */
export async function readJson(req: Request): Promise<unknown> {
  const text = await req.text();
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new DocError(400, "Invalid JSON body");
  }
}

function parse<T>(schemaDef: z.ZodType<T>, input: unknown): T {
  const result = schemaDef.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue.path.join(".");
    throw new DocError(400, path ? `${path}: ${issue.message}` : issue.message);
  }
  return result.data;
}

const title = z.string().max(MAX_TITLE_LENGTH, `Title is longer than ${MAX_TITLE_LENGTH} characters`);
const content = z.string();
const docInput = z.object({ title: title.optional(), content: content.optional() });
const shareInput = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  role: z.enum(["editor", "commenter", "viewer"]),
});
const linkInput = z.object({ access: z.enum(["none", "viewer", "commenter", "editor"]) });

function cleanTitle(t: string): string {
  return t.trim() || DEFAULT_TITLE;
}

function cleanContent(c: string): string {
  if (Buffer.byteLength(c, "utf8") > MAX_CONTENT_BYTES) {
    throw new DocError(413, `Content is larger than ${MAX_CONTENT_BYTES} bytes`);
  }
  return sanitizeHtml(c);
}

/** Resolves the user's role and requires `action`: 404 without access, 403 when the role is too low. */
export async function authorize(user: User, docId: string, action: Action): Promise<Role> {
  const role = await getDocRole(docId, user.id);
  if (!role) throw new DocError(404, "Document not found");
  if (!can(role, action)) throw new DocError(403, "You do not have permission to do that");
  return role;
}

async function loadDoc(docId: string, role: Role): Promise<Doc> {
  const db = await getDb();
  const [row] = await db
    .select({
      id: schema.documents.id,
      title: schema.documents.title,
      content: schema.documents.content,
      ownerId: schema.documents.ownerId,
      ownerName: schema.users.name,
      createdAt: schema.documents.createdAt,
      updatedAt: schema.documents.updatedAt,
      linkAccess: schema.documents.linkAccess,
    })
    .from(schema.documents)
    .innerJoin(schema.users, eq(schema.users.id, schema.documents.ownerId))
    .where(eq(schema.documents.id, docId));
  if (!row) throw new DocError(404, "Document not found");
  return { ...row, role };
}

export async function listDocs(user: User): Promise<{ owned: DocSummary[]; shared: DocSummary[] }> {
  const db = await getDb();
  const owned = await db
    .select({
      id: schema.documents.id,
      title: schema.documents.title,
      updatedAt: schema.documents.updatedAt,
      ownerId: schema.documents.ownerId,
      ownerName: schema.users.name,
    })
    .from(schema.documents)
    .innerJoin(schema.users, eq(schema.users.id, schema.documents.ownerId))
    .where(eq(schema.documents.ownerId, user.id))
    .orderBy(desc(schema.documents.updatedAt));
  const shared = await db
    .select({
      id: schema.documents.id,
      title: schema.documents.title,
      updatedAt: schema.documents.updatedAt,
      ownerId: schema.documents.ownerId,
      ownerName: schema.users.name,
      role: schema.shares.role,
    })
    .from(schema.shares)
    .innerJoin(schema.documents, eq(schema.documents.id, schema.shares.docId))
    .innerJoin(schema.users, eq(schema.users.id, schema.documents.ownerId))
    .where(eq(schema.shares.userId, user.id))
    .orderBy(desc(schema.documents.updatedAt));
  return { owned: owned.map((d) => ({ ...d, role: "owner" as const })), shared };
}

export async function createDoc(user: User, input: unknown): Promise<Doc> {
  const body = parse(docInput, input);
  const now = Date.now();
  const doc = {
    id: crypto.randomUUID(),
    title: cleanTitle(body.title ?? ""),
    content: cleanContent(body.content ?? ""),
    ownerId: user.id,
    createdAt: now,
    updatedAt: now,
  };
  const db = await getDb();
  await db.insert(schema.documents).values(doc);
  return loadDoc(doc.id, "owner");
}

export async function getDoc(user: User, docId: string): Promise<Doc> {
  const role = await authorize(user, docId, "read");
  return loadDoc(docId, role);
}

export async function updateDoc(user: User, docId: string, input: unknown): Promise<Doc> {
  const role = await authorize(user, docId, "edit");
  const body = parse(docInput, input);
  const changes: { title?: string; content?: string; updatedAt: number } = { updatedAt: Date.now() };
  if (body.title !== undefined) changes.title = cleanTitle(body.title);
  if (body.content !== undefined) changes.content = cleanContent(body.content);
  const db = await getDb();
  await db.update(schema.documents).set(changes).where(eq(schema.documents.id, docId));
  return loadDoc(docId, role);
}

export async function deleteDoc(user: User, docId: string): Promise<void> {
  await authorize(user, docId, "delete");
  const db = await getDb();
  await db.delete(schema.documents).where(eq(schema.documents.id, docId));
}

export async function listShares(user: User, docId: string): Promise<Share[]> {
  await authorize(user, docId, "read");
  const db = await getDb();
  return db
    .select({ userId: schema.shares.userId, name: schema.users.name, email: schema.users.email, role: schema.shares.role })
    .from(schema.shares)
    .innerJoin(schema.users, eq(schema.users.id, schema.shares.userId))
    .where(eq(schema.shares.docId, docId))
    .orderBy(schema.users.name);
}

export async function upsertShare(user: User, docId: string, input: unknown): Promise<Share> {
  await authorize(user, docId, "share");
  const body = parse(shareInput, input);
  const db = await getDb();
  const [target] = await db
    .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email })
    .from(schema.users)
    .where(eq(schema.users.email, body.email));
  if (!target) throw new DocError(404, "No user with that email");
  if (target.id === user.id) throw new DocError(400, "You cannot share a document with yourself");
  await db
    .insert(schema.shares)
    .values({ docId, userId: target.id, role: body.role })
    .onConflictDoUpdate({ target: [schema.shares.docId, schema.shares.userId], set: { role: body.role } });
  return { userId: target.id, name: target.name, email: target.email, role: body.role };
}

export async function removeShare(user: User, docId: string, userId: string): Promise<void> {
  await authorize(user, docId, "share");
  const db = await getDb();
  await db.delete(schema.shares).where(and(eq(schema.shares.docId, docId), eq(schema.shares.userId, userId)));
}

export async function setLinkAccess(user: User, docId: string, input: unknown): Promise<LinkAccess> {
  await authorize(user, docId, "share");
  const { access } = parse(linkInput, input);
  const db = await getDb();
  await db.update(schema.documents).set({ linkAccess: access }).where(eq(schema.documents.id, docId));
  return access;
}
