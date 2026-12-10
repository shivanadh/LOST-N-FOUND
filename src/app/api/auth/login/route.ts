import { NextResponse } from "next/server";
import { getGoogleServicesStatus } from "@/lib/config";
import { DEMO_ACCOUNTS } from "@/lib/constants";
import { SESSION_COOKIE_NAME, signSessionToken, verifyPasswordAsync } from "@/lib/security";
import { readDatabase } from "@/lib/store";
import { loginSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    // Support one-click Demo Login ONLY when Demo Mode is enabled
    if (body?.demoRole && ["student", "finder", "admin"].includes(body.demoRole)) {
      if (!getGoogleServicesStatus().demoMode) {
        return NextResponse.json(
          { error: "Demo login is disabled when running in production mode." },
          { status: 403 }
        );
      }
      const demoAcc = DEMO_ACCOUNTS[body.demoRole as keyof typeof DEMO_ACCOUNTS];
      const db = readDatabase();
      const user = db.users.find((u) => u.id === demoAcc.id) ?? {
        ...demoAcc,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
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
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid credentials" }, { status: 400 });
    }

    const db = readDatabase();
    const user = db.users.find((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase());
    if (!user || !(await verifyPasswordAsync(parsed.data.password, user.passwordHash))) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }
    if (user.suspended) {
      return NextResponse.json({ error: "Account suspended by administrator" }, { status: 403 });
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
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}
