"use client";

import React, { useState } from "react";
import { Bot, CheckCircle2, Clock, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import type { AgentTimelineEvent } from "@/types";

export function AgentTimelineList({ timeline }: { timeline: AgentTimelineEvent[] }) {
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <Bot className="h-4 w-4 text-violet-400" />
          Multi-Agent Execution Timeline
        </h2>
        <span className="text-xs text-zinc-400">Auditable Agent Trace</span>
      </div>

      <div className="space-y-3">
        {timeline.map((ev) => (
          <div key={ev.id} className="flex items-start gap-3 rounded-xl border border-white/10 bg-zinc-950/60 p-3.5">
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
                    onClick={() => setExpandedEventId((prev) => (prev === ev.id ? null : ev.id))}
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
  );
}
