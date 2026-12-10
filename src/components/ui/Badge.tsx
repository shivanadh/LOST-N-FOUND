import React from "react";
import type { InvestigationStatus } from "@/types";

type BadgeVariant = "default" | "orange" | "amber" | "violet" | "emerald" | "rose" | "slate";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  default: "bg-zinc-800/80 text-zinc-200 border-zinc-700/60",
  orange: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  amber: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  violet: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  emerald: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  rose: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  slate: "bg-slate-500/15 text-slate-300 border-slate-500/30",
};

export function Badge({
  children,
  variant = "default",
  className = "",
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: InvestigationStatus | string }) {
  const map: Record<string, BadgeVariant> = {
    SUBMITTED: "slate",
    ANALYSING: "violet",
    CANDIDATES_FOUND: "amber",
    MATCH_PENDING: "amber",
    VERIFICATION_PENDING: "orange",
    PENDING: "orange",
    VERIFIED: "emerald",
    ADMIN_REVIEW: "violet",
    RECOVERY_SCHEDULED: "amber",
    RECOVERED: "emerald",
    APPROVED: "emerald",
    REJECTED: "rose",
    CLOSED: "slate",
  };

  return <Badge variant={map[status] ?? "default"}>{status.replace(/_/g, " ")}</Badge>;
}
