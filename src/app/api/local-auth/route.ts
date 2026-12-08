import { NextResponse } from "next/server";
import { DEMO_USERS, isLocalAuth, LOCAL_USER_COOKIE } from "@/lib/localAuth";

// Demo sign-in only: 404 whenever Clerk is configured or this is production.
export async function POST(req: Request) {
  if (!isLocalAuth()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = (await req.json().catch(() => null)) as { user?: unknown } | null;
  const demo = DEMO_USERS.find((d) => d.key === body?.user);
  if (!demo) return NextResponse.json({ error: "Unknown demo user" }, { status: 400 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(LOCAL_USER_COOKIE, demo.user.id, { httpOnly: true, sameSite: "lax", path: "/" });
  return res;
}

export async function DELETE() {
  if (!isLocalAuth()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(LOCAL_USER_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}
