import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { checkRateLimit, SESSION_COOKIE_NAME, verifySessionToken, type SessionPayload } from "./security";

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
