import { NextResponse } from "next/server";
import { orchestrateVerificationSubmission } from "@/lib/agents/orchestrator";
import { requireAuth } from "@/lib/api-auth";
import { sanitizeFoundReportForPublic } from "@/lib/security";
import { readDatabase } from "@/lib/store";
import { submitVerificationSchema } from "@/lib/validation";

export async function GET(
  _req: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { sessionId } = await context.params;
  const db = readDatabase();
  const session = db.verificationSessions.find((s) => s.id === sessionId);

  if (!session) {
    return NextResponse.json({ error: "Verification session not found" }, { status: 404 });
  }

  const isAdmin = auth.session.role === "admin";
  if (!isAdmin && session.claimantUserId !== auth.session.userId) {
    return NextResponse.json({ error: "Forbidden: You cannot access this verification session" }, { status: 403 });
  }

  const lost = db.lostReports.find((r) => r.id === session.lostReportId);
  const found = db.foundReports.find((r) => r.id === session.foundReportId);
  const match = db.matches.find((m) => m.id === session.matchId);

  return NextResponse.json({
    session,
    lostReport: lost ?? null,
    foundReport: found ? sanitizeFoundReportForPublic(found) : null,
    match: match ?? null,
    // Private evidence is NEVER returned to claimants; only admins see it during review
    privateEvidenceForAdmin: isAdmin ? found?.privateVerificationDetails ?? [] : undefined,
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { sessionId } = await context.params;

  try {
    const body = await req.json();
    const parsed = submitVerificationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid answers" },
        { status: 400 }
      );
    }

    const updated = await orchestrateVerificationSubmission(
      sessionId,
      auth.session.userId,
      parsed.data.answers
    );

    return NextResponse.json({ session: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to submit verification";
    const status = msg.startsWith("FORBIDDEN") ? 403 : msg.includes("not found") ? 404 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
