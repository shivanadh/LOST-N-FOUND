"use client";

import React from "react";
import { CAMPUS_ZONES } from "@/lib/constants";
import type { LostReport, PublicFoundReport } from "@/types";
import { MapPin } from "lucide-react";

interface CampusMapProps {
  lostReports: LostReport[];
  foundReports: PublicFoundReport[];
  selectedZone?: string;
  onSelectZone?: (zoneId: string) => void;
}

export function CampusMap({ lostReports, foundReports, selectedZone, onSelectZone }: CampusMapProps) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0D0F15] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-orange-400" />
          <h3 className="text-sm font-semibold text-zinc-100">Campus Zone Proximity Map</h3>
        </div>
        <div className="flex items-center gap-3 text-xs text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> Lost
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Found
          </span>
          <span className="text-[11px] text-zinc-400">Approximate zones only (privacy protected)</span>
        </div>
      </div>

      <div className="relative h-64 w-full overflow-hidden rounded-xl border border-white/10 bg-[#090B10] bg-grid-subtle">
        {/* Decorative campus pathways */}
        <svg className="absolute inset-0 h-full w-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
          <line x1="24" y1="28" x2="48" y2="34" stroke="rgba(255,255,255,0.08)" strokeWidth="0.6" strokeDasharray="1.5 1.5" />
          <line x1="48" y1="34" x2="72" y2="42" stroke="rgba(255,255,255,0.08)" strokeWidth="0.6" strokeDasharray="1.5 1.5" />
          <line x1="48" y1="34" x2="46" y2="56" stroke="rgba(255,255,255,0.08)" strokeWidth="0.6" strokeDasharray="1.5 1.5" />
          <line x1="46" y1="56" x2="52" y2="80" stroke="rgba(255,255,255,0.08)" strokeWidth="0.6" strokeDasharray="1.5 1.5" />
          <line x1="22" y1="82" x2="52" y2="80" stroke="rgba(255,255,255,0.08)" strokeWidth="0.6" strokeDasharray="1.5 1.5" />
        </svg>

        {CAMPUS_ZONES.map((zone) => {
          const lostCount = lostReports.filter((r) => r.campusZone === zone.id).length;
          const foundCount = foundReports.filter((r) => r.campusZone === zone.id).length;
          const isSelected = selectedZone === zone.id;

          return (
            <button
              key={zone.id}
              type="button"
              onClick={() => onSelectZone?.(zone.id)}
              style={{ left: `${zone.x}%`, top: `${zone.y}%` }}
              className={`group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-lg p-1 transition-transform ${
                isSelected ? "scale-110 z-20" : "hover:scale-105 z-10"
              }`}
              title={`${zone.name}: ${lostCount} lost, ${foundCount} found`}
            >
              <div
                className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium shadow-lg backdrop-blur-md transition-colors ${
                  isSelected
                    ? "border-orange-400 bg-orange-500/25 text-white"
                    : "border-white/15 bg-zinc-900/90 text-zinc-200 group-hover:border-white/30"
                }`}
              >
                <span>{zone.shortName}</span>
                {lostCount > 0 && (
                  <span className="rounded-full bg-orange-500 px-1.5 text-[10px] font-bold text-white">
                    {lostCount}
                  </span>
                )}
                {foundCount > 0 && (
                  <span className="rounded-full bg-emerald-500 px-1.5 text-[10px] font-bold text-zinc-950">
                    {foundCount}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
