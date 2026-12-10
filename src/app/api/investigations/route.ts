import { NextResponse } from "next/server";
import { getRequestSession } from "@/lib/api-auth";
import { sanitizeFoundReportForPublic } from "@/lib/security";
import { readDatabase } from "@/lib/store";

export async function GET() {
  const session = await getRequestSession();
  if (!session) {
    return NextResponse.json({
      authenticated: false,
      investigations: [],
      matches: [],
      verificationSessions: [],
      lostReports: [],
      foundReports: [],
      recoveryRecords: [],
    });
  }

  const db = readDatabase();
  const isAdmin = session.role === "admin";
  const userId = session.userId;

  const investigations = isAdmin
    ? db.investigations
    : db.investigations.filter((inv) => inv.participantIds.includes(userId));

  const matches = isAdmin
    ? db.matches
    : db.matches.filter((m) => m.lostUserId === userId || m.foundUserId === userId);

  const verificationSessions = isAdmin
    ? db.verificationSessions
    : db.verificationSessions.filter((s) => s.claimantUserId === userId);

  const participantLostIds = new Set(matches.map((m) => m.lostReportId));
  const participantFoundIds = new Set(matches.map((m) => m.foundReportId));

  const lostReports = isAdmin
    ? db.lostReports
    : db.lostReports.filter((r) => r.userId === userId || participantLostIds.has(r.id));

  const foundReports = isAdmin
    ? db.foundReports.map(sanitizeFoundReportForPublic)
    : db.foundReports
        .filter((r) => r.userId === userId || participantFoundIds.has(r.id))
        .map(sanitizeFoundReportForPublic);

  return NextResponse.json({
    authenticated: true,
    investigations,
    matches,
    verificationSessions,
    lostReports,
    foundReports,
    recoveryRecords: isAdmin
      ? db.recoveryRecords
      : db.recoveryRecords.filter((r) => r.claimantUserId === userId || r.finderUserId === userId),
  });
}
