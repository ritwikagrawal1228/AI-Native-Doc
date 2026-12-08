import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, expect, test } from "vitest";

const dir = mkdtempSync(path.join(tmpdir(), "auth-routes-"));
process.env.DATABASE_URL = `file:${path.join(dir, "test.db")}`;

let signup: typeof import("@/app/api/auth/signup/route");
let login: typeof import("@/app/api/auth/login/route");
let logout: typeof import("@/app/api/auth/logout/route");
let me: typeof import("@/app/api/auth/me/route");
let users: typeof import("@/app/api/users/route");

beforeAll(async () => {
  signup = await import("@/app/api/auth/signup/route");
  login = await import("@/app/api/auth/login/route");
  logout = await import("@/app/api/auth/logout/route");
  me = await import("@/app/api/auth/me/route");
  users = await import("@/app/api/users/route");
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

function post(url: string, body?: unknown, cookie?: string) {
  return new NextRequest(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function get(url: string, cookie?: string) {
  return new NextRequest(`http://localhost${url}`, { headers: cookie ? { cookie } : {} });
}

function sessionCookie(res: Response): string {
  const match = res.headers.get("set-cookie")?.match(/session=([^;]+)/);
  if (!match) throw new Error("no session cookie set");
  return `session=${match[1]}`;
}

test("signup then login works", async () => {
  const res = await signup.POST(post("/api/auth/signup", { name: "Dana", email: "Dana@Example.com", password: "password1" }));
  expect(res.status).toBe(201);
  const { user } = await res.json();
  expect(user.email).toBe("dana@example.com");
  expect(user.color).toMatch(/^#[0-9a-f]{6}$/);
  expect(res.headers.get("set-cookie")).toMatch(/HttpOnly/i);

  const meRes = await me.GET(get("/api/auth/me", sessionCookie(res)));
  expect((await meRes.json()).user.id).toBe(user.id);

  const loginRes = await login.POST(post("/api/auth/login", { email: "DANA@example.com", password: "password1" }));
  expect(loginRes.status).toBe(200);
  expect((await loginRes.json()).user.id).toBe(user.id);
  expect(sessionCookie(loginRes)).toMatch(/^session=/);
});

test("wrong password and unknown email are 401 with the same error", async () => {
  const wrong = await login.POST(post("/api/auth/login", { email: "alice@example.com", password: "wrongpass" }));
  const unknown = await login.POST(post("/api/auth/login", { email: "nobody@example.com", password: "wrongpass" }));
  expect(wrong.status).toBe(401);
  expect(unknown.status).toBe(401);
  expect(await wrong.json()).toEqual(await unknown.json());
});

test("duplicate email is 409", async () => {
  const res = await signup.POST(post("/api/auth/signup", { name: "Alice 2", email: "ALICE@example.com", password: "password1" }));
  expect(res.status).toBe(409);
});

test("short password and bad body are 400", async () => {
  expect((await signup.POST(post("/api/auth/signup", { name: "E", email: "e@example.com", password: "short" }))).status).toBe(400);
  expect((await login.POST(post("/api/auth/login", { email: "not-an-email", password: "x" }))).status).toBe(400);
});

test("logout invalidates the session", async () => {
  const res = await login.POST(post("/api/auth/login", { email: "bob@example.com", password: "demo1234" }));
  const cookie = sessionCookie(res);
  expect((await me.GET(get("/api/auth/me", cookie))).status).toBe(200);

  const out = await logout.POST(post("/api/auth/logout", undefined, cookie));
  expect(out.status).toBe(204);
  expect((await me.GET(get("/api/auth/me", cookie))).status).toBe(401);
  expect((await logout.POST(post("/api/auth/logout", undefined, cookie))).status).toBe(401);
});

test("users search matches name or email, without self", async () => {
  const res = await login.POST(post("/api/auth/login", { email: "alice@example.com", password: "demo1234" }));
  const cookie = sessionCookie(res);
  const all = (await (await users.GET(get("/api/users", cookie))).json()).users as { email: string }[];
  expect(all.map((u) => u.email)).not.toContain("alice@example.com");
  expect(all.map((u) => u.email)).toContain("bob@example.com");
  const byName = (await (await users.GET(get("/api/users?q=ortiz", cookie))).json()).users as { email: string }[];
  expect(byName.map((u) => u.email)).toEqual(["bob@example.com"]);
  const byEmail = (await (await users.GET(get("/api/users?q=carol@", cookie))).json()).users as { email: string }[];
  expect(byEmail.map((u) => u.email)).toEqual(["carol@example.com"]);
  expect((await users.GET(get("/api/users"))).status).toBe(401);
});
