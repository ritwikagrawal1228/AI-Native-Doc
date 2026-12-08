import { and, eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { Action, Role, ShareRole } from "./types";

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

const RANK: Record<ShareRole, number> = { viewer: 1, commenter: 2, editor: 3 };

/**
 * The signed-in user's role on a document: owner, else the higher of their share and the document's
 * link access. Null when the document is missing or neither applies. Link access tops out at editor,
 * so it never grants share or delete.
 */
export async function getDocRole(docId: string, userId: string): Promise<Role | null> {
  const db = await getDb();
  const [doc] = await db
    .select({ ownerId: schema.documents.ownerId, linkAccess: schema.documents.linkAccess })
    .from(schema.documents)
    .where(eq(schema.documents.id, docId));
  if (!doc) return null;
  if (doc.ownerId === userId) return "owner";
  const [share] = await db
    .select({ role: schema.shares.role })
    .from(schema.shares)
    .where(and(eq(schema.shares.docId, docId), eq(schema.shares.userId, userId)));
  const link = doc.linkAccess === "none" ? null : doc.linkAccess;
  if (!share) return link;
  return link && RANK[link] > RANK[share.role] ? link : share.role;
}
