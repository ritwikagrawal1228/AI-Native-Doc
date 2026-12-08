import { Server, type ConnectionConfiguration } from "@hocuspocus/server";
import { TiptapTransformer } from "@hocuspocus/transformer";
import { generateHTML, generateJSON } from "@tiptap/html/server";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import { eq } from "drizzle-orm";
import * as Y from "yjs";
import { can, getDocRole } from "../lib/access";
import { getDb, schema } from "../lib/db";
import { sanitizeHtml } from "../lib/sanitize";
import { userFromCookieHeader } from "../lib/session";
import type { Role, User } from "../lib/types";

// The editor's schema. StarterKit's own underline is turned off so Underline is registered once.
export const EXTENSIONS = [StarterKit.configure({ underline: false }), Underline];
// Tiptap's Collaboration extension uses this fragment name by default.
export const FIELD = "default";
// documents.content and updatedAt are written this long after the last edit.
export const STORE_DEBOUNCE_MS = 2000;

export interface CollabContext {
  user: User;
  role: Role;
}

export function htmlToYdoc(html: string): Y.Doc {
  return TiptapTransformer.toYdoc(generateJSON(html, EXTENSIONS), FIELD, EXTENSIONS);
}

export function ydocToHtml(doc: Y.Doc): string {
  return generateHTML(TiptapTransformer.fromYdoc(doc, FIELD), EXTENSIONS);
}

/** onAuthenticate: session cookie -> user -> role. Throws to reject; viewers and commenters get read-only. */
export async function authenticate(data: {
  documentName: string;
  requestHeaders: Headers;
  connectionConfig: ConnectionConfiguration;
}): Promise<CollabContext> {
  const user = await userFromCookieHeader(data.requestHeaders.get("cookie") ?? undefined);
  if (!user) throw new Error("not signed in");
  const role = await getDocRole(data.documentName, user.id);
  if (!role || !can(role, "read")) throw new Error("no access");
  data.connectionConfig.readOnly = !can(role, "edit");
  return { user, role };
}

/** onLoadDocument: apply the stored Yjs state, or seed it from documents.content the first time. */
export async function loadDocument(data: { documentName: string; document: Y.Doc }): Promise<Y.Doc> {
  const db = await getDb();
  const [row] = await db
    .select({ content: schema.documents.content, ydoc: schema.documents.ydoc })
    .from(schema.documents)
    .where(eq(schema.documents.id, data.documentName));
  if (!row) throw new Error(`document ${data.documentName} not found`);
  if (row.ydoc) {
    Y.applyUpdate(data.document, new Uint8Array(row.ydoc));
  } else if (row.content) {
    Y.applyUpdate(data.document, Y.encodeStateAsUpdate(htmlToYdoc(row.content)));
  }
  return data.document;
}

/** onStoreDocument (debounced): persist the Yjs state plus sanitized HTML for REST readers. */
export async function storeDocument(data: { documentName: string; document: Y.Doc }): Promise<void> {
  const db = await getDb();
  await db
    .update(schema.documents)
    .set({
      ydoc: Buffer.from(Y.encodeStateAsUpdate(data.document)),
      content: sanitizeHtml(ydocToHtml(data.document)),
      updatedAt: Date.now(),
    })
    .where(eq(schema.documents.id, data.documentName));
}

/** A Hocuspocus server that never listens itself: hand it upgrades with `handleUpgrade`. */
export function createCollab() {
  const server = new Server<CollabContext>({
    name: "collab",
    quiet: true,
    debounce: STORE_DEBOUNCE_MS,
    maxDebounce: STORE_DEBOUNCE_MS * 5,
    onAuthenticate: authenticate,
    onLoadDocument: loadDocument,
    onStoreDocument: storeDocument,
  });
  return {
    // Closes connections, stores pending documents and resolves once all are unloaded.
    destroy: () => server.destroy(),
    // Server wires crossws to its own (unused) httpServer's upgrade event; route ours through it.
    handleUpgrade(req: import("node:http").IncomingMessage, socket: import("node:stream").Duplex, head: Buffer) {
      server.httpServer.emit("upgrade", req, socket, head);
    },
  };
}
