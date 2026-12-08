import { NextRequest } from "next/server";
import { beforeAll, expect, test, vi } from "vitest";
import { getDb, schema } from "@/lib/db";

// Clerk without network or keys: a fixed signed-in user and a fake user directory.
const state = vi.hoisted(() => ({ userId: "user_alice" as string | null, failSearch: false, queries: [] as (string | undefined)[] }));
const clerkUser = (id: string, first: string, last: string, email: string) => ({
  id,
  fullName: `${first} ${last}`,
  username: null,
  primaryEmailAddress: { emailAddress: email },
  emailAddresses: [{ emailAddress: email }],
});
vi.mock("@clerk/nextjs/server", () => {
  const directory = [
    clerkUser("user_alice", "Alice", "Chen", "alice@example.com"),
    clerkUser("user_bob", "Bob", "Ortiz", "Bob@Example.com"),
  ];
  return {
    auth: async () => ({ userId: state.userId }),
    currentUser: async () => directory.find((u) => u.id === state.userId) ?? null,
    clerkClient: async () => ({
      users: {
        getUserList: async ({ query }: { query?: string }) => {
          if (state.failSearch) throw new Error("Clerk down");
          state.queries.push(query);
          const q = query?.toLowerCase() ?? "";
          return { data: directory.filter((u) => `${u.fullName} ${u.primaryEmailAddress.emailAddress}`.toLowerCase().includes(q)) };
        },
      },
    }),
  };
});

(globalThis as unknown as { __db?: ReturnType<typeof getDb> }).__db = getDb("file::memory:");
let GET: typeof import("./route").GET;
beforeAll(async () => {
  ({ GET } = await import("./route"));
});
const req = (q?: string) => new NextRequest(`http://localhost/api/users${q === undefined ? "" : `?q=${encodeURIComponent(q)}`}`);

test("signed out is 401", async () => {
  state.userId = null;
  expect((await GET(req("bob"))).status).toBe(401);
  state.userId = "user_alice";
});

test("searches Clerk, leaves out self, and stores the found users locally", async () => {
  const res = await GET(req(" bob "));
  expect(res.status).toBe(200);
  const { users } = await res.json();
  expect(state.queries.at(-1)).toBe("bob");
  expect(users).toHaveLength(1);
  expect(users[0]).toMatchObject({ id: "user_bob", name: "Bob Ortiz", email: "bob@example.com" });

  const all = (await (await GET(req())).json()).users as { id: string }[];
  expect(all.map((u) => u.id)).toEqual(["user_bob"]);

  const db = await getDb();
  const rows = await db.select({ id: schema.users.id }).from(schema.users);
  expect(rows.map((r) => r.id).sort()).toEqual(["user_alice", "user_bob"]);
});

test("a Clerk failure is reported, not swallowed", async () => {
  state.failSearch = true;
  const res = await GET(req("bob"));
  state.failSearch = false;
  expect(res.status).toBe(502);
  expect((await res.json()).error).toBeTruthy();
});
