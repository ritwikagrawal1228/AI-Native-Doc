import { eq } from "drizzle-orm";
import { beforeAll, expect, test } from "vitest";
import { getDb, schema } from "./db";
import { CLERK_SESSION_COOKIE, colorFor, userFromCookieHeader, type TokenVerifier, type UserFetcher } from "./session";

// The process-wide connection, on a fresh in-memory database.
(globalThis as unknown as { __db?: ReturnType<typeof getDb> }).__db = getDb("file::memory:");

// Injected verifier: "good-<id>" is a valid session token for user <id>.
const seen: string[] = [];
const verify: TokenVerifier = async (token) => {
  seen.push(token);
  return token.startsWith("good-") ? token.slice(5) : null;
};
const fetched: string[] = [];
const fetchUser: UserFetcher = async (id) => {
  fetched.push(id);
  return id === "user_new" ? { id, name: "New Person", email: "new@example.com", color: colorFor(id) } : null;
};

beforeAll(async () => {
  const db = await getDb();
  await db.insert(schema.users).values({ id: "user_alice", name: "Alice Chen", email: "alice@example.com", color: "#1f4fd1" });
});

test("reads the __session cookie among others and returns the local user", async () => {
  const user = await userFromCookieHeader(`theme=dark; ${CLERK_SESSION_COOKIE}=good-user_alice; other=1`, verify, fetchUser);
  expect(user).toEqual({ id: "user_alice", name: "Alice Chen", email: "alice@example.com", color: "#1f4fd1" });
  expect(seen.at(-1)).toBe("good-user_alice");
  expect(fetched).not.toContain("user_alice");
});

test("no cookie, other cookies only, or a cookie whose name merely ends in __session: signed out, verifier not called", async () => {
  const before = seen.length;
  expect(await userFromCookieHeader(undefined, verify, fetchUser)).toBeNull();
  expect(await userFromCookieHeader("session=good-user_alice; x__session=good-user_alice", verify, fetchUser)).toBeNull();
  expect(await userFromCookieHeader(`${CLERK_SESSION_COOKIE}=`, verify, fetchUser)).toBeNull();
  expect(seen.length).toBe(before);
});

test("a token the verifier rejects is signed out", async () => {
  expect(await userFromCookieHeader(`${CLERK_SESSION_COOKIE}=forged`, verify, fetchUser)).toBeNull();
});

test("a verified user not yet in the database is fetched from Clerk and stored", async () => {
  const user = await userFromCookieHeader(`${CLERK_SESSION_COOKIE}=good-user_new`, verify, fetchUser);
  expect(user).toEqual({ id: "user_new", name: "New Person", email: "new@example.com", color: colorFor("user_new") });
  const db = await getDb();
  const [row] = await db.select().from(schema.users).where(eq(schema.users.id, "user_new"));
  expect(row.email).toBe("new@example.com");
  expect(await userFromCookieHeader(`${CLERK_SESSION_COOKIE}=good-user_gone`, verify, fetchUser)).toBeNull();
});

test("presence colour is stable per id", () => {
  expect(colorFor("user_abc")).toBe(colorFor("user_abc"));
  expect(colorFor("user_abc")).toMatch(/^#[0-9a-f]{6}$/);
});
