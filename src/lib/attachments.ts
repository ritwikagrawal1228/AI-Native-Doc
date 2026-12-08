import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { authorize, DocError } from "./docs";
import type { User } from "./types";

export const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024;

export interface Attachment {
  id: string;
  name: string;
  mime: string;
  size: number;
  uploaderName: string;
  createdAt: number;
}

// Served inline-capable types; everything else downloads as application/octet-stream. No SVG or HTML.
const SAFE_MIME = new Set(["image/png", "image/jpeg", "image/gif", "image/webp", "application/pdf", "text/plain"]);

const fields = {
  id: schema.attachments.id,
  name: schema.attachments.name,
  mime: schema.attachments.mime,
  size: schema.attachments.size,
  uploaderName: schema.users.name,
  createdAt: schema.attachments.createdAt,
};

export async function listAttachments(user: User, docId: string): Promise<Attachment[]> {
  await authorize(user, docId, "read");
  const db = await getDb();
  return db
    .select(fields)
    .from(schema.attachments)
    .innerJoin(schema.users, eq(schema.users.id, schema.attachments.uploaderId))
    .where(eq(schema.attachments.docId, docId))
    .orderBy(desc(schema.attachments.createdAt));
}

export async function uploadAttachment(user: User, docId: string, file: unknown): Promise<Attachment> {
  await authorize(user, docId, "edit");
  if (!(file instanceof File)) throw new DocError(400, "Choose a file to upload");
  if (file.size === 0) throw new DocError(400, "The file is empty");
  if (file.size > MAX_ATTACHMENT_BYTES) throw new DocError(413, "Files can be at most 2 MB");
  const row = {
    id: crypto.randomUUID(),
    docId,
    name: file.name.trim().slice(0, 255) || "file",
    mime: file.type.slice(0, 255) || "application/octet-stream",
    size: file.size,
    data: Buffer.from(await file.arrayBuffer()),
    uploaderId: user.id,
    createdAt: Date.now(),
  };
  const db = await getDb();
  await db.insert(schema.attachments).values(row);
  return { id: row.id, name: row.name, mime: row.mime, size: row.size, uploaderName: user.name, createdAt: row.createdAt };
}

/** Download response. The attachment must belong to `docId`, so one document's role never reaches another's files. */
export async function downloadAttachment(user: User, docId: string, attachmentId: string): Promise<Response> {
  await authorize(user, docId, "read");
  const db = await getDb();
  const [row] = await db
    .select({ name: schema.attachments.name, mime: schema.attachments.mime, data: schema.attachments.data })
    .from(schema.attachments)
    .where(and(eq(schema.attachments.id, attachmentId), eq(schema.attachments.docId, docId)));
  if (!row) throw new DocError(404, "Attachment not found");
  const ascii = row.name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  return new Response(new Uint8Array(row.data), {
    headers: {
      "Content-Type": SAFE_MIME.has(row.mime) ? row.mime : "application/octet-stream",
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(row.name)}`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function deleteAttachment(user: User, docId: string, attachmentId: string): Promise<void> {
  await authorize(user, docId, "edit");
  const db = await getDb();
  const gone = await db
    .delete(schema.attachments)
    .where(and(eq(schema.attachments.id, attachmentId), eq(schema.attachments.docId, docId)))
    .returning({ id: schema.attachments.id });
  if (!gone.length) throw new DocError(404, "Attachment not found");
}
