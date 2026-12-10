"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import type { LostReport, PublicFoundReport, VerificationSession } from "@/types";

export default function VerifySessionPage() {
  const params = useParams<{ sessionId: string }>();
  const sessionId = params?.sessionId;
  const { user, toast, refreshNotifications } = useAuth();

  const [session, setSession] = useState<VerificationSession | null>(null);
  const [lostReport, setLostReport] = useState<LostReport | null>(null);
  const [foundReport, setFoundReport] = useState<PublicFoundReport | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadSession = async () => {
    if (!sessionId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/verifications/${sessionId}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Unable to load verification session");
      setSession(data.session);
      setLostReport(data.lostReport);
      setFoundReport(data.foundReport);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error loading verification");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    try {
      const payload = {
        answers: session.questions.map((q) => ({
          questionId: q.id,
          answer: answers[q.id] ?? "",
        })),
      };
      const res = await fetch(`/api/verifications/${session.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Verification submission failed");
      setSession(data.session);
      await refreshNotifications();
      toast("Verification responses evaluated and sent to Campus Admin!", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to submit verification", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="h-64 rounded-2xl bg-zinc-900 border border-white/10 animate-pulse" />
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-4">
        <AlertTriangle className="h-10 w-10 text-amber-400 mx-auto" />
        <h1 className="text-xl font-bold text-white">Verification Access Restricted</h1>
        <p className="text-sm text-zinc-400">{error ?? "Session not found."}</p>
        <Link
          href="/auth"
          className="inline-flex items-center rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-zinc-950"
        >
          Sign In as Claimant
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-orange-400" />
            Ownership Verification
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Session {session.id} · Private expected answers are never exposed prior to evaluation.
          </p>
        </div>
        <StatusBadge status={session.status} />
      </div>

      {/* Item Context */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-[#0F1117] p-4 text-xs space-y-1">
          <span className="font-mono uppercase text-orange-400">Your Lost Report</span>
          <p className="text-sm font-semibold text-white">{lostReport?.itemName}</p>
          <p className="text-zinc-400">{lostReport?.location}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0F1117] p-4 text-xs space-y-1">
          <span className="font-mono uppercase text-emerald-400">Matched Found Report</span>
          <p className="text-sm font-semibold text-white">{foundReport?.itemName}</p>
          <p className="text-zinc-400">{foundReport?.location}</p>
        </div>
      </div>

      {session.status === "PENDING" ? (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-white/10 bg-[#0F1117] p-6 space-y-5">
          <div className="flex items-center gap-2 text-xs text-violet-300 bg-violet-500/10 border border-violet-500/25 rounded-xl p-3">
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              Answer the following item-specific questions. Our Ownership Verification Agent will compare your responses
              against the finder&apos;s locked private evidence.
            </span>
          </div>

          {session.questions.map((q, idx) => (
            <div key={q.id}>
              <label htmlFor={q.id} className="block text-sm font-medium text-white mb-2">
                {idx + 1}. {q.prompt}
              </label>
              <input
                id={q.id}
                required
                value={answers[q.id] ?? ""}
                onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                placeholder="Enter your exact answer..."
                className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-orange-500 focus:outline-none"
              />
            </div>
          ))}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 py-3 text-sm font-semibold text-zinc-950 hover:brightness-110 transition disabled:opacity-60"
          >
            {submitting ? "Evaluating Ownership Evidence..." : "Submit Verification Answers"}
          </button>
        </form>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-[#0F1117] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-base font-semibold text-white">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              Verification Evaluated
            </div>
            <Badge variant={session.suspiciousClaim ? "rose" : "emerald"}>
              Score: {session.evaluationScore ?? 0}%
            </Badge>
          </div>

          <p className="text-sm text-zinc-300 leading-relaxed">{session.aiEvaluationNotes}</p>

          {session.inconsistentFlags.length > 0 && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200 space-y-1">
              <p className="font-semibold">Inconsistency Flags:</p>
              <ul className="list-disc pl-4">
                {session.inconsistentFlags.map((flag, idx) => (
                  <li key={idx}>{flag}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-2 flex gap-3">
            <Link
              href="/dashboard"
              className="rounded-xl border border-white/15 bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Return to Dashboard
            </Link>
            <Link
              href="/investigations"
              className="rounded-xl border border-white/15 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-300 hover:text-white"
            >
              View Investigation Timeline
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
