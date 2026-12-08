import { Suspense } from "react";
import { Text } from "@astryxdesign/core/Text";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AppHeader } from "@/components/AppHeader";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { getCurrentUser } from "@/lib/auth";

async function SignedInHome() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <>
      <AppHeader user={user} />
      <Dashboard key={user.id} />
    </>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<Text>Loading documents…</Text>}>
      <SignedInHome />
    </Suspense>
  );
}
