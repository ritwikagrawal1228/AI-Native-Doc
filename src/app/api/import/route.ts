import { getCurrentUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { fileToHtml, ImportError, titleFromFileName } from "@/lib/import";
import type { Doc } from "@/lib/types";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Attach a file in the \"file\" field" }, { status: 400 });
  let content: string;
  try {
    content = await fileToHtml(file.name, Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    if (e instanceof ImportError) return Response.json({ error: e.message }, { status: e.status });
    throw e;
  }
  const now = Date.now();
  const row = { id: crypto.randomUUID(), title: titleFromFileName(file.name), content, ownerId: user.id, createdAt: now, updatedAt: now };
  const db = await getDb();
  await db.insert(schema.documents).values(row);
  const doc: Doc = { ...row, ownerName: user.name, role: "owner", linkAccess: "none" };
  return Response.json({ doc }, { status: 201 });
}
