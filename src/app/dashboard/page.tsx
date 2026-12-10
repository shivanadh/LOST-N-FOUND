"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Cpu,
  FileSearch,
  PackageCheck,
  PlusCircle,
  SearchCheck,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { StatusBadge } from "@/components/ui/Badge";
import type {
  LostReport,
  MatchRecord,
  NotificationItem,
  PublicFoundReport,
  RecoveryRecord,
  VerificationSession,
} from "@/types";

export default function UserDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [lostReports, setLostReports] = useState<LostReport[]>([]);
  const [foundReports, setFoundReports] = useState<PublicFoundReport[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [sessions, setSessions] = useState<VerificationSession[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [recoveries, setRecoveries] = useState<RecoveryRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoadingData(false);
      return;
    }

    async function load() {
      try {
        const [invRes, notifRes] = await Promise.all([
          fetch("/api/investigations", { cache: "no-store" }),
          fetch("/api/notifications", { cache: "no-store" }),
        ]);
        if (invRes.ok) {
          const data = await invRes.json();
          setLostReports((data.lostReports ?? []).filter((r: LostReport) => r.userId === user!.id));
          setFoundReports((data.foundReports ?? []).filter((r: PublicFoundReport) => r.userId === user!.id));
          setMatches(data.matches ?? []);
          setSessions(data.verificationSessions ?? []);
          setRecoveries(data.recoveryRecords ?? []);
        }
        if (notifRes.ok) {
          const nData = await notifRes.json();
          setNotifications(nData.notifications ?? []);
        }
      } finally {
        setLoadingData(false);
      }
    }
    void load();
  }, [user, authLoading]);

  if (authLoading || loadingData) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
        <div className="h-8 w-64 rounded-lg bg-zinc-800/80 animate-pulse" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="h-24 rounded-2xl bg-zinc-900/90 border border-white/10 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">Sign In to View Your Dashboard</h1>
        <p className="text-sm text-zinc-400">
          Track your lost and found reports, review AI match recommendations, and complete ownership verification.
        </p>
        <Link
          href="/auth"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950"
        >
          Go to Login / Demo Access
        </Link>
      </div>
    );
  }

  const totalReports = lostReports.length + foundReports.length;
  const verifiedCount = matches.filter((m) => m.status === "VERIFIED").length;
  const recoveredCount = recoveries.filter((r) => r.status === "RECOVERED").length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Welcome back, {user.name}</h1>
          <p className="text-sm text-zinc-400 mt-0.5">
            {user.department ?? "University Campus"} {user.studentId ? `· ${user.studentId}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/report/lost"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:brightness-110 transition"
          >
            <SearchCheck className="h-4 w-4" /> Report Lost
          </Link>
          <Link
            href="/report/found"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 transition"
          >
            <PlusCircle className="h-4 w-4" /> Report Found
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-5">
        {[
          { label: "Total Reports", value: totalReports, icon: FileSearch, color: "text-zinc-200" },
          { label: "Lost Items", value: lostReports.length, icon: SearchCheck, color: "text-orange-400" },
          { label: "Found Items", value: foundReports.length, icon: PackageCheck, color: "text-emerald-400" },
          { label: "Potential Matches", value: matches.length, icon: Cpu, color: "text-violet-400" },
          { label: "Verified / Recovered", value: `${verifiedCount} / ${recoveredCount}`, icon: CheckCircle2, color: "text-amber-400" },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-2xl border border-white/10 bg-[#0F1117] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>{kpi.label}</span>
                <Icon className={`h-4 w-4 ${kpi.color}`} />
              </div>
              <p className="text-2xl font-bold text-white">{kpi.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Active Reports & Verification Actions */}
        <div className="lg:col-span-8 space-y-6">
          {/* Pending Verifications Banner */}
          {sessions.filter((s) => s.status === "PENDING").length > 0 && (
            <div className="rounded-2xl border border-orange-500/35 bg-orange-500/10 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-orange-300">
                <ShieldCheck className="h-4 w-4" />
                Action Required: Ownership Verification Pending
              </div>
              <div className="space-y-2">
                {sessions
                  .filter((s) => s.status === "PENDING")
                  .map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/10 bg-zinc-950/70 p-3.5"
                    >
                      <div className="text-xs">
                        <p className="font-semibold text-white">Verification Session {s.id}</p>
                        <p className="text-zinc-400 mt-0.5">
                          {s.questions.length} item-specific security questions awaiting your response.
                        </p>
                      </div>
                      <Link
                        href={`/verify/${s.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-orange-400 transition shrink-0"
                      >
                        Verify Ownership <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* My Reports */}
          <div className="rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">My Reported Items</h2>
              <Link href="/investigations" className="text-xs text-orange-400 hover:text-orange-300">
                Open AI Investigation Center →
              </Link>
            </div>

            {totalReports === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 p-8 text-center text-sm text-zinc-400">
                You have not submitted any lost or found reports yet.
              </div>
            ) : (
              <div className="space-y-3">
                {lostReports.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/10 bg-zinc-950/60 p-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono uppercase rounded bg-orange-500/20 text-orange-300 px-1.5 py-0.5">
                          LOST
                        </span>
                        <h3 className="text-sm font-semibold text-white">{r.itemName}</h3>
                      </div>
                      <p className="text-xs text-zinc-400">
                        {r.location} · {r.dateLost} {r.timeLost}
                      </p>
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                ))}

                {foundReports.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/10 bg-zinc-950/60 p-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono uppercase rounded bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5">
                          FOUND
                        </span>
                        <h3 className="text-sm font-semibold text-white">{r.itemName}</h3>
                      </div>
                      <p className="text-xs text-zinc-400">
                        {r.location} · {r.dateFound} {r.timeFound}
                      </p>
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Recent Notifications & Handover Codes */}
        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Bell className="h-4 w-4 text-amber-400" /> Recent Alerts
              </h2>
              <Link href="/notifications" className="text-xs text-zinc-400 hover:text-white">
                View all
              </Link>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-zinc-500">No notifications yet.</p>
            ) : (
              <div className="space-y-2.5">
                {notifications.slice(0, 4).map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-3 text-xs space-y-1 ${
                      n.read ? "border-white/5 bg-zinc-950/40 text-zinc-400" : "border-orange-500/30 bg-orange-500/5 text-zinc-200"
                    }`}
                  >
                    <p className="font-semibold text-white">{n.title}</p>
                    <p className="leading-relaxed text-zinc-400">{n.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {recoveries.length > 0 && (
            <div className="rounded-2xl border border-emerald-500/25 bg-[#0F1117] p-5 space-y-3">
              <h2 className="text-base font-semibold text-white">Recovery Handover Codes</h2>
              {recoveries.map((rec) => (
                <div key={rec.id} className="rounded-xl border border-white/10 bg-zinc-950/70 p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-emerald-400">{rec.handoverCode}</span>
                    <StatusBadge status={rec.status} />
                  </div>
                  <p className="text-zinc-400">{rec.handoverLocation}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
