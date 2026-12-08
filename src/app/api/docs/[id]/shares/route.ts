import { getCurrentUser } from "@/lib/auth";
import { listShares, readJson, respond, upsertShare } from "@/lib/docs";

const unauthorized = () => Response.json({ error: "Not signed in" }, { status: 401 });

export async function GET(_req: Request, ctx: RouteContext<"/api/docs/[id]/shares">) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;
  return respond(async () => Response.json({ shares: await listShares(user, id) }));
}

export async function PUT(req: Request, ctx: RouteContext<"/api/docs/[id]/shares">) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;
  return respond(async () => Response.json({ share: await upsertShare(user, id, await readJson(req)) }));
}
