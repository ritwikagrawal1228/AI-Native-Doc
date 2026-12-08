import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { hashPassword } from "../password";
import * as schema from "./schema";

export type Db = LibSQLDatabase<typeof schema>;

const DDL = `
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, color TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS documents (id TEXT PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL DEFAULT '', ydoc BLOB, owner_id TEXT NOT NULL REFERENCES users(id), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS shares (doc_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, role TEXT NOT NULL, PRIMARY KEY (doc_id, user_id));
CREATE TABLE IF NOT EXISTS versions (id TEXT PRIMARY KEY, doc_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE, parent_id TEXT, hash TEXT NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, message TEXT NOT NULL DEFAULT '', author_id TEXT NOT NULL REFERENCES users(id), created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS comments (id TEXT PRIMARY KEY, doc_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE, parent_id TEXT, author_id TEXT NOT NULL REFERENCES users(id), body TEXT NOT NULL, quote TEXT, resolved INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS versions_doc ON versions(doc_id, created_at);
CREATE INDEX IF NOT EXISTS comments_doc ON comments(doc_id, created_at);
`;

// Demo accounts for reviewers. The password is documented in the README on purpose.
export const DEMO_PASSWORD = "demo1234";
const DEMO_USERS = [
  { id: "alice", name: "Alice Chen", email: "alice@example.com", color: "#1f4fd1" },
  { id: "bob", name: "Bob Ortiz", email: "bob@example.com", color: "#b4530a" },
  { id: "carol", name: "Carol Diaz", email: "carol@example.com", color: "#0f766e" },
];

async function init(client: Client): Promise<Db> {
  await client.execute("PRAGMA foreign_keys = ON");
  await client.executeMultiple(DDL);
  const db = drizzle(client, { schema });
  const passwordHash = hashPassword(DEMO_PASSWORD);
  await db
    .insert(schema.users)
    .values(DEMO_USERS.map((u) => ({ ...u, passwordHash })))
    .onConflictDoNothing();
  return db;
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
