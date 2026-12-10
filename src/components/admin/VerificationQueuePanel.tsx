"use client";

import React from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import type { FoundReport, LostReport, VerificationSession } from "@/types";

interface VerificationQueuePanelProps {
  sessions: VerificationSession[];
  lostReports: LostReport[];
  foundReports: FoundReport[];
  busyId: string | null;
  onDecision: (sessionId: string, decision: "APPROVE" | "REJECT" | "MARK_RECOVERED") => void;
}

export function VerificationQueuePanel({
  sessions,
  lostReports,
  foundReports,
  busyId,
  onDecision,
}: VerificationQueuePanelProps) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-4">
      <h2 className="text-base font-semibold text-white">Verification &amp; Recovery Review Queue</h2>

      {sessions.length === 0 ? (
        <p className="text-xs text-zinc-400">No verification sessions in queue.</p>
      ) : (
        <div className="space-y-3">
          {sessions.map((sess) => {
            const lost = lostReports.find((r) => r.id === sess.lostReportId);
            const found = foundReports.find((r) => r.id === sess.foundReportId);
            return (
              <div key={sess.id} className="rounded-xl border border-white/10 bg-zinc-950/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-zinc-400">{sess.id}</span>
                    <span className="text-sm font-semibold text-white">{lost?.itemName ?? "Item"}</span>
                    {sess.suspiciousClaim && <Badge variant="rose">SUSPICIOUS CLAIM</Badge>}
                  </div>
                  <div className="flex items-center gap-2">
                    {sess.evaluationScore !== undefined && (
                      <Badge variant={sess.evaluationScore >= 75 ? "emerald" : "amber"}>
                        AI Alignment: {sess.evaluationScore}%
                      </Badge>
                    )}
                    <StatusBadge status={sess.status} />
                  </div>
                </div>

                {sess.aiEvaluationNotes && <p className="text-xs text-zinc-300">{sess.aiEvaluationNotes}</p>}

                {found && (
                  <div className="grid gap-2 sm:grid-cols-2 rounded-lg border border-white/10 bg-black/30 p-3 text-xs">
                    <div>
                      <p className="font-semibold text-violet-300 mb-1">Locked Private Evidence (Admin View):</p>
                      {found.privateVerificationDetails.map((p, idx) => (
                        <p key={idx} className="text-zinc-400">
                          • {p.questionHint}: <span className="text-zinc-200 font-medium">{p.expectedAnswer}</span>
                        </p>
                      ))}
                    </div>
                    <div>
                      <p className="font-semibold text-orange-300 mb-1">Claimant Responses:</p>
                      {sess.answers.length === 0 ? (
                        <p className="text-zinc-400">Awaiting claimant submission...</p>
                      ) : (
                        sess.answers.map((a) => (
                          <p key={a.questionId} className="text-zinc-300">
                            • {a.answer}
                          </p>
                        ))
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyId === sess.id || sess.status === "APPROVED"}
                    onClick={() => onDecision(sess.id, "APPROVE")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Schedule Handover
                  </button>
                  <button
                    type="button"
                    disabled={busyId === sess.id}
                    onClick={() => onDecision(sess.id, "MARK_RECOVERED")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
                  >
                    Mark Recovered
                  </button>
                  <button
                    type="button"
                    disabled={busyId === sess.id || sess.status === "REJECTED"}
                    onClick={() => onDecision(sess.id, "REJECT")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/25 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject Claim
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
