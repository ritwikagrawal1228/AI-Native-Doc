import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPublic = createRouteMatcher(["/", "/login(.*)", "/signup(.*)", "/api(.*)"]);

// Protected page visits require sign-in. API routes answer 401 JSON themselves.
export default clerkMiddleware(async (auth, req) => {
  if (isPublic(req)) return;
  const { userId } = await auth();
  if (!userId) return NextResponse.redirect(new URL("/login", req.url));
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files.
    "/((?!_next|collab|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|mp4)).*)",
    // Always run for API routes, so auth() works in route handlers.
    "/(api|trpc)(.*)",
  ],
};
