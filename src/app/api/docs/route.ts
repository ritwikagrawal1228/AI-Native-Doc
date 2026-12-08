import { getCurrentUser } from "@/lib/auth";
import { createDoc, listDocs, readJson, respond } from "@/lib/docs";

const unauthorized = () => Response.json({ error: "Not signed in" }, { status: 401 });

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return respond(async () => Response.json(await listDocs(user)));
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return respond(async () => Response.json({ doc: await createDoc(user, await readJson(req)) }, { status: 201 }));
}
