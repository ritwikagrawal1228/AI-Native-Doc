import { NextResponse, type NextRequest } from "next/server";
import { userFromToken } from "@/lib/session";
import { SESSION_COOKIE } from "@/lib/types";

// Signed-out page visits go to /login. API routes answer 401 themselves.
export async function proxy(request: NextRequest) {
  if (await userFromToken(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/((?!(?:login|signup|api|collab)(?:/|$)|_next/static|_next/image|favicon\\.ico$|.*\\.[^/]+$).*)"],
};
