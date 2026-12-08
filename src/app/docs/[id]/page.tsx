import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { DocumentWorkspace } from "@/components/doc/DocumentWorkspace";
import { getCurrentUser } from "@/lib/auth";
import { DocError, getDoc } from "@/lib/docs";

export default async function DocumentPage({ params }: PageProps<"/docs/[id]">) {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const doc = await getDoc(user, id).catch((error: unknown) => {
    if (error instanceof DocError && error.status === 404) notFound();
    throw error;
  });

  return <DocumentWorkspace key={doc.id} docId={doc.id} initialTitle={doc.title} role={doc.role} user={user} />;
}
