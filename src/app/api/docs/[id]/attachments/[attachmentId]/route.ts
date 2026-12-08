import { deleteAttachment, downloadAttachment } from "@/lib/attachments";
import { getCurrentUser } from "@/lib/auth";
import { respond } from "@/lib/docs";

const unauthorized = () => Response.json({ error: "Not signed in" }, { status: 401 });

export async function GET(_req: Request, ctx: RouteContext<"/api/docs/[id]/attachments/[attachmentId]">) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id, attachmentId } = await ctx.params;
  return respond(() => downloadAttachment(user, id, attachmentId));
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/docs/[id]/attachments/[attachmentId]">) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id, attachmentId } = await ctx.params;
  return respond(async () => {
    await deleteAttachment(user, id, attachmentId);
    return new Response(null, { status: 204 });
  });
}
