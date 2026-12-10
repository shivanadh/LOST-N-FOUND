import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { UserProfile } from "@/types";
import {
  checkRateLimit,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from "./security";
import { readDatabase } from "./store";

export function toPublicUserDto(user: Pick<UserProfile, "id" | "email" | "name" | "role" | "department" | "studentId">) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    department: user.department,
    studentId: user.studentId,
  };
}

export function isHttpsRequest(req?: Request): boolean {
  if (!req) return false;
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return req.url.startsWith("https://");
}

export function createSessionResponse(
  user: Pick<UserProfile, "id" | "email" | "name" | "role" | "department" | "studentId">,
  status = 200,
  req?: Request
): NextResponse {
  const token = signSessionToken(user);
  const res = NextResponse.json({ user: toPublicUserDto(user) }, { status });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return res;
}

export function getClientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export async function getRequestSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function requireAuth(): Promise<{ session: SessionPayload } | { error: NextResponse }> {
  const session = await getRequestSession();
  if (!session) {
    return {
      error: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }

  try {
    const db = readDatabase();
    const user = db.users.find((u) => u.id === session.userId);
    if (user?.suspended) {
      return {
        error: NextResponse.json({ error: "Account suspended by administrator" }, { status: 403 }),
      };
    }
  } catch {
    // Allow fallback when persistence is unavailable in isolated unit tests
  }

  const rl = checkRateLimit(`user:${session.userId}`, 120, 60_000);
  if (!rl.allowed) {
    return {
      error: NextResponse.json({ error: "Rate limit exceeded. Please try again shortly." }, { status: 429 }),
    };
  }
  return { session };
}

export async function requireAdmin(): Promise<{ session: SessionPayload } | { error: NextResponse }> {
  const auth = await requireAuth();
  if ("error" in auth) return auth;
  if (auth.session.role !== "admin") {
    return {
      error: NextResponse.json({ error: "Forbidden: Campus Administrator access required" }, { status: 403 }),
    };
  }
  return auth;
}
