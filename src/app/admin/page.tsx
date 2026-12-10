"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Cloud,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import type {
  AuditLog,
  FoundReport,
  GoogleServicesStatus,
  LostReport,
  RecoveryRecord,
  UserProfile,
  VerificationSession,
} from "@/types";

interface AdminPayload {
  metrics: {
    totalUsers: number;
    totalLostReports: number;
    totalFoundReports: number;
    successfulMatches: number;
    pendingVerifications: number;
    recoveryRate: number;
    suspiciousClaims: number;
    totalRecovered: number;
  };
  categoryCounts: Record<string, number>;
  services: GoogleServicesStatus;
  users: UserProfile[];
  lostReports: LostReport[];
  foundReports: FoundReport[];
  verificationSessions: VerificationSession[];
  recoveryRecords: RecoveryRecord[];
  auditLogs: AuditLog[];
}

export default function AdminDashboardPage() {
  const { user, loading: authLoading, toast, refreshNotifications } = useAuth();
  const [data, setData] = useState<AdminPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAdmin = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin", { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      } else {
        setData(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && user?.role === "admin") {
      void loadAdmin();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading]);

  const handleDecision = async (
    sessionId: string,
    decision: "APPROVE" | "REJECT" | "MARK_RECOVERED"
  ) => {
    setBusyId(sessionId);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          decision,
          handoverLocation: "Campus Security Desk, Main Gate",
        }),
      });
      if (!res.ok) throw new Error("Action failed");
      toast(`Executed ${decision.replace("_", " ")} successfully`, "success");
      await Promise.all([loadAdmin(), refreshNotifications()]);
    } catch {
      toast("Failed to execute admin review", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleResetDemo = async () => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "RESET_DEMO_DATA" }),
    });
    if (res.ok) {
      toast("Demo database reset to fresh seeded state", "info");
      await loadAdmin();
    }
  };

  const handleToggleSuspend = async (userId: string) => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE_USER_SUSPEND", userId }),
    });
    if (res.ok) {
      toast("Updated user status", "info");
      await loadAdmin();
    }
  };

  const handleReportAction = async (
    action: "CLOSE_REPORT" | "DELETE_REPORT",
    reportType: "lost" | "found",
    reportId: string
  ) => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, reportType, reportId }),
    });
    if (res.ok) {
      toast(`${action === "CLOSE_REPORT" ? "Closed" : "Deleted"} ${reportType} report`, "info");
      await loadAdmin();
    } else {
      toast("Failed to update report", "error");
    }
  };

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
        <div className="h-8 w-64 rounded-lg bg-zinc-800 animate-pulse" />
        <div className="grid gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-zinc-900 border border-white/10 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!user || user.role !== "admin" || !data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <ShieldAlert className="h-10 w-10 text-violet-400 mx-auto" />
        <h1 className="text-2xl font-bold text-white">Campus Administrator Access Required</h1>
        <p className="text-sm text-zinc-400">
          This console is restricted to authorized Campus Security Administrators. Use the Demo Admin login to inspect
          verification reviews, analytics, and audit logs.
        </p>
        <Link
          href="/auth"
          className="inline-flex items-center rounded-xl bg-gradient-to-r from-violet-500 to-orange-500 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Sign In as Campus Admin
        </Link>
      </div>
    );
  }

  const maxCatCount = Math.max(1, ...Object.values(data.categoryCounts));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-violet-400" />
            Campus Administrator Console
          </h1>
          <p className="text-sm text-zinc-400 mt-0.5">
            Verification review queue, fraud monitoring, analytics, and Google Cloud service telemetry.
          </p>
        </div>
        <button
          type="button"
          onClick={handleResetDemo}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Reset Demo Data
        </button>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
        {[
          { label: "Total Users", value: data.metrics.totalUsers },
          { label: "Lost / Found Reports", value: `${data.metrics.totalLostReports} / ${data.metrics.totalFoundReports}` },
          { label: "Matches / Pending Verify", value: `${data.metrics.successfulMatches} / ${data.metrics.pendingVerifications}` },
          { label: "Recovery Rate / Suspicious", value: `${data.metrics.recoveryRate}% / ${data.metrics.suspiciousClaims}` },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-white/10 bg-[#0F1117] p-4">
            <p className="text-xs text-zinc-400">{kpi.label}</p>
            <p className="text-2xl font-bold text-white mt-1">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Verification Review Queue */}
      <div className="rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-4">
        <h2 className="text-base font-semibold text-white">Verification &amp; Recovery Review Queue</h2>

        {data.verificationSessions.length === 0 ? (
          <p className="text-xs text-zinc-500">No verification sessions in queue.</p>
        ) : (
          <div className="space-y-3">
            {data.verificationSessions.map((sess) => {
              const lost = data.lostReports.find((r) => r.id === sess.lostReportId);
              const found = data.foundReports.find((r) => r.id === sess.foundReportId);
              return (
                <div
                  key={sess.id}
                  className="rounded-xl border border-white/10 bg-zinc-950/70 p-4 space-y-3"
                >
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

                  {sess.aiEvaluationNotes && (
                    <p className="text-xs text-zinc-300">{sess.aiEvaluationNotes}</p>
                  )}

                  {/* Admin-only side-by-side private evidence vs claimant answer */}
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
                          <p className="text-zinc-500">Awaiting claimant submission...</p>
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
                      onClick={() => handleDecision(sess.id, "APPROVE")}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Schedule Handover
                    </button>
                    <button
                      type="button"
                      disabled={busyId === sess.id}
                      onClick={() => handleDecision(sess.id, "MARK_RECOVERED")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
                    >
                      Mark Recovered
                    </button>
                    <button
                      type="button"
                      disabled={busyId === sess.id || sess.status === "REJECTED"}
                      onClick={() => handleDecision(sess.id, "REJECT")}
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

      {/* Analytics + Google Services Panel */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Category Analytics Chart */}
        <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-4">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-orange-400" />
            Reports by Category
          </h2>
          <div className="space-y-3">
            {Object.entries(data.categoryCounts).map(([cat, count]) => (
              <div key={cat} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-zinc-300 capitalize">{cat.replace(/_/g, " ")}</span>
                  <span className="font-mono text-zinc-400">{count}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-orange-500 to-violet-500"
                    style={{ width: `${Math.round((count / maxCatCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Google Services Integration Panel */}
        <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-4">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Cloud className="h-4 w-4 text-amber-400" />
            Google Ecosystem Integration Status
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
            {[
              { name: "Gemini Multimodal API", active: data.services.geminiConfigured, fallback: "Deterministic Fallback" },
              { name: "Firebase Authentication", active: data.services.firebaseConfigured, fallback: "Signed Cookie Demo Auth" },
              { name: "Cloud Firestore", active: data.services.firestoreConfigured, fallback: "Local Persistent Store" },
              { name: "Firebase Storage", active: data.services.storageConfigured, fallback: "Validated DataURL Store" },
              { name: "Firebase Cloud Messaging", active: data.services.fcmConfigured, fallback: "In-App Notification Center" },
              { name: "Google Maps API", active: data.services.mapsConfigured, fallback: "Interactive Campus Zone SVG" },
            ].map((svc) => (
              <div key={svc.name} className="rounded-xl border border-white/10 bg-zinc-950/70 p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-200">{svc.name}</span>
                  <Badge variant={svc.active ? "emerald" : "amber"}>
                    {svc.active ? "Connected" : "Fallback"}
                  </Badge>
                </div>
                <p className="text-[11px] text-zinc-500">
                  {svc.active ? "Live Google Cloud integration active" : `Running: ${svc.fallback}`}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Users & Audit Logs */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-3">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Users className="h-4 w-4 text-emerald-400" /> User Management
          </h2>
          <div className="space-y-2 text-xs">
            {data.users.map((u) => (
              <div key={u.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-950/60 p-3">
                <div>
                  <p className="font-semibold text-white">
                    {u.name} <span className="text-zinc-500">({u.role})</span>
                  </p>
                  <p className="text-zinc-400">{u.email}</p>
                </div>
                {u.role !== "admin" && (
                  <button
                    type="button"
                    onClick={() => handleToggleSuspend(u.id)}
                    className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-white/5"
                  >
                    {u.suspended ? "Unsuspend" : "Suspend"}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-3">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Activity className="h-4 w-4 text-violet-400" /> Immutable Audit Log
          </h2>
          <div className="max-h-60 overflow-y-auto space-y-2 text-xs">
            {data.auditLogs.map((log) => (
              <div key={log.id} className="rounded-lg border border-white/5 bg-zinc-950/60 p-2.5">
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span className="font-mono text-violet-300">{log.action}</span>
                  <span>{new Date(log.createdAt).toLocaleString()}</span>
                </div>
                <p className="text-zinc-300 mt-0.5">{log.details}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Report Management */}
      <div className="rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-4">
        <h2 className="text-base font-semibold text-white">Report Management ({data.lostReports.length + data.foundReports.length})</h2>
        <div className="grid gap-3 md:grid-cols-2 text-xs">
          {data.lostReports.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-zinc-950/60 p-3">
              <div className="min-w-0">
                <p className="font-semibold text-white truncate">
                  <span className="text-orange-400 font-mono mr-1.5">[LOST]</span>
                  {r.itemName}
                </p>
                <p className="text-zinc-400 truncate">{r.location} · {r.userName}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <StatusBadge status={r.status} />
                {r.status !== "CLOSED" && (
                  <button
                    type="button"
                    onClick={() => handleReportAction("CLOSE_REPORT", "lost", r.id)}
                    className="rounded-lg border border-white/15 px-2 py-1 text-[11px] text-zinc-300 hover:bg-white/5"
                  >
                    Close
                  </button>
                )}
              </div>
            </div>
          ))}
          {data.foundReports.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-zinc-950/60 p-3">
              <div className="min-w-0">
                <p className="font-semibold text-white truncate">
                  <span className="text-emerald-400 font-mono mr-1.5">[FOUND]</span>
                  {r.itemName}
                </p>
                <p className="text-zinc-400 truncate">{r.location} · {r.userName}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <StatusBadge status={r.status} />
                {r.status !== "CLOSED" && (
                  <button
                    type="button"
                    onClick={() => handleReportAction("CLOSE_REPORT", "found", r.id)}
                    className="rounded-lg border border-white/15 px-2 py-1 text-[11px] text-zinc-300 hover:bg-white/5"
                  >
                    Close
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
