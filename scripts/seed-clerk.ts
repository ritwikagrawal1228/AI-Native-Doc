// Creates the demo users in Clerk (if missing) and their local rows. Safe to run again.
// Run: npx tsx scripts/seed-clerk.ts   (reads CLERK_SECRET_KEY and DATABASE_URL from .env.local or the environment)
import { existsSync } from "node:fs";
import { createClerkClient } from "@clerk/backend";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const PASSWORD = "DocsDemo2026!";
const DEMO = [
  { firstName: "Alice", lastName: "Chen", email: "alice+clerk_test@example.com" },
  { firstName: "Bob", lastName: "Ortiz", email: "bob+clerk_test@example.com" },
  { firstName: "Carol", lastName: "Diaz", email: "carol+clerk_test@example.com" },
];

async function main() {
  if (!process.env.CLERK_SECRET_KEY) throw new Error("CLERK_SECRET_KEY is not set (put it in .env.local)");
  // Imported after the env file is loaded: the database module reads DATABASE_URL.
  const { toLocalUser, upsertUser } = await import("../src/lib/session");
  const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });

  for (const d of DEMO) {
    const { data } = await clerk.users.getUserList({ emailAddress: [d.email] });
    const user =
      data[0] ??
      (await clerk.users.createUser({
        emailAddress: [d.email],
        username: `${d.firstName.toLowerCase()}-demo`, // this Clerk instance requires a username
        password: PASSWORD,
        firstName: d.firstName,
        lastName: d.lastName,
        // The demo password is fixed by the brief and shorter than this instance's 15-character minimum.
        skipPasswordChecks: true,
      }));
    const local = await upsertUser(toLocalUser(user));
    console.log(`${data[0] ? "exists " : "created"} ${local.email} (${local.id})`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
