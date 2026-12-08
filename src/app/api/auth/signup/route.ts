import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { createSession } from "@/lib/session";
import { SESSION_COOKIE, type User } from "@/lib/types";

const Body = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

const COLORS = ["#1f4fd1", "#b4530a", "#0f766e", "#9333ea", "#be123c", "#4d7c0f", "#0369a1", "#a16207"];

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  const { name, email, password } = parsed.data;

  const db = await getDb();
  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
  if (existing) return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });

  const user: User = { id: crypto.randomUUID(), name, email, color: COLORS[Math.floor(Math.random() * COLORS.length)] };
  try {
    await db.insert(schema.users).values({ ...user, passwordHash: hashPassword(password) });
  } catch {
    // Lost a race against a concurrent signup with the same email (UNIQUE constraint).
    return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
  }

  const { token, expiresAt } = await createSession(user.id);
  const res = NextResponse.json({ user }, { status: 201 });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAt),
  });
  return res;
}
