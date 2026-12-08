import { NextResponse, type NextRequest } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { getCurrentUser } from "@/lib/auth";
import { toLocalUser, upsertUser } from "@/lib/session";

// Searches Clerk, not only the local table, so an owner can share with anyone who has signed up.
export async function GET(req: NextRequest) {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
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
