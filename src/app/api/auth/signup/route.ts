import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createSessionResponse, getClientIp } from "@/lib/api-auth";
import { checkRateLimit, hashPasswordAsync } from "@/lib/security";
import { readDatabase, writeDatabase } from "@/lib/store";
import { signupSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipRl = checkRateLimit(`signup-ip:${ip}`, 10, 60_000);
    if (!ipRl.allowed) {
      return NextResponse.json({ error: "Too many signup attempts. Try again shortly." }, { status: 429 });
    }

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

    return createSessionResponse(newUser, 201, req);
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}
