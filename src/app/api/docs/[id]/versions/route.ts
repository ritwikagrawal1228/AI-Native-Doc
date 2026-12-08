import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createVersion, listVersions } from "@/lib/versions";

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/docs/[id]/versions">) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  const result = await listVersions(id, user.id);
  return Response.json(result.body, { status: result.status });
}

export async function POST(req: NextRequest, ctx: RouteContext<"/api/docs/[id]/versions">) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  const text = await req.text();
  let body: unknown = {};
  if (text.trim()) {
    try {
      body = JSON.parse(text);
    } catch {
      return Response.json({ error: "Body must be JSON" }, { status: 400 });
    }
  }
  const result = await createVersion(id, user.id, body);
  return Response.json(result.body, { status: result.status });
}
