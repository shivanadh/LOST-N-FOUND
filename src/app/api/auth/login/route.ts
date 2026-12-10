import { NextResponse } from "next/server";
import { createSessionResponse, getClientIp } from "@/lib/api-auth";
import { getGoogleServicesStatus } from "@/lib/config";
import { DEMO_ACCOUNTS } from "@/lib/constants";
import { checkRateLimit, verifyPasswordAsync } from "@/lib/security";
import { readDatabase } from "@/lib/store";
import { loginSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipRl = checkRateLimit(`login-ip:${ip}`, 20, 60_000);
    if (!ipRl.allowed) {
      return NextResponse.json({ error: "Too many login attempts. Try again shortly." }, { status: 429 });
    }

    const body = await req.json();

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
      return createSessionResponse(user, 200, req);
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid credentials" }, { status: 400 });
    }

    const emailRl = checkRateLimit(`login-email:${parsed.data.email.toLowerCase()}`, 10, 60_000);
    if (!emailRl.allowed) {
      return NextResponse.json({ error: "Too many login attempts for this account. Try again shortly." }, { status: 429 });
    }

    const db = readDatabase();
    const user = db.users.find((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase());
    if (!user || !(await verifyPasswordAsync(parsed.data.password, user.passwordHash))) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }
    if (user.suspended) {
      return NextResponse.json({ error: "Account suspended by administrator" }, { status: 403 });
    }

    return createSessionResponse(user, 200, req);
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}
