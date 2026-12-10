import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { orchestrateReportSubmission } from "@/lib/agents/orchestrator";
import { getGoogleServicesStatus } from "@/lib/config";
import { DEMO_ACCOUNTS } from "@/lib/constants";
import { checkRateLimit } from "@/lib/security";
import { readDatabase, writeDatabase } from "@/lib/store";
import type { FoundReport, LostReport } from "@/types";

export async function POST(req: Request) {
  if (!getGoogleServicesStatus().demoMode) {
    return NextResponse.json(
      { error: "Demo scenario endpoint is disabled outside Demo Mode." },
      { status: 403 }
    );
  }

  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`demo-scenario:${clientIp}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded for demo scenario. Please wait a minute." },
      { status: 429 }
    );
  }

  const db = readDatabase();
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const idSuffix = crypto.randomUUID().slice(0, 6);

  const lostItem: LostReport = {
    id: `lost-demo-${idSuffix}`,
    userId: DEMO_ACCOUNTS.student.id,
    userName: DEMO_ACCOUNTS.student.name,
    itemName: "Silver MacBook Air 13-inch with Robotics Sticker",
    category: "laptop",
    description:
      "Silver Apple MacBook Air 13-inch in a clear matte shell. Has a hexagonal robotics club sticker near the hinge and a small dent on the right corner.",
    dateLost: dateStr,
    timeLost: "11:15",
    location: "Innovation & Robotics Lab Workstation 7",
    campusZone: "innovation_lab",
    imageUrls: [],
    distinguishingFeatures: ["silver aluminum", "robotics club sticker", "small corner dent"],
    rewardInfo: "Gratitude + Campus Cafe voucher",
    status: "SUBMITTED",
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  const foundItem: FoundReport = {
    id: `found-demo-${idSuffix}`,
    userId: DEMO_ACCOUNTS.finder.id,
    userName: DEMO_ACCOUNTS.finder.name,
    itemName: "Apple MacBook Air Silver Laptop",
    category: "laptop",
    description:
      "Found a silver MacBook Air 13-inch left unattended at Innovation Lab desk 7. Clear protective shell with a hexagonal club sticker.",
    dateFound: dateStr,
    timeFound: "12:00",
    location: "Innovation Lab Bench 7",
    campusZone: "innovation_lab",
    imageUrls: [],
    visibleCharacteristics: ["silver aluminum", "clear shell", "hexagonal sticker"],
    additionalObservations: "Secured at Engineering Helpdesk.",
    privateVerificationDetails: [
      {
        questionHint: "What login username or wallpaper is shown on the lock screen?",
        expectedAnswer: "Aarav_CS26",
      },
      {
        questionHint: "What are the last 4 characters of the serial number or sticker text?",
        expectedAnswer: "ROBO26",
      },
    ],
    status: "SUBMITTED",
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  db.lostReports.unshift(lostItem);
  db.foundReports.unshift(foundItem);
  writeDatabase(db);

  await orchestrateReportSubmission("lost", lostItem.id);
  const foundOrch = await orchestrateReportSubmission("found", foundItem.id);

  return NextResponse.json({
    ok: true,
    lostReportId: lostItem.id,
    foundReportId: foundItem.id,
    investigationId: foundOrch.investigation.id,
    matchesFound: foundOrch.newMatches.length,
    verificationSessionId: foundOrch.newSessions[0]?.id ?? null,
  });
}
