import { NextResponse, type NextRequest } from "next/server";
import { deleteSession, userFromToken } from "@/lib/session";
import { SESSION_COOKIE } from "@/lib/types";

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!(await userFromToken(token))) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  await deleteSession(token!);
  const res = new NextResponse(null, { status: 204 });
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 });
  return res;
}
