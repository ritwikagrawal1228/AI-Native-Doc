import { can, getDocRole } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { CommentError, createComment, createCommentBody, listThreads } from "@/lib/comments";
import { getDb } from "@/lib/db";

export async function GET(_req: Request, ctx: RouteContext<"/api/docs/[id]/comments">) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    const threads = await listThreads(await getDb(), id, await getDocRole(id, user.id));
    return Response.json({ threads });
  } catch (e) {
    if (e instanceof CommentError) return Response.json({ error: e.message }, { status: e.status });
    throw e;
  }
}

export async function POST(req: Request, ctx: RouteContext<"/api/docs/[id]/comments">) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  const role = await getDocRole(id, user.id);
  if (role === null) return Response.json({ error: "Document not found" }, { status: 404 });
  if (!can(role, "comment")) return Response.json({ error: "You do not have permission to comment on this document" }, { status: 403 });
  const parsed = createCommentBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, { status: 400 });
  try {
    const comment = await createComment(await getDb(), id, role, user, parsed.data);
    return Response.json({ comment }, { status: 201 });
  } catch (e) {
    if (e instanceof CommentError) return Response.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
