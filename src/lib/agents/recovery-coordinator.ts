import crypto from "node:crypto";
import { ALLOWED_STATUS_TRANSITIONS } from "@/lib/constants";
import type { InvestigationStatus, RecoveryRecord } from "@/types";

export function canTransitionStatus(from: InvestigationStatus, to: InvestigationStatus): boolean {
  if (from === to) return true;
  return ALLOWED_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export function generateHandoverCode(): string {
  return `LFD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export function createRecoverySchedule(params: {
  investigationId: string;
  matchId: string;
  lostReportId: string;
  foundReportId: string;
  claimantUserId: string;
  finderUserId: string;
  approvedByAdminId: string;
  handoverLocation: string;
  scheduledAt: string;
}): RecoveryRecord {
  const now = new Date().toISOString();
  return {
    id: `rec-${crypto.randomUUID().slice(0, 8)}`,
    investigationId: params.investigationId,
    matchId: params.matchId,
    lostReportId: params.lostReportId,
    foundReportId: params.foundReportId,
    claimantUserId: params.claimantUserId,
    finderUserId: params.finderUserId,
    approvedByAdminId: params.approvedByAdminId,
    handoverLocation: params.handoverLocation,
    scheduledAt: params.scheduledAt,
    handoverCode: generateHandoverCode(),
    status: "SCHEDULED",
    createdAt: now,
    updatedAt: now,
  };
}
