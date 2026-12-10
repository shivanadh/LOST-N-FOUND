import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-auth";
import { readDatabase, writeDatabase } from "@/lib/store";

export async function GET() {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const db = readDatabase();
  const notifications = db.notifications.filter((n) => n.userId === auth.session.userId);
  return NextResponse.json({ notifications });
}

export async function PATCH(req: Request) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const db = readDatabase();
    const now = new Date().toISOString();

    if (body.markAllRead) {
      db.notifications.forEach((n) => {
        if (n.userId === auth.session.userId) {
          n.read = true;
          n.updatedAt = now;
        }
      });
    } else if (body.notificationId) {
      const target = db.notifications.find(
        (n) => n.id === body.notificationId && n.userId === auth.session.userId
      );
      if (target) {
        target.read = true;
        target.updatedAt = now;
      }
    }

    writeDatabase(db);
    const notifications = db.notifications.filter((n) => n.userId === auth.session.userId);
    return NextResponse.json({ notifications });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
