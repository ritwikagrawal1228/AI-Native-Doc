import type { User } from "./types";

// No Clerk or Next.js imports here: the proxy, the WebSocket server and route handlers all use this file.

/** Demo sign-in replaces Clerk only when there is no Clerk secret AND this is not a production run. */
export function isLocalAuth(): boolean {
  return !process.env.CLERK_SECRET_KEY && process.env.NODE_ENV !== "production";
}

/** Cookie holding the signed-in demo user's id. */
export const LOCAL_USER_COOKIE = "local_user";

export const DEMO_USERS = [
  { key: "alice", user: { id: "local_alice", name: "Alice Chen", email: "alice+clerk_test@example.com", color: "#1f4fd1" } },
  { key: "bob", user: { id: "local_bob", name: "Bob Ortiz", email: "bob+clerk_test@example.com", color: "#0f766e" } },
  { key: "carol", user: { id: "local_carol", name: "Carol Diaz", email: "carol+clerk_test@example.com", color: "#9333ea" } },
] as const satisfies readonly { key: string; user: User }[];

/** The demo user whose id is in the cookie; any other value means signed out. */
export function localUserFor(id: string | undefined): User | null {
  return DEMO_USERS.find((d) => d.user.id === id)?.user ?? null;
}

/** The `local_user` value from a raw Cookie header. */
export function localUserIdFromCookieHeader(cookieHeader: string | undefined): string | undefined {
  const pair = cookieHeader
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${LOCAL_USER_COOKIE}=`));
  return pair?.slice(LOCAL_USER_COOKIE.length + 1);
}
