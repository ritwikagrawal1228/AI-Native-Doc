import { afterEach, expect, test, vi } from "vitest";
import { isLocalAuth, LOCAL_USER_COOKIE, localUserFor, localUserIdFromCookieHeader } from "./localAuth";

afterEach(() => vi.unstubAllEnvs());

test("never on in production, even with no Clerk key", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("CLERK_SECRET_KEY", "");
  expect(isLocalAuth()).toBe(false);
  vi.stubEnv("CLERK_SECRET_KEY", undefined);
  expect(isLocalAuth()).toBe(false);
});

test("off whenever a Clerk key is set", () => {
  vi.stubEnv("CLERK_SECRET_KEY", "sk_test_123");
  vi.stubEnv("NODE_ENV", "development");
  expect(isLocalAuth()).toBe(false);
  vi.stubEnv("NODE_ENV", "production");
  expect(isLocalAuth()).toBe(false);
});

test("on only with no Clerk key outside production", () => {
  vi.stubEnv("CLERK_SECRET_KEY", "");
  vi.stubEnv("NODE_ENV", "development");
  expect(isLocalAuth()).toBe(true);
  vi.stubEnv("NODE_ENV", "test");
  expect(isLocalAuth()).toBe(true);
});

test("the cookie value must be one of the fixed demo ids", () => {
  expect(localUserFor("local_alice")?.email).toBe("alice+clerk_test@example.com");
  expect(localUserFor("local_bob")?.name).toBe("Bob Ortiz");
  expect(localUserFor("local_carol")?.name).toBe("Carol Diaz");
  for (const bad of [undefined, "", "alice", "user_alice", "local_alice ", "local_mallory"]) expect(localUserFor(bad)).toBeNull();
});

test("reads local_user from a raw Cookie header", () => {
  expect(localUserIdFromCookieHeader(`theme=dark; ${LOCAL_USER_COOKIE}=local_bob; x=1`)).toBe("local_bob");
  expect(localUserIdFromCookieHeader("theme=dark")).toBeUndefined();
  expect(localUserIdFromCookieHeader(undefined)).toBeUndefined();
});
