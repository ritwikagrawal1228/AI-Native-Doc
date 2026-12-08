import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

export type Db = LibSQLDatabase<typeof schema>;

const DDL = `
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, color TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS documents (id TEXT PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL DEFAULT '', ydoc BLOB, owner_id TEXT NOT NULL REFERENCES users(id), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS shares (doc_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, role TEXT NOT NULL, PRIMARY KEY (doc_id, user_id));
CREATE TABLE IF NOT EXISTS versions (id TEXT PRIMARY KEY, doc_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE, parent_id TEXT, hash TEXT NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, message TEXT NOT NULL DEFAULT '', author_id TEXT NOT NULL REFERENCES users(id), created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS comments (id TEXT PRIMARY KEY, doc_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE, parent_id TEXT, author_id TEXT NOT NULL REFERENCES users(id), body TEXT NOT NULL, quote TEXT, resolved INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS attachments (id TEXT PRIMARY KEY, doc_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE, name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, data BLOB NOT NULL, uploader_id TEXT NOT NULL REFERENCES users(id), created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS attachments_doc ON attachments(doc_id, created_at);
CREATE INDEX IF NOT EXISTS versions_doc ON versions(doc_id, created_at);
CREATE INDEX IF NOT EXISTS comments_doc ON comments(doc_id, created_at);
`;

async function init(client: Client): Promise<Db> {
  await client.execute("PRAGMA foreign_keys = ON");
  await client.executeMultiple(DDL);
  // Databases created before the switch to Clerk: drop local passwords and sessions.
  const columns = await client.execute("PRAGMA table_info(users)");
  if (columns.rows.some((c) => c.name === "password_hash")) await client.execute("ALTER TABLE users DROP COLUMN password_hash");
  await client.execute("DROP TABLE IF EXISTS sessions");
  // Databases created before link sharing: add the column, existing documents stay restricted.
  const docColumns = await client.execute("PRAGMA table_info(documents)");
  if (!docColumns.rows.some((c) => c.name === "link_access")) {
    await client.execute("ALTER TABLE documents ADD COLUMN link_access TEXT NOT NULL DEFAULT 'none'");
  }
  return drizzle(client, { schema });
}

// One connection per process, also across Next.js dev reloads and the custom server.
const g = globalThis as unknown as { __db?: Promise<Db> };

/** `url` is for tests only (use "file::memory:" style URLs or a temp file). */
export function getDb(url?: string): Promise<Db> {
  if (url) return init(createClient({ url }));
  g.__db ??= init(
    createClient({
      url: process.env.DATABASE_URL ?? "file:./local.db",
      authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
    }),
  );
  return g.__db;
}

export { schema };
