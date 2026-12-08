import { getCurrentUser } from "@/lib/auth";
import { removeShare, respond } from "@/lib/docs";

export async function DELETE(_req: Request, ctx: RouteContext<"/api/docs/[id]/shares/[userId]">) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { id, userId } = await ctx.params;
  return respond(async () => {
    await removeShare(user, id, userId);
    return new Response(null, { status: 204 });
  });
}
