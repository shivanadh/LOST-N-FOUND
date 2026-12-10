import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/security";
import { readDatabase, writeDatabase } from "@/lib/store";

/**
 * Exchanges a verified Firebase ID Token for an HTTP-only signed session cookie.
 * Uses Firebase Identity Toolkit's accounts:lookup REST endpoint when configured.
 */
export async function POST(req: Request) {
  try {
    const { idToken } = (await req.json()) as { idToken?: string };
    const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();

    if (!apiKey || !idToken) {
      return NextResponse.json(
        { error: "Firebase Authentication is not configured on this server." },
        { status: 400 }
      );
    }

    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!verifyRes.ok) {
      return NextResponse.json({ error: "Invalid Firebase ID token" }, { status: 401 });
    }

    const verifyJson = (await verifyRes.json()) as {
      users?: Array<{ localId: string; email?: string; displayName?: string }>;
    };
    const fbUser = verifyJson.users?.[0];
    if (!fbUser?.email) {
      return NextResponse.json({ error: "Firebase account missing email" }, { status: 401 });
    }

    const db = readDatabase();
    let user = db.users.find((u) => u.email.toLowerCase() === fbUser.email!.toLowerCase());
    if (!user) {
      const now = new Date().toISOString();
      user = {
        id: `user-${crypto.randomUUID().slice(0, 8)}`,
        email: fbUser.email.toLowerCase(),
        name: fbUser.displayName || fbUser.email.split("@")[0],
        role: "student",
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(user);
      writeDatabase(db);
    }

    const token = signSessionToken(user);
    const res = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        department: user.department,
        studentId: user.studentId,
      },
    });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Firebase token exchange failed" }, { status: 500 });
  }
}
