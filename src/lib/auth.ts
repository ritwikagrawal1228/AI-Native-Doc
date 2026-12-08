import { cookies } from "next/headers";
import { userFromToken } from "./session";
import { SESSION_COOKIE, type User } from "./types";

/** The signed-in user for a route handler or server component, or null. */
export async function getCurrentUser(): Promise<User | null> {
  return userFromToken((await cookies()).get(SESSION_COOKIE)?.value);
}
