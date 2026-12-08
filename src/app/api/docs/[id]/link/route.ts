import { getCurrentUser } from "@/lib/auth";
import { readJson, respond, setLinkAccess } from "@/lib/docs";

export async function PUT(req: Request, ctx: RouteContext<"/api/docs/[id]/link">) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  return respond(async () => Response.json({ linkAccess: await setLinkAccess(user, id, await readJson(req)) }));
}
