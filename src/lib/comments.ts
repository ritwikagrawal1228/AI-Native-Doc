import { and, asc, eq, or } from "drizzle-orm";
import { z } from "zod";
import { can } from "./access";
import { schema, type Db } from "./db";
import { MAX_COMMENT_LENGTH, type Comment, type CommentThread, type Role } from "./types";

export class CommentError extends Error {
  constructor(
    public status: 400 | 403 | 404,
    message: string,
  ) {
    super(message);
  }
}

export const createCommentBody = z.object({
  body: z.string().trim().min(1, "Comment is empty").max(MAX_COMMENT_LENGTH, `Comment is longer than ${MAX_COMMENT_LENGTH} characters`),
  quote: z.string().max(MAX_COMMENT_LENGTH).nullish(),
  parentId: z.string().min(1).nullish(),
});

export const updateCommentBody = z.object({ resolved: z.boolean() });

type Row = typeof schema.comments.$inferSelect & { authorName: string };

function toComment(r: Row): Comment {
  return {
    id: r.id,
    parentId: r.parentId,
    authorId: r.authorId,
    authorName: r.authorName,
    body: r.body,
    quote: r.quote,
    resolved: r.resolved,
    createdAt: r.createdAt,
  };
}

const columns = {
  id: schema.comments.id,
  docId: schema.comments.docId,
  parentId: schema.comments.parentId,
  authorId: schema.comments.authorId,
  authorName: schema.users.name,
  body: schema.comments.body,
  quote: schema.comments.quote,
  resolved: schema.comments.resolved,
  createdAt: schema.comments.createdAt,
};

async function findComment(db: Db, docId: string, cid: string): Promise<Row | undefined> {
  const [row] = await db
    .select(columns)
    .from(schema.comments)
    .innerJoin(schema.users, eq(schema.users.id, schema.comments.authorId))
    .where(and(eq(schema.comments.docId, docId), eq(schema.comments.id, cid)));
  return row;
}

function requireRole(role: Role | null, action: "read" | "comment"): void {
  if (role === null) throw new CommentError(404, "Document not found");
  if (!can(role, action)) throw new CommentError(403, "You do not have permission to comment on this document");
}

/** Threads oldest first, each with its replies oldest first. */
export async function listThreads(db: Db, docId: string, role: Role | null): Promise<CommentThread[]> {
  requireRole(role, "read");
  const rows = await db
    .select(columns)
    .from(schema.comments)
    .innerJoin(schema.users, eq(schema.users.id, schema.comments.authorId))
    .where(eq(schema.comments.docId, docId))
    .orderBy(asc(schema.comments.createdAt), asc(schema.comments.id));
  const threads: CommentThread[] = [];
  const byId = new Map<string, CommentThread>();
  for (const r of rows) {
    if (r.parentId === null) {
      const t = { ...toComment(r), replies: [] };
      threads.push(t);
      byId.set(r.id, t);
    }
  }
  for (const r of rows) {
    if (r.parentId !== null) byId.get(r.parentId)?.replies.push(toComment(r));
  }
  return threads;
}

export async function createComment(
  db: Db,
  docId: string,
  role: Role | null,
  author: { id: string; name: string },
  input: z.infer<typeof createCommentBody>,
): Promise<Comment> {
  requireRole(role, "comment");
  const parentId = input.parentId ?? null;
  if (parentId !== null) {
    const parent = await findComment(db, docId, parentId);
    if (!parent) throw new CommentError(400, "The thread you are replying to does not exist");
    if (parent.parentId !== null) throw new CommentError(400, "Replies can only be added to the first comment of a thread");
  }
  const row = {
    id: crypto.randomUUID(),
    docId,
    parentId,
    authorId: author.id,
    body: input.body,
    quote: parentId === null ? (input.quote ?? null) : null,
    resolved: false,
    createdAt: Date.now(),
  };
  await db.insert(schema.comments).values(row);
  return toComment({ ...row, authorName: author.name });
}

export async function setResolved(db: Db, docId: string, role: Role | null, cid: string, resolved: boolean): Promise<Comment> {
  requireRole(role, "comment");
  const row = await findComment(db, docId, cid);
  if (!row) throw new CommentError(404, "Comment not found");
  if (row.parentId !== null) throw new CommentError(400, "Only the first comment of a thread can be resolved");
  await db.update(schema.comments).set({ resolved }).where(eq(schema.comments.id, cid));
  return toComment({ ...row, resolved });
}

/** The author or the document owner may delete. Deleting a thread root deletes its replies. */
export async function deleteComment(db: Db, docId: string, role: Role | null, userId: string, cid: string): Promise<void> {
  requireRole(role, "read");
  const row = await findComment(db, docId, cid);
  if (!row) throw new CommentError(404, "Comment not found");
  if (row.authorId !== userId && role !== "owner") throw new CommentError(403, "Only the author or the document owner can delete this comment");
  await db
    .delete(schema.comments)
    .where(and(eq(schema.comments.docId, docId), or(eq(schema.comments.id, cid), eq(schema.comments.parentId, cid))));
}
