import { can, getDocRole } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { CommentError, deleteComment, setResolved, updateCommentBody } from "@/lib/comments";
import { getDb } from "@/lib/db";

export async function PATCH(req: Request, ctx: RouteContext<"/api/docs/[id]/comments/[cid]">) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { id, cid } = await ctx.params;
  const role = await getDocRole(id, user.id);
  if (role === null) return Response.json({ error: "Document not found" }, { status: 404 });
  if (!can(role, "comment")) return Response.json({ error: "You do not have permission to comment on this document" }, { status: 403 });
  const parsed = updateCommentBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, { status: 400 });
  try {
    const comment = await setResolved(await getDb(), id, role, cid, parsed.data.resolved);
    return Response.json({ comment });
  } catch (e) {
    if (e instanceof CommentError) return Response.json({ error: e.message }, { status: e.status });
    throw e;
  }
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/docs/[id]/comments/[cid]">) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { id, cid } = await ctx.params;
  try {
    await deleteComment(await getDb(), id, await getDocRole(id, user.id), user.id, cid);
    return new Response(null, { status: 204 });
  } catch (e) {
    if (e instanceof CommentError) return Response.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
