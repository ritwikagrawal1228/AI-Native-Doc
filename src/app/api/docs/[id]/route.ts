import { getCurrentUser } from "@/lib/auth";
import { deleteDoc, getDoc, readJson, respond, updateDoc } from "@/lib/docs";

const unauthorized = () => Response.json({ error: "Not signed in" }, { status: 401 });

export async function GET(_req: Request, ctx: RouteContext<"/api/docs/[id]">) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;
  return respond(async () => Response.json({ doc: await getDoc(user, id) }));
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/docs/[id]">) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;
  return respond(async () => Response.json({ doc: await updateDoc(user, id, await readJson(req)) }));
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/docs/[id]">) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;
  return respond(async () => {
    await deleteDoc(user, id);
    return new Response(null, { status: 204 });
  });
}
