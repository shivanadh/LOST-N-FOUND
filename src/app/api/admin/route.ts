import { NextResponse } from "next/server";
import { orchestrateAdminReview } from "@/lib/agents/orchestrator";
import { requireAdmin } from "@/lib/api-auth";
import { getGoogleServicesStatus } from "@/lib/config";
import { readDatabase, resetDatabaseToSeed, writeDatabase } from "@/lib/store";
import { adminReviewSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const db = readDatabase();
  const services = getGoogleServicesStatus();

  const totalRecovered = db.recoveryRecords.filter((r) => r.status === "RECOVERED").length;
  const totalReports = db.lostReports.length + db.foundReports.length;
  const pendingVerifications = db.verificationSessions.filter(
    (s) => s.status === "PENDING" || s.status === "ADMIN_REVIEW"
  ).length;
  const suspiciousClaims = db.verificationSessions.filter((s) => s.suspiciousClaim).length;

  // Category breakdown for analytics charts
  const categoryCounts: Record<string, number> = {};
  for (const r of [...db.lostReports, ...db.foundReports]) {
    categoryCounts[r.category] = (categoryCounts[r.category] ?? 0) + 1;
  }

  return NextResponse.json({
    metrics: {
      totalUsers: db.users.length,
      totalLostReports: db.lostReports.length,
      totalFoundReports: db.foundReports.length,
      successfulMatches: db.matches.length,
      pendingVerifications,
      recoveryRate: db.lostReports.length > 0 ? Math.round((totalRecovered / db.lostReports.length) * 100) : 0,
      suspiciousClaims,
      totalRecovered,
      totalReports,
    },
    categoryCounts,
    services,
    users: db.users.map(({ passwordHash: _pw, ...u }) => u),
    lostReports: db.lostReports,
    foundReports: db.foundReports,
    matches: db.matches,
    investigations: db.investigations,
    verificationSessions: db.verificationSessions,
    recoveryRecords: db.recoveryRecords,
    auditLogs: db.auditLogs.slice(0, 50),
  });
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();

    if (body.action === "RESET_DEMO_DATA") {
      const fresh = resetDatabaseToSeed();
      return NextResponse.json({ ok: true, counts: { lost: fresh.lostReports.length, found: fresh.foundReports.length } });
    }

    if (body.action === "TOGGLE_USER_SUSPEND" && typeof body.userId === "string") {
      const db = readDatabase();
      const target = db.users.find((u) => u.id === body.userId);
      if (!target || target.role === "admin") {
        return NextResponse.json({ error: "Cannot modify this user" }, { status: 400 });
      }
      target.suspended = !target.suspended;
      target.updatedAt = new Date().toISOString();
      writeDatabase(db);
      return NextResponse.json({ ok: true, suspended: target.suspended });
    }

    if (
      (body.action === "CLOSE_REPORT" || body.action === "DELETE_REPORT") &&
      typeof body.reportId === "string" &&
      (body.reportType === "lost" || body.reportType === "found")
    ) {
      const db = readDatabase();
      const list = body.reportType === "lost" ? db.lostReports : db.foundReports;
      const idx = list.findIndex((r) => r.id === body.reportId);
      if (idx === -1) {
        return NextResponse.json({ error: "Report not found" }, { status: 404 });
      }
      if (body.action === "CLOSE_REPORT") {
        list[idx].status = "CLOSED";
        list[idx].updatedAt = new Date().toISOString();
      } else {
        list.splice(idx, 1);
      }
      db.auditLogs.unshift({
        id: `audit-${Date.now().toString(36)}`,
        actorId: auth.session.userId,
        actorRole: "admin",
        action: body.action,
        targetType: `${body.reportType}Report`,
        targetId: body.reportId,
        details: `Admin executed ${body.action} on ${body.reportId}`,
        createdAt: new Date().toISOString(),
      });
      writeDatabase(db);
      return NextResponse.json({ ok: true });
    }

    if (typeof body.sessionId === "string") {
      const parsed = adminReviewSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid review payload" },
          { status: 400 }
        );
      }

      const result = orchestrateAdminReview({
        sessionId: body.sessionId,
        adminId: auth.session.userId,
        decision: parsed.data.decision,
        handoverLocation: parsed.data.handoverLocation,
        scheduledAt: parsed.data.scheduledAt,
        notes: parsed.data.notes,
      });
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Unknown admin action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin action failed" },
      { status: 400 }
    );
  }
}
