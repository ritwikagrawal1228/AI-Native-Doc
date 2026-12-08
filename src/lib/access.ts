import { and, eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { Action, Role } from "./types";

// The whole permission model. Every route and the WebSocket server go through can().
const ALLOWED: Record<Role, readonly Action[]> = {
  owner: ["read", "comment", "edit", "share", "delete"],
  editor: ["read", "comment", "edit"],
  commenter: ["read", "comment"],
  viewer: ["read"],
};

export function can(role: Role | null, action: Action): boolean {
  return role !== null && ALLOWED[role].includes(action);
}

/** The user's role on a document, or null when the document is missing or not shared with them. */
export async function getDocRole(docId: string, userId: string): Promise<Role | null> {
  const db = await getDb();
  const [doc] = await db.select({ ownerId: schema.documents.ownerId }).from(schema.documents).where(eq(schema.documents.id, docId));
  if (!doc) return null;
  if (doc.ownerId === userId) return "owner";
  const [share] = await db
    .select({ role: schema.shares.role })
    .from(schema.shares)
    .where(and(eq(schema.shares.docId, docId), eq(schema.shares.userId, userId)));
  return share?.role ?? null;
}
