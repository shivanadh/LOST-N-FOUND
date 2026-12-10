"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  Search,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { CampusMap } from "@/components/CampusMap";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import type {
  Investigation,
  LostReport,
  MatchRecord,
  PublicFoundReport,
  VerificationSession,
} from "@/types";

export default function InvestigationsPage() {
  const { user, toast } = useAuth();
  const [investigations, setInvestigations] = useState<Investigation[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [sessions, setSessions] = useState<VerificationSession[]>([]);
  const [lostReports, setLostReports] = useState<LostReport[]>([]);
  const [foundReports, setFoundReports] = useState<PublicFoundReport[]>([]);
  const [selectedInvId, setSelectedInvId] = useState<string | null>(null);
  const [smartQuery, setSmartQuery] = useState("");
  const [selectedZone, setSelectedZone] = useState<string | undefined>(undefined);
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/investigations", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setInvestigations(data.investigations ?? []);
          setMatches(data.matches ?? []);
          setSessions(data.verificationSessions ?? []);
          setLostReports(data.lostReports ?? []);
          setFoundReports(data.foundReports ?? []);
          if ((data.investigations ?? []).length > 0) {
            setSelectedInvId(data.investigations[0].id);
          }
        }
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [user]);

  const filteredInvestigations = useMemo(() => {
    return investigations.filter((inv) => {
      const primaryLost = lostReports.find((r) => r.id === inv.primaryReportId);
      const primaryFound = foundReports.find((r) => r.id === inv.primaryReportId);
      const primary = primaryLost ?? primaryFound;
      if (selectedZone && primary?.campusZone !== selectedZone) return false;
      if (!smartQuery.trim()) return true;
      const qTokens = smartQuery.toLowerCase().split(/\s+/).filter(Boolean);
      const text = `${primary?.itemName ?? ""} ${primary?.description ?? ""} ${primary?.location ?? ""} ${primary?.category ?? ""}`.toLowerCase();
      return qTokens.some((t) => text.includes(t));
    });
  }, [investigations, lostReports, foundReports, smartQuery, selectedZone]);

  const activeInv =
    filteredInvestigations.find((i) => i.id === selectedInvId) ?? filteredInvestigations[0] ?? null;

  const activeMatch = activeInv
    ? matches.find((m) => activeInv.matchIds.includes(m.id)) ?? null
    : null;

  const activeLost = activeMatch
    ? lostReports.find((r) => r.id === activeMatch.lostReportId)
    : activeInv?.primaryReportType === "lost"
      ? lostReports.find((r) => r.id === activeInv.primaryReportId)
      : undefined;

  const activeFound = activeMatch
    ? foundReports.find((r) => r.id === activeMatch.foundReportId)
    : activeInv?.primaryReportType === "found"
      ? foundReports.find((r) => r.id === activeInv.primaryReportId)
      : undefined;

  const activeSession = activeMatch
    ? sessions.find((s) => s.matchId === activeMatch.id)
    : undefined;

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
        <div className="h-9 w-72 rounded-lg bg-zinc-800 animate-pulse" />
        <div className="h-72 rounded-2xl bg-zinc-900 border border-white/10 animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <Cpu className="h-10 w-10 text-violet-400 mx-auto" />
        <h1 className="text-2xl font-bold text-white">Sign In to Access AI Investigation Center</h1>
        <p className="text-sm text-zinc-400">
          For privacy and security, investigation traces and candidate matches are scoped to authenticated participants and Campus Administrators.
        </p>
        <Link
          href="/auth"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950"
        >
          Sign In / Use Demo Account <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header & Smart Search */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Cpu className="h-6 w-6 text-violet-400" />
            AI Investigation Center
          </h1>
          <p className="text-sm text-zinc-400 mt-0.5">
            Inspect multi-agent reasoning, side-by-side visual comparisons, and candidate score breakdowns.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full lg:w-96">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              type="search"
              value={smartQuery}
              onChange={(e) => setSmartQuery(e.target.value)}
              placeholder='Smart search: "black earbuds library"'
              aria-label="Smart search investigations"
              className="w-full rounded-xl border border-white/10 bg-zinc-950 pl-9 pr-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
            />
          </div>
          {selectedZone && (
            <button
              type="button"
              onClick={() => setSelectedZone(undefined)}
              className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-zinc-300 hover:text-white"
            >
              Clear Zone
            </button>
          )}
        </div>
      </div>

      {/* Campus Map */}
      <CampusMap
        lostReports={lostReports}
        foundReports={foundReports}
        selectedZone={selectedZone}
        onSelectZone={(z) => setSelectedZone((prev) => (prev === z ? undefined : z))}
      />

      {/* Main Split View */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Investigation Queue */}
        <div className="lg:col-span-4 space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-zinc-400">
            Active Investigations ({filteredInvestigations.length})
          </h2>

          {filteredInvestigations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-xs text-zinc-400">
              No investigations match your filter.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredInvestigations.map((inv) => {
                const report =
                  lostReports.find((r) => r.id === inv.primaryReportId) ??
                  foundReports.find((r) => r.id === inv.primaryReportId);
                const topMatch = matches.find((m) => inv.matchIds.includes(m.id));
                const isSelected = activeInv?.id === inv.id;

                return (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => setSelectedInvId(inv.id)}
                    className={`w-full text-left rounded-2xl border p-4 transition ${
                      isSelected
                        ? "border-orange-500/60 bg-orange-500/10"
                        : "border-white/10 bg-[#0F1117] hover:border-white/25"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[11px] font-mono text-zinc-400">{inv.id}</span>
                      <StatusBadge status={inv.status} />
                    </div>
                    <p className="text-sm font-semibold text-white truncate">
                      {report?.itemName ?? "Investigation Case"}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-xs text-zinc-400">
                      <span>{inv.timeline.length} agent steps</span>
                      {topMatch && (
                        <span className="font-mono font-semibold text-orange-400">
                          {topMatch.breakdown.overallScore}/100
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Detailed Investigation Inspector */}
        <div className="lg:col-span-8 space-y-6">
          {!activeInv ? (
            <div className="rounded-2xl border border-white/10 bg-[#0F1117] p-10 text-center text-sm text-zinc-400">
              Select an investigation from the left to inspect its multi-agent trace.
            </div>
          ) : (
            <>
              {/* Fraud Flags if any */}
              {activeInv.fraudFlags.length > 0 && (
                <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 flex items-start gap-3 text-xs text-rose-200">
                  <ShieldAlert className="h-4 w-4 text-rose-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold">Fraud / Anomaly Flag Detected</p>
                    <ul className="list-disc pl-4 mt-1 space-y-0.5">
                      {activeInv.fraudFlags.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* Animated 7-Agent Pipeline & Recovery Progress */}
              <div className="rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-white">7-Agent Pipeline &amp; Recovery Progress</h2>
                  <StatusBadge status={activeInv.status} />
                </div>

                {/* 7-Agent Pipeline Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  {[
                    { id: "image_intelligence", label: "1. Image" },
                    { id: "description_analysis", label: "2. Text NLP" },
                    { id: "location_time", label: "3. Geo/Time" },
                    { id: "match_detection", label: "4. Matcher" },
                    { id: "ownership_verification", label: "5. Verify" },
                    { id: "notification_agent", label: "6. Notify" },
                    { id: "recovery_coordinator", label: "7. Recover" },
                  ].map((step) => {
                    const ev = [...activeInv.timeline].reverse().find((t) => t.agentId === step.id);
                    const stateColor =
                      ev?.status === "COMPLETED"
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                        : ev?.status === "RUNNING"
                          ? "border-amber-500/40 bg-amber-500/10 text-amber-300 animate-pulse"
                          : "border-white/10 bg-zinc-950/60 text-zinc-400";
                    return (
                      <div key={step.id} className={`rounded-xl border px-2.5 py-2 text-center text-[11px] font-medium ${stateColor}`}>
                        <p className="truncate">{step.label}</p>
                        <p className="text-[10px] opacity-80 mt-0.5">{ev?.status ?? "STANDBY"}</p>
                      </div>
                    );
                  })}
                </div>

                {/* Recovery State Machine Progress */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px] font-mono">
                  {[
                    "SUBMITTED",
                    "ANALYSING",
                    "VERIFICATION_PENDING",
                    "ADMIN_REVIEW",
                    "RECOVERY_SCHEDULED",
                    "RECOVERED",
                  ].map((st, idx, arr) => {
                    const currentIdx = arr.indexOf(activeInv.status);
                    const isDone = currentIdx >= idx || activeInv.status === "RECOVERED";
                    return (
                      <React.Fragment key={st}>
                        <span
                          className={`rounded-md px-2 py-0.5 ${
                            activeInv.status === st
                              ? "bg-orange-500 text-zinc-950 font-bold"
                              : isDone
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-zinc-900 text-zinc-400"
                          }`}
                        >
                          {st.replace(/_/g, " ")}
                        </span>
                        {idx < arr.length - 1 && <span className="text-zinc-600">→</span>}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

              {/* Side-by-Side Comparison */}
              <div className="rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      {activeMatch ? "Visual & Semantic Candidate Comparison" : "Report Under Analysis"}
                    </h2>
                    <p className="text-xs text-zinc-400">
                      Candidate scores rank similarity only—ownership always requires private verification.
                    </p>
                  </div>
                  {activeMatch && (
                    <Badge variant={activeMatch.breakdown.overallScore >= 85 ? "orange" : "amber"}>
                      {activeMatch.breakdown.overallScore}/100 · {activeMatch.breakdown.band.replace("_", " ")}
                    </Badge>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {/* Lost Side */}
                  <div className="rounded-xl border border-orange-500/25 bg-zinc-950/70 p-4 space-y-3">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-orange-400">
                      Lost Report
                    </span>
                    {activeLost ? (
                      <>
                        {activeLost.imageUrls[0] && (
                          <img
                            src={activeLost.imageUrls[0]}
                            alt={activeLost.itemName}
                            className="h-40 w-full rounded-lg object-cover border border-white/10 bg-zinc-900"
                          />
                        )}
                        <h3 className="text-sm font-semibold text-white">{activeLost.itemName}</h3>
                        <p className="text-xs text-zinc-400 leading-relaxed">{activeLost.description}</p>
                        <p className="text-[11px] text-zinc-400">
                          {activeLost.location} · {activeLost.dateLost} {activeLost.timeLost}
                        </p>
                      </>
                    ) : (
                      <p className="text-xs text-zinc-400">No paired lost report yet.</p>
                    )}
                  </div>

                  {/* Found Side */}
                  <div className="rounded-xl border border-emerald-500/25 bg-zinc-950/70 p-4 space-y-3">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                      Found Report (Private Evidence Locked)
                    </span>
                    {activeFound ? (
                      <>
                        {activeFound.imageUrls[0] && (
                          <img
                            src={activeFound.imageUrls[0]}
                            alt={activeFound.itemName}
                            className="h-40 w-full rounded-lg object-cover border border-white/10 bg-zinc-900"
                          />
                        )}
                        <h3 className="text-sm font-semibold text-white">{activeFound.itemName}</h3>
                        <p className="text-xs text-zinc-400 leading-relaxed">{activeFound.description}</p>
                        <p className="text-[11px] text-zinc-400">
                          {activeFound.location} · {activeFound.dateFound} {activeFound.timeFound}
                        </p>
                      </>
                    ) : (
                      <p className="text-xs text-zinc-400">Monitoring incoming found reports...</p>
                    )}
                  </div>
                </div>

                {/* 5-Factor Match Score Breakdown */}
                {activeMatch && (
                  <div className="space-y-4 border-t border-white/10 pt-4">
                    <div className="grid gap-3 sm:grid-cols-5">
                      {[
                        { label: "Visual (35%)", val: activeMatch.breakdown.visualSimilarity },
                        { label: "Semantic (30%)", val: activeMatch.breakdown.descriptionSimilarity },
                        { label: "Location (15%)", val: activeMatch.breakdown.locationRelevance },
                        { label: "Time (15%)", val: activeMatch.breakdown.timeRelevance },
                        { label: "Category (5%)", val: activeMatch.breakdown.categoryCompatibility },
                      ].map((metric) => (
                        <div key={metric.label} className="rounded-xl border border-white/10 bg-zinc-950/60 p-3">
                          <p className="text-[11px] text-zinc-400">{metric.label}</p>
                          <p className="text-lg font-bold text-white mt-0.5">{metric.val}%</p>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-3.5 text-xs text-zinc-300 leading-relaxed">
                      <span className="font-semibold text-white">Match Explanation: </span>
                      {activeMatch.explanation}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-1.5">
                        {activeMatch.matchingAttributes.map((attr) => (
                          <span
                            key={attr}
                            className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-zinc-300"
                          >
                            {attr}
                          </span>
                        ))}
                      </div>

                      {activeSession && (
                        <Link
                          href={`/verify/${activeSession.id}`}
                          onClick={() => {
                            if (!user) toast("Sign in as the claimant to submit verification.", "info");
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:brightness-110 transition"
                        >
                          {activeSession.status === "PENDING" ? "Start Ownership Verification" : "View Verification Status"}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 7-Agent Execution Timeline */}
              <div className="rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-white flex items-center gap-2">
                    <Bot className="h-4 w-4 text-violet-400" />
                    Multi-Agent Execution Timeline
                  </h2>
                  <span className="text-xs text-zinc-400">Auditable Agent Trace</span>
                </div>

                <div className="space-y-3">
                  {activeInv.timeline.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-start gap-3 rounded-xl border border-white/10 bg-zinc-950/60 p-3.5"
                    >
                      <div className="mt-0.5">
                        {ev.status === "COMPLETED" ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Clock className="h-4 w-4 text-amber-400 animate-pulse" />
                        )}
                      </div>
                      <div className="flex-1 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white">{ev.agentName}</span>
                          <div className="flex items-center gap-2">
                            <Badge variant={ev.mode === "gemini" ? "violet" : "slate"}>
                              <Sparkles className="h-2.5 w-2.5" />
                              {ev.mode === "gemini" ? "Gemini AI" : "Deterministic Fallback"}
                            </Badge>
                            <span className="text-[11px] font-mono text-zinc-400">{ev.durationMs}ms</span>
                          </div>
                        </div>
                        <p className="text-xs text-zinc-400 leading-relaxed">{ev.summary}</p>
                        {(ev.retries || ev.error) && (
                          <p className="text-[11px] text-amber-300">
                            Retries: {ev.retries ?? 0} {ev.error ? `· Note: ${ev.error}` : ""}
                          </p>
                        )}
                        {ev.structuredOutput && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedEventId((prev) => (prev === ev.id ? null : ev.id))
                              }
                              className="text-[11px] font-mono text-violet-400 hover:underline"
                            >
                              {expandedEventId === ev.id ? "Hide Structured Output" : "Inspect Structured JSON"}
                            </button>
                            {expandedEventId === ev.id && (
                              <pre className="mt-2 max-h-40 overflow-auto rounded-lg border border-white/10 bg-black/50 p-2.5 text-[10px] font-mono text-zinc-300">
                                {JSON.stringify(ev.structuredOutput, null, 2)}
                              </pre>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
