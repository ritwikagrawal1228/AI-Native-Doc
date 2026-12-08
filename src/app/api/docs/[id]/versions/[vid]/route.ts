import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getVersion } from "@/lib/versions";

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/docs/[id]/versions/[vid]">) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { id, vid } = await ctx.params;
  const result = await getVersion(id, vid, user.id);
  return Response.json(result.body, { status: result.status });
}
