import { listAttachments, MAX_ATTACHMENT_BYTES, uploadAttachment } from "@/lib/attachments";
import { getCurrentUser } from "@/lib/auth";
import { DocError, respond } from "@/lib/docs";

const unauthorized = () => Response.json({ error: "Not signed in" }, { status: 401 });

export async function GET(_req: Request, ctx: RouteContext<"/api/docs/[id]/attachments">) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;
  return respond(async () => Response.json({ attachments: await listAttachments(user, id) }));
}

export async function POST(req: Request, ctx: RouteContext<"/api/docs/[id]/attachments">) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;
  return respond(async () => {
    // Refuse obviously oversized bodies before buffering them; multipart overhead gets 64 KB of slack.
    if (Number(req.headers.get("content-length")) > MAX_ATTACHMENT_BYTES + 65536) throw new DocError(413, "Files can be at most 2 MB");
    const form = await req.formData().catch(() => null);
    const attachment = await uploadAttachment(user, id, form?.get("file"));
    return Response.json({ attachment }, { status: 201 });
  });
}
