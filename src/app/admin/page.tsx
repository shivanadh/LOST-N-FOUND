"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { GoogleServicesPanel } from "@/components/admin/GoogleServicesPanel";
import { VerificationQueuePanel } from "@/components/admin/VerificationQueuePanel";
import { StatusBadge } from "@/components/ui/Badge";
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
      <VerificationQueuePanel
        sessions={data.verificationSessions}
        lostReports={data.lostReports}
        foundReports={data.foundReports}
        busyId={busyId}
        onDecision={handleDecision}
      />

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
        <GoogleServicesPanel services={data.services} />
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
                    {u.name} <span className="text-zinc-400">({u.role})</span>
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
          <div
            tabIndex={0}
            role="region"
            aria-label="Immutable Audit Log"
            className="max-h-60 overflow-y-auto space-y-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-lg"
          >
            {data.auditLogs.map((log) => (
              <div key={log.id} className="rounded-lg border border-white/5 bg-zinc-950/60 p-2.5">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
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
