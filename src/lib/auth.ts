import { auth, currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb, schema } from "./db";
import { isLocalAuth, LOCAL_USER_COOKIE, localUserFor } from "./localAuth";
import { toLocalUser, upsertUser } from "./session";
import type { User } from "./types";

/** The signed-in user for a route handler or server component, or null. */
export async function getCurrentUser(): Promise<User | null> {
  if (isLocalAuth()) {
    const local = localUserFor((await cookies()).get(LOCAL_USER_COOKIE)?.value);
    return local ? upsertUser(local) : null;
  }
  const { userId } = await auth();
  if (!userId) return null;
  const db = await getDb();
  const [row] = await db
    .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email, color: schema.users.color })
    .from(schema.users)
    .where(eq(schema.users.id, userId));
  if (row) return row;
  // First visit of this Clerk user: create the local row from Clerk's profile.
  const clerkUser = await currentUser();
  return clerkUser ? upsertUser(toLocalUser(clerkUser)) : null;
}
