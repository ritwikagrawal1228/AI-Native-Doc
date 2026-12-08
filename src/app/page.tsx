import { Suspense } from "react";
import { Text } from "@astryxdesign/core/Text";
import { connection } from "next/server";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { LandingPage } from "@/components/landing/LandingPage";
import { getCurrentUser } from "@/lib/auth";

async function HomeContent() {
  await connection();
  const user = await getCurrentUser();
  if (!user) return <LandingPage />;

  return <Dashboard key={user.id} user={user} />;
}

export default function Home() {
  return (
    <Suspense fallback={<Text>Loading…</Text>}>
      <HomeContent />
    </Suspense>
  );
}
