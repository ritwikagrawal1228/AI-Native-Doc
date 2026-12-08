import { eq } from "drizzle-orm";
import { can, getDocRole } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { exportFileName, htmlDocument, htmlToMarkdown } from "@/lib/import";

export async function GET(req: Request, ctx: RouteContext<"/api/docs/[id]/export">) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  const role = await getDocRole(id, user.id);
  if (!can(role, "read")) return Response.json({ error: "Document not found" }, { status: 404 });
  const format = new URL(req.url).searchParams.get("format") ?? "md";
  if (format !== "md" && format !== "html") return Response.json({ error: "format must be md or html" }, { status: 400 });
  const db = await getDb();
  const [doc] = await db
    .select({ title: schema.documents.title, content: schema.documents.content })
    .from(schema.documents)
    .where(eq(schema.documents.id, id));
  if (!doc) return Response.json({ error: "Document not found" }, { status: 404 });
  const body = format === "md" ? htmlToMarkdown(doc.content) : htmlDocument(doc.title, doc.content);
  const fileName = exportFileName(doc.title, format);
  return new Response(body, {
    headers: {
      "Content-Type": format === "md" ? "text/markdown; charset=utf-8" : "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
