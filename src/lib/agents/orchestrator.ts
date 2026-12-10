import crypto from "node:crypto";
import { DEFAULT_MATCHING_WEIGHTS } from "@/lib/constants";
import { readDatabase, writeDatabase } from "@/lib/store";
import type {
  AgentTimelineEvent,
  FoundReport,
  Investigation,
  LostReport,
  MatchRecord,
  VerificationAnswer,
  VerificationSession,
} from "@/types";
import { runDescriptionAnalysisAgent } from "./description-analysis";
import { runImageIntelligenceAgent } from "./image-intelligence";
import { evaluateMatchCandidate } from "./match-detection";
import { buildNotificationIfUnique } from "./notification-agent";
import {
  evaluateVerificationResponses,
  generateVerificationQuestions,
} from "./ownership-verification";
import { canTransitionStatus, createRecoverySchedule } from "./recovery-coordinator";

function nowIso(): string {
  return new Date().toISOString();
}

export async function orchestrateReportSubmission(
  reportType: "lost" | "found",
  reportId: string
): Promise<{
  investigation: Investigation;
  newMatches: MatchRecord[];
  newSessions: VerificationSession[];
}> {
  const db = readDatabase();
  const timeline: AgentTimelineEvent[] = [];

  const lostTarget = reportType === "lost" ? db.lostReports.find((r) => r.id === reportId) : undefined;
  const foundTarget = reportType === "found" ? db.foundReports.find((r) => r.id === reportId) : undefined;
  const primary = lostTarget ?? foundTarget;

  if (!primary) {
    throw new Error(`Report ${reportId} not found`);
  }

  // 1. Agent 1: Image Intelligence Agent
  const t1 = Date.now();
  const imageAnalysis = await runImageIntelligenceAgent({
    itemName: primary.itemName,
    category: primary.category,
    description: primary.description,
    imageUrls: primary.imageUrls,
    hints: lostTarget ? lostTarget.distinguishingFeatures : foundTarget!.visibleCharacteristics,
  });
  primary.imageAnalysis = imageAnalysis;
  timeline.push({
    id: `tl-${crypto.randomUUID().slice(0, 8)}`,
    agentId: "image_intelligence",
    agentName: "Image Intelligence Agent",
    mode: imageAnalysis.mode,
    status: "COMPLETED",
    summary: imageAnalysis.summary,
    durationMs: Math.max(12, Date.now() - t1),
    retries: imageAnalysis.retries,
    error: imageAnalysis.error,
    timestamp: nowIso(),
    structuredOutput: imageAnalysis,
  });

  // 2. Agent 2: Description Analysis Agent
  const t2 = Date.now();
  const descriptionAnalysis = await runDescriptionAnalysisAgent({
    itemName: primary.itemName,
    category: primary.category,
    description: primary.description,
    features: lostTarget ? lostTarget.distinguishingFeatures : foundTarget!.visibleCharacteristics,
  });
  primary.descriptionAnalysis = descriptionAnalysis;
  timeline.push({
    id: `tl-${crypto.randomUUID().slice(0, 8)}`,
    agentId: "description_analysis",
    agentName: "Description Analysis Agent",
    mode: descriptionAnalysis.mode,
    status: "COMPLETED",
    summary: descriptionAnalysis.semanticSummary,
    durationMs: Math.max(10, Date.now() - t2),
    retries: descriptionAnalysis.retries,
    error: descriptionAnalysis.error,
    timestamp: nowIso(),
    structuredOutput: descriptionAnalysis,
  });

  // Fraud / Duplicate Detection check
  const fraudFlags: string[] = [];
  if (reportType === "lost") {
    const recentSameUser = db.lostReports.filter(
      (r) => r.userId === primary.userId && r.id !== primary.id && r.itemName.toLowerCase() === primary.itemName.toLowerCase()
    );
    if (recentSameUser.length > 0) {
      fraudFlags.push("Potential duplicate lost report with identical item name by same user.");
    }
  }

  // 3 & 4. Agent 3 (Location & Time) + Agent 4 (Match Detection)
  const t3 = Date.now();
  const newMatches: MatchRecord[] = [];
  const newSessions: VerificationSession[] = [];
  const participantIds = new Set<string>([primary.userId]);

  const candidates: Array<{ lost: LostReport; found: FoundReport }> = [];
  if (lostTarget) {
    for (const f of db.foundReports) {
      if (f.status !== "RECOVERED" && f.status !== "CLOSED") {
        candidates.push({ lost: lostTarget, found: f });
      }
    }
  } else if (foundTarget) {
    for (const l of db.lostReports) {
      if (l.status !== "RECOVERED" && l.status !== "CLOSED") {
        candidates.push({ lost: l, found: foundTarget });
      }
    }
  }

  const investigationId = `inv-${crypto.randomUUID().slice(0, 8)}`;

  for (const pair of candidates) {
    const evalResult = evaluateMatchCandidate(pair.lost, pair.found, DEFAULT_MATCHING_WEIGHTS);
    if (!evalResult.compatible || evalResult.breakdown.overallScore < 60) continue;

    // Avoid duplicating existing match for same pair
    const existing = db.matches.find(
      (m) => m.lostReportId === pair.lost.id && m.foundReportId === pair.found.id
    );
    if (existing) continue;

    participantIds.add(pair.lost.userId);
    participantIds.add(pair.found.userId);

    const matchRecord: MatchRecord = {
      id: `match-${crypto.randomUUID().slice(0, 8)}`,
      investigationId,
      lostReportId: pair.lost.id,
      foundReportId: pair.found.id,
      lostUserId: pair.lost.userId,
      foundUserId: pair.found.userId,
      breakdown: evalResult.breakdown,
      explanation: evalResult.explanation,
      matchingAttributes: evalResult.matchingAttributes,
      status: evalResult.breakdown.overallScore >= 65 ? "VERIFICATION_REQUESTED" : "CANDIDATE",
      mode: imageAnalysis.mode,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };

    db.matches.unshift(matchRecord);
    newMatches.push(matchRecord);

    // 5. Agent 5: Ownership Verification Agent (for scores >= 65)
    if (evalResult.breakdown.overallScore >= 65) {
      const questions = generateVerificationQuestions(pair.found);
      const session: VerificationSession = {
        id: `ver-${crypto.randomUUID().slice(0, 8)}`,
        matchId: matchRecord.id,
        investigationId,
        lostReportId: pair.lost.id,
        foundReportId: pair.found.id,
        claimantUserId: pair.lost.userId,
        questions,
        answers: [],
        inconsistentFlags: [],
        suspiciousClaim: false,
        status: "PENDING",
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      db.verificationSessions.unshift(session);
      newSessions.push(session);

      pair.lost.status = "VERIFICATION_PENDING";
      pair.found.status = "VERIFICATION_PENDING";

      // 6. Agent 6: Notification Agent
      const notif = buildNotificationIfUnique(db.notifications, {
        userId: pair.lost.userId,
        type: "VERIFICATION_REQUESTED",
        title: `Potential Match Found (${evalResult.breakdown.overallScore}/100)`,
        message: `Match Detection Agent found a ${evalResult.breakdown.band.toLowerCase().replace("_", " ")} match for "${pair.lost.itemName}". Complete ownership verification to proceed.`,
        relatedInvestigationId: investigationId,
        relatedMatchId: matchRecord.id,
        relatedSessionId: session.id,
      });
      if (notif) db.notifications.unshift(notif);
    }
  }

  timeline.push({
    id: `tl-${crypto.randomUUID().slice(0, 8)}`,
    agentId: "location_time",
    agentName: "Location & Time Agent",
    mode: "deterministic_fallback",
    status: "COMPLETED",
    summary: `Evaluated campus zone proximity & timestamps across ${candidates.length} counterpart report(s).`,
    durationMs: Math.max(8, Math.round((Date.now() - t3) / 2)),
    timestamp: nowIso(),
  });

  timeline.push({
    id: `tl-${crypto.randomUUID().slice(0, 8)}`,
    agentId: "match_detection",
    agentName: "Match Detection Agent",
    mode: imageAnalysis.mode,
    status: "COMPLETED",
    summary:
      newMatches.length > 0
        ? `Identified ${newMatches.length} candidate match(es); top score ${Math.max(...newMatches.map((m) => m.breakdown.overallScore))}/100.`
        : "No compatible matches exceeded the 60/100 candidate threshold yet. Monitoring new submissions.",
    durationMs: Math.max(10, Date.now() - t3),
    timestamp: nowIso(),
  });

  if (newSessions.length > 0) {
    timeline.push({
      id: `tl-${crypto.randomUUID().slice(0, 8)}`,
      agentId: "ownership_verification",
      agentName: "Ownership Verification Agent",
      mode: "deterministic_fallback",
      status: "RUNNING",
      summary: `Generated ${newSessions[0].questions.length} item-specific private verification questions; awaiting claimant response.`,
      durationMs: 14,
      timestamp: nowIso(),
    });
    timeline.push({
      id: `tl-${crypto.randomUUID().slice(0, 8)}`,
      agentId: "notification_agent",
      agentName: "Notification Agent",
      mode: "deterministic_fallback",
      status: "COMPLETED",
      summary: `Sent ${newSessions.length} deduplicated verification alert(s) to claimant.`,
      durationMs: 9,
      timestamp: nowIso(),
    });
  }

  const finalStatus =
    newSessions.length > 0
      ? "VERIFICATION_PENDING"
      : newMatches.length > 0
        ? "CANDIDATES_FOUND"
        : "ANALYSING";

  primary.status = finalStatus;
  primary.updatedAt = nowIso();

  const investigation: Investigation = {
    id: investigationId,
    primaryReportId: primary.id,
    primaryReportType: reportType,
    participantIds: Array.from(participantIds),
    status: finalStatus,
    matchIds: newMatches.map((m) => m.id),
    timeline,
    fraudFlags,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };

  db.investigations.unshift(investigation);
  db.auditLogs.unshift({
    id: `audit-${crypto.randomUUID().slice(0, 8)}`,
    actorId: primary.userId,
    actorRole: "student",
    action: "REPORT_ORCHESTRATED",
    targetType: "investigation",
    targetId: investigation.id,
    details: `Orchestrated ${reportType} report "${primary.itemName}" -> status ${finalStatus} (${newMatches.length} match(es)).`,
    createdAt: nowIso(),
  });

  writeDatabase(db);
  return { investigation, newMatches, newSessions };
}

export async function orchestrateVerificationSubmission(
  sessionId: string,
  claimantUserId: string,
  answers: VerificationAnswer[]
): Promise<VerificationSession> {
  const db = readDatabase();
  const session = db.verificationSessions.find((s) => s.id === sessionId);
  if (!session) throw new Error("Verification session not found");
  if (session.claimantUserId !== claimantUserId) {
    throw new Error("FORBIDDEN: Only the claimant can submit answers for this verification session.");
  }
  if (session.status !== "PENDING") {
    throw new Error("Verification answers have already been submitted for this session.");
  }

  const lost = db.lostReports.find((r) => r.id === session.lostReportId);
  const found = db.foundReports.find((r) => r.id === session.foundReportId);
  const match = db.matches.find((m) => m.id === session.matchId);
  const investigation = db.investigations.find((i) => i.id === session.investigationId);

  if (!lost || !found) throw new Error("Associated reports not found");

  const tStart = Date.now();
  const evalRes = await evaluateVerificationResponses(lost, found, session.questions, answers);

  session.answers = answers;
  session.evaluationScore = evalRes.evaluationScore;
  session.inconsistentFlags = evalRes.inconsistentFlags;
  session.suspiciousClaim = evalRes.suspiciousClaim;
  session.aiRecommendation = evalRes.aiRecommendation;
  session.aiEvaluationNotes = evalRes.aiEvaluationNotes;
  session.status = "ADMIN_REVIEW";
  session.updatedAt = nowIso();

  if (match) {
    match.status = evalRes.suspiciousClaim ? "DISPUTED" : "VERIFIED";
    match.updatedAt = nowIso();
  }

  lost.status = "ADMIN_REVIEW";
  found.status = "ADMIN_REVIEW";
  lost.updatedAt = nowIso();
  found.updatedAt = nowIso();

  if (investigation) {
    investigation.status = "ADMIN_REVIEW";
    if (evalRes.suspiciousClaim) {
      investigation.fraudFlags.push("Suspicious verification response flagged for Campus Admin review.");
    }
    investigation.timeline.push({
      id: `tl-${crypto.randomUUID().slice(0, 8)}`,
      agentId: "ownership_verification",
      agentName: "Ownership Verification Agent",
      mode: evalRes.mode,
      status: "COMPLETED",
      summary: `Evaluated claimant answers: ${evalRes.evaluationScore}% alignment (${evalRes.aiRecommendation}).`,
      durationMs: Math.max(15, Date.now() - tStart),
      retries: evalRes.retries,
      error: evalRes.error,
      timestamp: nowIso(),
    });
    investigation.updatedAt = nowIso();
  }

  // Notify admins
  const admins = db.users.filter((u) => u.role === "admin");
  for (const admin of admins) {
    const notif = buildNotificationIfUnique(db.notifications, {
      userId: admin.id,
      type: evalRes.suspiciousClaim ? "SUSPICIOUS_ACTIVITY" : "VERIFICATION_COMPLETED",
      title: evalRes.suspiciousClaim
        ? `Suspicious Claim Flagged: ${lost.itemName}`
        : `Admin Review Ready: ${lost.itemName} (${evalRes.evaluationScore}%)`,
      message: evalRes.aiEvaluationNotes,
      relatedInvestigationId: session.investigationId,
      relatedMatchId: session.matchId,
      relatedSessionId: session.id,
    });
    if (notif) db.notifications.unshift(notif);
  }

  db.auditLogs.unshift({
    id: `audit-${crypto.randomUUID().slice(0, 8)}`,
    actorId: claimantUserId,
    actorRole: "student",
    action: "VERIFICATION_SUBMITTED",
    targetType: "verificationSession",
    targetId: session.id,
    details: `Score: ${evalRes.evaluationScore}%, Recommendation: ${evalRes.aiRecommendation}`,
    createdAt: nowIso(),
  });

  writeDatabase(db);
  return session;
}

export function orchestrateAdminReview(params: {
  sessionId: string;
  adminId: string;
  decision: "APPROVE" | "REJECT" | "SCHEDULE_RECOVERY" | "MARK_RECOVERED";
  handoverLocation?: string;
  scheduledAt?: string;
  notes?: string;
}) {
  const db = readDatabase();
  const session = db.verificationSessions.find((s) => s.id === params.sessionId);
  if (!session) throw new Error("Verification session not found");

  const lost = db.lostReports.find((r) => r.id === session.lostReportId);
  const found = db.foundReports.find((r) => r.id === session.foundReportId);
  const match = db.matches.find((m) => m.id === session.matchId);
  const investigation = db.investigations.find((i) => i.id === session.investigationId);

  if (!lost || !found) throw new Error("Related reports not found");

  let recoveryRecord = db.recoveryRecords.find((r) => r.matchId === session.matchId);

  if (params.decision === "REJECT") {
    if (investigation && !canTransitionStatus(investigation.status, "REJECTED")) {
      throw new Error(`Invalid status transition from ${investigation.status} to REJECTED`);
    }
    session.status = "REJECTED";
    session.reviewedBy = params.adminId;
    session.reviewNotes = params.notes ?? "Rejected by Campus Administrator.";
    session.updatedAt = nowIso();
    if (match) match.status = "REJECTED";
    lost.status = "REJECTED";
    if (investigation) {
      investigation.status = "REJECTED";
    }

    const notif = buildNotificationIfUnique(db.notifications, {
      userId: session.claimantUserId,
      type: "RECOVERY_REJECTED",
      title: `Verification Rejected: ${lost.itemName}`,
      message: session.reviewNotes,
      relatedInvestigationId: session.investigationId,
      relatedSessionId: session.id,
    });
    if (notif) db.notifications.unshift(notif);
  } else if (params.decision === "APPROVE" || params.decision === "SCHEDULE_RECOVERY") {
    if (investigation && !canTransitionStatus(investigation.status, "RECOVERY_SCHEDULED")) {
      throw new Error(`Invalid status transition from ${investigation.status} to RECOVERY_SCHEDULED`);
    }
    session.status = "APPROVED";
    session.reviewedBy = params.adminId;
    session.reviewNotes = params.notes ?? "Ownership verified and approved for handover.";
    session.updatedAt = nowIso();

    if (!recoveryRecord) {
      recoveryRecord = createRecoverySchedule({
        investigationId: session.investigationId,
        matchId: session.matchId,
        lostReportId: lost.id,
        foundReportId: found.id,
        claimantUserId: lost.userId,
        finderUserId: found.userId,
        approvedByAdminId: params.adminId,
        handoverLocation: params.handoverLocation ?? "Campus Security Desk, Main Gate",
        scheduledAt: params.scheduledAt ?? new Date(Date.now() + 24 * 3600_000).toISOString(),
      });
      db.recoveryRecords.unshift(recoveryRecord);
    }

    lost.status = "RECOVERY_SCHEDULED";
    found.status = "RECOVERY_SCHEDULED";
    if (investigation) {
      investigation.status = "RECOVERY_SCHEDULED";
      investigation.timeline.push({
        id: `tl-${crypto.randomUUID().slice(0, 8)}`,
        agentId: "recovery_coordinator",
        agentName: "Recovery Coordinator Agent",
        mode: "deterministic_fallback",
        status: "COMPLETED",
        summary: `Scheduled campus handover at ${recoveryRecord.handoverLocation} (Code: ${recoveryRecord.handoverCode}).`,
        durationMs: 18,
        timestamp: nowIso(),
      });
    }

    const notif = buildNotificationIfUnique(db.notifications, {
      userId: lost.userId,
      type: "RECOVERY_APPROVED",
      title: `Recovery Approved: ${lost.itemName}`,
      message: `Present handover code ${recoveryRecord.handoverCode} at ${recoveryRecord.handoverLocation}.`,
      relatedInvestigationId: session.investigationId,
      relatedSessionId: session.id,
    });
    if (notif) db.notifications.unshift(notif);
  } else if (params.decision === "MARK_RECOVERED") {
    if (investigation && !canTransitionStatus(investigation.status, "RECOVERED")) {
      throw new Error(`Invalid status transition from ${investigation.status} to RECOVERED`);
    }
    session.status = "APPROVED";
    session.reviewedBy = params.adminId;
    session.updatedAt = nowIso();

    if (!recoveryRecord) {
      recoveryRecord = createRecoverySchedule({
        investigationId: session.investigationId,
        matchId: session.matchId,
        lostReportId: lost.id,
        foundReportId: found.id,
        claimantUserId: lost.userId,
        finderUserId: found.userId,
        approvedByAdminId: params.adminId,
        handoverLocation: params.handoverLocation ?? "Campus Security Desk, Main Gate",
        scheduledAt: nowIso(),
      });
      db.recoveryRecords.unshift(recoveryRecord);
    }

    recoveryRecord.status = "RECOVERED";
    recoveryRecord.recoveredAt = nowIso();
    recoveryRecord.updatedAt = nowIso();

    lost.status = "RECOVERED";
    found.status = "RECOVERED";
    lost.updatedAt = nowIso();
    found.updatedAt = nowIso();

    if (investigation) {
      investigation.status = "RECOVERED";
      investigation.timeline.push({
        id: `tl-${crypto.randomUUID().slice(0, 8)}`,
        agentId: "recovery_coordinator",
        agentName: "Recovery Coordinator Agent",
        mode: "deterministic_fallback",
        status: "COMPLETED",
        summary: `Item marked RECOVERED and case closed (Handover Code: ${recoveryRecord.handoverCode}).`,
        durationMs: 12,
        timestamp: nowIso(),
      });
      investigation.updatedAt = nowIso();
    }

    for (const uid of [lost.userId, found.userId]) {
      const notif = buildNotificationIfUnique(db.notifications, {
        userId: uid,
        type: "ITEM_RECOVERED",
        title: `Item Recovered: ${lost.itemName}`,
        message: `Handover completed successfully. Thank you for using The Lost & Found Detective!`,
        relatedInvestigationId: session.investigationId,
      });
      if (notif) db.notifications.unshift(notif);
    }
  }

  db.auditLogs.unshift({
    id: `audit-${crypto.randomUUID().slice(0, 8)}`,
    actorId: params.adminId,
    actorRole: "admin",
    action: `ADMIN_${params.decision}`,
    targetType: "verificationSession",
    targetId: session.id,
    details: params.notes ?? `Admin executed ${params.decision}`,
    createdAt: nowIso(),
  });

  writeDatabase(db);
  return { session, recoveryRecord };
}
