import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { hashPasswordAsync, SESSION_COOKIE_NAME, signSessionToken } from "@/lib/security";
import { readDatabase, writeDatabase } from "@/lib/store";
import { signupSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid signup input" }, { status: 400 });
    }

    const db = readDatabase();
    const exists = db.users.some((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase());
    if (exists) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }

    const now = new Date().toISOString();
    const newUser = {
      id: `user-${crypto.randomUUID().slice(0, 8)}`,
      email: parsed.data.email.toLowerCase(),
      name: parsed.data.name,
      role: "student" as const,
      department: parsed.data.department || "General Studies",
      studentId: parsed.data.studentId || `STU-${Math.floor(1000 + Math.random() * 9000)}`,
      passwordHash: await hashPasswordAsync(parsed.data.password),
      createdAt: now,
      updatedAt: now,
    };

    db.users.push(newUser);
    writeDatabase(db);

    const token = signSessionToken(newUser);
    const res = NextResponse.json(
      {
        user: {
          id: newUser.id,
          email: newUser.email,
          name: newUser.name,
          role: newUser.role,
          department: newUser.department,
          studentId: newUser.studentId,
        },
      },
      { status: 201 }
    );
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}
