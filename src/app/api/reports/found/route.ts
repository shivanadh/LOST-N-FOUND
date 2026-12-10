import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { normalizeTokens } from "@/lib/agents/description-analysis";
import { orchestrateReportSubmission } from "@/lib/agents/orchestrator";
import { requireAuth } from "@/lib/api-auth";
import { sanitizeFoundReportForPublic } from "@/lib/security";
import { readDatabase, writeDatabase } from "@/lib/store";
import { createFoundReportSchema, validateImageUploadDataUrl } from "@/lib/validation";
import type { FoundReport } from "@/types";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q")?.trim();
  const mineOnly = searchParams.get("mine") === "true";

  const db = readDatabase();
  let reports = db.foundReports;

  if (mineOnly) {
    const auth = await requireAuth();
    if ("error" in auth) return auth.error;
    reports = reports.filter((r) => r.userId === auth.session.userId);
  }

  if (query) {
    const tokens = normalizeTokens(query);
    reports = reports.filter((r) => {
      const corpus = `${r.itemName} ${r.description} ${r.location} ${r.campusZone} ${r.category} ${r.visibleCharacteristics.join(" ")}`.toLowerCase();
      return tokens.some((t) => corpus.includes(t));
    });
  }

  // Strictly strip privateVerificationDetails from all public/general GET responses
  const sanitized = reports.map(sanitizeFoundReportForPublic);
  return NextResponse.json({ reports: sanitized });
}

export async function POST(req: Request) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const parsed = createFoundReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid found report data" },
        { status: 400 }
      );
    }

    for (const img of parsed.data.imageUrls) {
      const check = validateImageUploadDataUrl(img);
      if (!check.valid) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
    }

    const db = readDatabase();
    const now = new Date().toISOString();
    const newReport: FoundReport = {
      id: `found-${crypto.randomUUID().slice(0, 8)}`,
      userId: auth.session.userId,
      userName: auth.session.name,
      itemName: parsed.data.itemName,
      category: parsed.data.category,
      description: parsed.data.description,
      dateFound: parsed.data.dateFound,
      timeFound: parsed.data.timeFound,
      location: parsed.data.location,
      campusZone: parsed.data.campusZone,
      imageUrls: parsed.data.imageUrls,
      visibleCharacteristics: parsed.data.visibleCharacteristics,
      additionalObservations: parsed.data.additionalObservations,
      privateVerificationDetails: parsed.data.privateVerificationDetails,
      status: "SUBMITTED",
      createdAt: now,
      updatedAt: now,
    };

    db.foundReports.unshift(newReport);
    writeDatabase(db);

    const orchestration = await orchestrateReportSubmission("found", newReport.id);

    return NextResponse.json(
      {
        report: sanitizeFoundReportForPublic(newReport),
        investigation: orchestration.investigation,
        matchesFound: orchestration.newMatches.length,
        verificationSessionsCreated: orchestration.newSessions.length,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit found report" },
      { status: 500 }
    );
  }
}
