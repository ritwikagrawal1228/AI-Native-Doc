import { randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { getDb, schema } from "./db";
import { SESSION_COOKIE, type User } from "./types";

// No Next.js imports here: the WebSocket server uses this file too.
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function createSession(userId: string): Promise<{ token: string; expiresAt: number }> {
  const db = await getDb();
  const token = randomBytes(32).toString("hex");
  const expiresAt = Date.now() + SESSION_TTL_MS;
  await db.insert(schema.sessions).values({ token, userId, expiresAt });
  return { token, expiresAt };
}

export async function deleteSession(token: string): Promise<void> {
  const db = await getDb();
  await db.delete(schema.sessions).where(eq(schema.sessions.token, token));
}

export async function userFromToken(token: string | undefined): Promise<User | null> {
  if (!token) return null;
  const db = await getDb();
  const [row] = await db
    .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email, color: schema.users.color })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.token, token), gt(schema.sessions.expiresAt, Date.now())));
  return row ?? null;
}

/** For raw HTTP/WebSocket requests: pass the Cookie header. */
export function userFromCookieHeader(cookieHeader: string | undefined): Promise<User | null> {
  const match = cookieHeader?.split(";").map((c) => c.trim().split("=")).find(([k]) => k === SESSION_COOKIE);
  return userFromToken(match?.[1]);
}
