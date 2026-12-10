"use client";

import React from "react";
import { Cloud } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import type { GoogleServicesStatus } from "@/types";

export function GoogleServicesPanel({ services }: { services: GoogleServicesStatus }) {
  const items = [
    { name: "Gemini Multimodal API", active: services.geminiConfigured, fallback: "Deterministic Fallback" },
    { name: "Firebase Authentication", active: services.firebaseConfigured, fallback: "Signed Cookie Demo Auth" },
    { name: "Cloud Firestore", active: services.firestoreConfigured, fallback: "Local Persistent Store" },
    { name: "Firebase Storage", active: services.storageConfigured, fallback: "Validated DataURL Store" },
    { name: "Firebase Cloud Messaging", active: services.fcmConfigured, fallback: "In-App Notification Center" },
    { name: "Google Maps API", active: services.mapsConfigured, fallback: "Interactive Campus Zone SVG" },
  ];

  return (
    <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-4">
      <h2 className="text-base font-semibold text-white flex items-center gap-2">
        <Cloud className="h-4 w-4 text-amber-400" />
        Google Ecosystem Integration Status
      </h2>
      <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
        {items.map((svc) => (
          <div key={svc.name} className="rounded-xl border border-white/10 bg-zinc-950/70 p-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-zinc-200">{svc.name}</span>
              <Badge variant={svc.active ? "emerald" : "amber"}>
                {svc.active ? "Connected" : "Fallback"}
              </Badge>
            </div>
            <p className="text-[11px] text-zinc-400">
              {svc.active ? "Live Google Cloud integration active" : `Running: ${svc.fallback}`}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
