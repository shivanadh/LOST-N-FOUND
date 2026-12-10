import { beforeEach, describe, expect, it } from "vitest";
import {
  orchestrateAdminReview,
  orchestrateReportSubmission,
  orchestrateVerificationSubmission,
} from "@/lib/agents/orchestrator";
import { DEMO_ACCOUNTS } from "@/lib/constants";
import { readDatabase, resetDatabaseToSeed, writeDatabase } from "@/lib/store";
import type { FoundReport, LostReport } from "@/types";

describe("Multi-Agent Orchestrator End-to-End Integration", () => {
  beforeEach(() => {
    resetDatabaseToSeed();
  });

  it("orchestrates lost + found submission -> verification -> admin recovery", async () => {
    const db = readDatabase();
    const now = new Date().toISOString();
    const today = now.slice(0, 10);

    const lost: LostReport = {
      id: "lost-test-1",
      userId: DEMO_ACCOUNTS.student.id,
      userName: DEMO_ACCOUNTS.student.name,
      itemName: "Silver Dell XPS Laptop",
      category: "laptop",
      description: "Silver Dell XPS 13 laptop with a green hexagon sticker on the lid",
      dateLost: today,
      timeLost: "09:30",
      location: "Engineering Block Room 204",
      campusZone: "engineering_block",
      imageUrls: [],
      distinguishingFeatures: ["silver", "green hexagon sticker"],
      status: "SUBMITTED",
      createdAt: now,
      updatedAt: now,
    };

    const found: FoundReport = {
      id: "found-test-1",
      userId: DEMO_ACCOUNTS.finder.id,
      userName: DEMO_ACCOUNTS.finder.name,
      itemName: "Silver Dell XPS Laptop",
      category: "laptop",
      description: "Found silver Dell XPS laptop with green hexagon sticker at Engineering Block",
      dateFound: today,
      timeFound: "10:15",
      location: "Engineering Block Room 204",
      campusZone: "engineering_block",
      imageUrls: [],
      visibleCharacteristics: ["silver", "green hexagon sticker"],
      privateVerificationDetails: [
        { questionHint: "What is the login username?", expectedAnswer: "Aarav_Dev" },
      ],
      status: "SUBMITTED",
      createdAt: now,
      updatedAt: now,
    };

    db.lostReports.unshift(lost);
    writeDatabase(db);
    await orchestrateReportSubmission("lost", lost.id);

    const dbAfterLost = readDatabase();
    dbAfterLost.foundReports.unshift(found);
    writeDatabase(dbAfterLost);
    const result = await orchestrateReportSubmission("found", found.id);

    expect(result.newMatches.length).toBeGreaterThanOrEqual(1);
    expect(result.newSessions.length).toBeGreaterThanOrEqual(1);

    const session = result.newSessions[0];

    // Unauthorized user must be blocked
    await expect(
      orchestrateVerificationSubmission(session.id, "unauthorized-user", [
        { questionId: session.questions[0].id, answer: "Aarav_Dev" },
      ])
    ).rejects.toThrow("FORBIDDEN");

    // Legitimate claimant passes verification
    const verifiedSession = await orchestrateVerificationSubmission(
      session.id,
      DEMO_ACCOUNTS.student.id,
      [{ questionId: session.questions[0].id, answer: "Aarav_Dev" }]
    );
    expect(verifiedSession.evaluationScore).toBeGreaterThanOrEqual(80);
    expect(verifiedSession.suspiciousClaim).toBe(false);

    // Admin approves and marks recovered
    const recovery = orchestrateAdminReview({
      sessionId: session.id,
      adminId: DEMO_ACCOUNTS.admin.id,
      decision: "MARK_RECOVERED",
      handoverLocation: "Campus Security Desk",
    });
    expect(recovery.recoveryRecord?.status).toBe("RECOVERED");
    expect(recovery.recoveryRecord?.handoverCode).toMatch(/^LFD-/);
  });

  it("flags suspicious inconsistent verification answers", async () => {
    const db = readDatabase();
    // Use seeded ver-502 (Wallet)
    const session = db.verificationSessions.find((s) => s.id === "ver-502")!;
    const evaluated = await orchestrateVerificationSubmission(
      session.id,
      DEMO_ACCOUNTS.student.id,
      session.questions.map((q) => ({ questionId: q.id, answer: "wrong random guess 123" }))
    );

    expect(evaluated.suspiciousClaim).toBe(true);
    expect(evaluated.aiRecommendation).toBe("REJECT_RECOMMENDED");
    expect(evaluated.inconsistentFlags.length).toBeGreaterThan(0);
  });

  it("rejects invalid admin state transitions and flags duplicate lost reports", async () => {
    const db = readDatabase();
    const inv = db.investigations.find((i) => i.id === "inv-401")!;
    inv.status = "CLOSED";
    writeDatabase(db);

    expect(() =>
      orchestrateAdminReview({
        sessionId: "ver-501",
        adminId: DEMO_ACCOUNTS.admin.id,
        decision: "MARK_RECOVERED",
      })
    ).toThrow(/Invalid status transition/i);

    const dupDb = readDatabase();
    const existingLost = dupDb.lostReports[0];
    const now = new Date().toISOString();
    const dupLost: LostReport = {
      ...existingLost,
      id: "lost-dup-test",
      status: "SUBMITTED",
      createdAt: now,
      updatedAt: now,
    };
    dupDb.lostReports.unshift(dupLost);
    writeDatabase(dupDb);

    const orch = await orchestrateReportSubmission("lost", dupLost.id);
    expect(orch.investigation.fraudFlags.some((f) => f.toLowerCase().includes("duplicate"))).toBe(true);
  });
});
