import { NextResponse, type NextRequest } from "next/server";
import { userFromToken } from "@/lib/session";
import { SESSION_COOKIE } from "@/lib/types";

export async function GET(req: NextRequest) {
  const user = await userFromToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  return NextResponse.json({ user });
}
