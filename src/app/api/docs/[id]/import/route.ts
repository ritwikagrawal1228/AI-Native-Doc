import { can, getDocRole } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { fileToHtml, ImportError } from "@/lib/import";

/** Parses an uploaded file into sanitized HTML for insertion into this document; creates nothing. */
export async function POST(req: Request, ctx: RouteContext<"/api/docs/[id]/import">) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  const role = await getDocRole(id, user.id);
  if (!role) return Response.json({ error: "Document not found" }, { status: 404 });
  if (!can(role, "edit")) return Response.json({ error: "You do not have permission to do that" }, { status: 403 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Attach a file in the \"file\" field" }, { status: 400 });
  try {
    return Response.json({ html: await fileToHtml(file.name, Buffer.from(await file.arrayBuffer())) });
  } catch (e) {
    if (e instanceof ImportError) return Response.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
