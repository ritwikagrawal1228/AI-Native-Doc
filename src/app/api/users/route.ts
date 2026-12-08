import { NextResponse, type NextRequest } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { and, like, ne, or, sql } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { DEMO_USERS, isLocalAuth } from "@/lib/localAuth";
import { toLocalUser, upsertUser } from "@/lib/session";

// Searches Clerk, not only the local table, so an owner can share with anyone who has signed up.
export async function GET(req: NextRequest) {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (isLocalAuth()) {
    // Demo sign-in: make sure every demo person exists, then search the local table.
    await Promise.all(DEMO_USERS.map((d) => upsertUser(d.user)));
    const db = await getDb();
    const pattern = `%${q.toLowerCase()}%`;
    const rows = await db
      .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email, color: schema.users.color })
      .from(schema.users)
      .where(and(ne(schema.users.id, me.id), or(like(sql`lower(${schema.users.name})`, pattern), like(schema.users.email, pattern))))
      .limit(20);
    return NextResponse.json({ users: rows });
  }
  let found;
  try {
    const clerk = await clerkClient();
    found = (await clerk.users.getUserList({ query: q || undefined, limit: 20 })).data;
  } catch {
    return NextResponse.json({ error: "User search is unavailable, try again" }, { status: 502 });
  }
  const users = await Promise.all(found.filter((u) => u.id !== me.id).map((u) => upsertUser(toLocalUser(u))));
  return NextResponse.json({ users });
}
