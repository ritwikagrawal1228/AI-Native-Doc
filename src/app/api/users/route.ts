import { NextResponse, type NextRequest } from "next/server";
import { and, asc, ne, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { userFromToken } from "@/lib/session";
import { SESSION_COOKIE } from "@/lib/types";

export async function GET(req: NextRequest) {
  const me = await userFromToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!me) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase();
  const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const db = await getDb();
  const users = await db
    .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email, color: schema.users.color })
    .from(schema.users)
    .where(
      and(
        ne(schema.users.id, me.id),
        or(sql`${schema.users.name} LIKE ${pattern} ESCAPE '\\'`, sql`${schema.users.email} LIKE ${pattern} ESCAPE '\\'`),
      ),
    )
    .orderBy(asc(schema.users.name))
    .limit(20);
  return NextResponse.json({ users });
}
