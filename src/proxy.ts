import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { isLocalAuth, LOCAL_USER_COOKIE, localUserFor } from "@/lib/localAuth";

const isPublic = createRouteMatcher(["/", "/login(.*)", "/signup(.*)", "/api(.*)"]);

// Protected page visits require sign-in. API routes answer 401 JSON themselves.
const clerk = clerkMiddleware(async (auth, req) => {
  if (isPublic(req)) return;
  const { userId } = await auth();
  if (!userId) return NextResponse.redirect(new URL("/login", req.url));
});

export default function proxy(req: NextRequest, event: NextFetchEvent) {
  if (!isLocalAuth()) return clerk(req, event);
  // Demo sign-in: Clerk is never invoked (it throws without keys).
  if (isPublic(req)) return;
  if (!localUserFor(req.cookies.get(LOCAL_USER_COOKIE)?.value)) return NextResponse.redirect(new URL("/login", req.url));
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files.
    "/((?!_next|collab|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|mp4)).*)",
    // Always run for API routes, so auth() works in route handlers.
    "/(api|trpc)(.*)",
  ],
};
