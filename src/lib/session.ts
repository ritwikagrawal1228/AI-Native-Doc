import { createClerkClient, verifyToken, type User as ClerkUser } from "@clerk/backend";
import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { isLocalAuth, localUserFor, localUserIdFromCookieHeader } from "./localAuth";
import type { User } from "./types";

// No Next.js imports here: the WebSocket server uses this file too.

/** Cookie in which Clerk keeps the short-lived session JWT. */
export const CLERK_SESSION_COOKIE = "__session";

const COLORS = ["#1f4fd1", "#b4530a", "#0f766e", "#9333ea", "#be123c", "#4d7c0f", "#0369a1", "#a16207"];

/** A presence colour that is always the same for the same user id. */
export function colorFor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}

/** The contract `User` for a Clerk user: full name (or username, or email), primary email, stable colour. */
export function toLocalUser(u: ClerkUser): User {
  const email = (u.primaryEmailAddress ?? u.emailAddresses[0])?.emailAddress.toLowerCase() ?? "";
  const name = u.fullName?.trim() || u.username || email.split("@")[0] || u.id;
  return { id: u.id, name, email, color: colorFor(u.id) };
}

/** Insert or refresh the local row that sharing, comments and names read from. */
export async function upsertUser(user: User): Promise<User> {
  const db = await getDb();
  await db
    .insert(schema.users)
    .values(user)
    .onConflictDoUpdate({ target: schema.users.id, set: { name: user.name, email: user.email, color: user.color } });
  return user;
}

/** Verifies a session JWT and returns its user id, or null. */
export type TokenVerifier = (token: string) => Promise<string | null>;
/** Loads a user from Clerk by id, or null. */
export type UserFetcher = (id: string) => Promise<User | null>;

export const verifySessionToken: TokenVerifier = async (token) => {
  try {
    // Returns the JWT payload and throws when the token is invalid.
    const payload = (await verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY })) as { sub?: string };
    return payload.sub ?? null;
  } catch {
    return null; // expired, malformed or signed by someone else: treated as signed out
  }
};

export const fetchClerkUser: UserFetcher = async (id) => {
  const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
  return toLocalUser(await clerk.users.getUser(id));
};

/** For raw HTTP/WebSocket requests: pass the Cookie header. */
export async function userFromCookieHeader(
  cookieHeader: string | undefined,
  verify: TokenVerifier = verifySessionToken,
  fetchUser: UserFetcher = fetchClerkUser,
): Promise<User | null> {
  // Demo sign-in (no Clerk keys, not production). Injected verifiers (tests) keep the Clerk path.
  if (verify === verifySessionToken && isLocalAuth()) {
    const local = localUserFor(localUserIdFromCookieHeader(cookieHeader));
    return local ? upsertUser(local) : null;
  }
  const pair = cookieHeader
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${CLERK_SESSION_COOKIE}=`));
  const token = pair?.slice(CLERK_SESSION_COOKIE.length + 1);
  if (!token) return null;
  const id = await verify(token);
  if (!id) return null;

  const db = await getDb();
  const [row] = await db
    .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email, color: schema.users.color })
    .from(schema.users)
    .where(eq(schema.users.id, id));
  if (row) return row;
  const fetched = await fetchUser(id);
  return fetched ? upsertUser(fetched) : null;
}
