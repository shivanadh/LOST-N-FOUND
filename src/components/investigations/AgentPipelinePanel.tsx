"use client";

import React from "react";
import { StatusBadge } from "@/components/ui/Badge";
import type { Investigation } from "@/types";

const PIPELINE_STEPS = [
  { id: "image_intelligence", label: "1. Image" },
  { id: "description_analysis", label: "2. Text NLP" },
  { id: "location_time", label: "3. Geo/Time" },
  { id: "match_detection", label: "4. Matcher" },
  { id: "ownership_verification", label: "5. Verify" },
  { id: "notification_agent", label: "6. Notify" },
  { id: "recovery_coordinator", label: "7. Recover" },
] as const;

const RECOVERY_STAGES = [
  "SUBMITTED",
  "ANALYSING",
  "VERIFICATION_PENDING",
  "ADMIN_REVIEW",
  "RECOVERY_SCHEDULED",
  "RECOVERED",
] as const;

export function AgentPipelinePanel({ investigation }: { investigation: Investigation }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-white">7-Agent Pipeline &amp; Recovery Progress</h2>
        <StatusBadge status={investigation.status} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {PIPELINE_STEPS.map((step) => {
          const ev = [...investigation.timeline].reverse().find((t) => t.agentId === step.id);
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

      <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px] font-mono">
        {RECOVERY_STAGES.map((st, idx) => {
          const currentIdx = RECOVERY_STAGES.indexOf(investigation.status as (typeof RECOVERY_STAGES)[number]);
          const isDone = currentIdx >= idx || investigation.status === "RECOVERED";
          return (
            <React.Fragment key={st}>
              <span
                className={`rounded-md px-2 py-0.5 ${
                  investigation.status === st
                    ? "bg-orange-500 text-zinc-950 font-bold"
                    : isDone
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-zinc-900 text-zinc-400"
                }`}
              >
                {st.replace(/_/g, " ")}
              </span>
              {idx < RECOVERY_STAGES.length - 1 && <span className="text-zinc-600">→</span>}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
