"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Cpu,
  Eye,
  FileSearch,
  Lock,
  MapPin,
  Play,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { Badge } from "@/components/ui/Badge";

const AGENTS = [
  {
    num: "01",
    name: "Image Intelligence",
    desc: "Extracts colors, brands, materials, and distinctive marks via Gemini multimodal vision.",
    icon: Eye,
    accent: "text-orange-400",
  },
  {
    num: "02",
    name: "Description Analysis",
    desc: "Normalizes synonyms, detects conflicting traits, and builds semantic token vectors.",
    icon: FileSearch,
    accent: "text-amber-400",
  },
  {
    num: "03",
    name: "Location & Time",
    desc: "Evaluates campus zone adjacency and realistic movement time windows.",
    icon: MapPin,
    accent: "text-violet-400",
  },
  {
    num: "04",
    name: "Match Detection",
    desc: "Transparent weighted scoring (35% visual, 30% text, 15% location, 15% time, 5% category).",
    icon: Cpu,
    accent: "text-orange-400",
  },
  {
    num: "05",
    name: "Ownership Verification",
    desc: "Asks item-specific private questions and flags inconsistent or suspicious claims.",
    icon: ShieldCheck,
    accent: "text-emerald-400",
  },
  {
    num: "06",
    name: "Notification Agent",
    desc: "Sends deduplicated match alerts and escalates suspicious claims to Campus Admins.",
    icon: BellRing,
    accent: "text-amber-400",
  },
  {
    num: "07",
    name: "Recovery Coordinator",
    desc: "Manages the state machine, generates handover codes, and logs safe campus returns.",
    icon: CheckCircle2,
    accent: "text-violet-400",
  },
];

export default function LandingPage() {
  const router = useRouter();
  const { toast, refreshAuth } = useAuth();
  const [runningDemo, setRunningDemo] = useState(false);

  const handleRunDemoScenario = async () => {
    setRunningDemo(true);
    try {
      // Ensure logged in as student demo first for seamless walkthrough
      await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoRole: "student" }),
      });
      const res = await fetch("/api/demo/scenario", { method: "POST" });
      if (!res.ok) throw new Error("Failed to run demo scenario");
      await refreshAuth();
      toast("7-Agent AI investigation completed! Opening Investigation Center...", "success");
      router.push("/investigations");
    } catch {
      toast("Could not run demo scenario", "error");
    } finally {
      setRunningDemo(false);
    }
  };

  return (
    <div className="relative overflow-hidden">
      {/* Subtle Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[780px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-orange-500/15 via-violet-600/15 to-amber-500/10 blur-3xl"
      />

      {/* Hero Section */}
      <section className="relative mx-auto max-w-7xl px-4 pt-16 pb-20 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6 space-y-6">
            <Badge variant="violet">
              <Sparkles className="h-3.5 w-3.5" />
              Multi-Agent AI Investigation Platform
            </Badge>

            <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
              Lost Something?{" "}
              <span className="bg-gradient-to-r from-orange-400 via-amber-300 to-violet-400 bg-clip-text text-transparent">
                Let AI Find It.
              </span>
            </h1>

            <p className="text-base text-zinc-400 sm:text-lg max-w-xl leading-relaxed">
              <strong className="text-zinc-200 font-medium">The Lost &amp; Found Detective</strong> coordinates seven
              specialized AI agents to analyze photographs, compare descriptions, evaluate campus proximity, and verify
              true ownership before any item is handed over.
            </p>

            <p className="text-xs font-mono uppercase tracking-widest text-orange-400/90">
              &ldquo;Every lost item has a way home.&rdquo;
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/report/lost"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-3 text-sm font-semibold text-zinc-950 shadow-lg shadow-orange-500/20 hover:brightness-110 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
              >
                Report Lost Item
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/report/found"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-zinc-900/90 px-5 py-3 text-sm font-semibold text-zinc-100 hover:bg-zinc-800 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
              >
                Report Found Item
              </Link>

              <button
                type="button"
                onClick={handleRunDemoScenario}
                disabled={runningDemo}
                className="inline-flex items-center gap-2 rounded-xl border border-violet-500/35 bg-violet-500/10 px-4 py-3 text-sm font-medium text-violet-200 hover:bg-violet-500/20 transition disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {runningDemo ? "Running 7 Agents..." : "One-Click Live Demo"}
              </button>
            </div>
          </div>

          {/* Animated Lost -> AI Agents -> Found Connection Visual */}
          <div className="lg:col-span-6">
            <div className="glass-panel rounded-2xl p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-xs font-mono text-zinc-300">ORCHESTRATOR // LIVE TRACE</span>
                </div>
                <Badge variant="orange">92 / 100 Candidate</Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                {/* Lost Card */}
                <motion.div
                  initial={{ opacity: 1, y: 0 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35 }}
                  className="rounded-xl border border-orange-500/30 bg-orange-500/5 p-3.5 space-y-2"
                >
                  <span className="text-[10px] font-mono uppercase tracking-wider text-orange-400">Lost Report</span>
                  <p className="text-sm font-semibold text-white">Black Earbuds Case</p>
                  <p className="text-xs text-zinc-400">Central Library · 10:30 AM</p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-300">matte black</span>
                    <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-300">scratch</span>
                  </div>
                </motion.div>

                {/* Center AI Pipeline */}
                <div className="flex flex-col items-center justify-center space-y-2 py-2">
                  <motion.div
                    animate={{ scale: [1, 1.06, 1] }}
                    transition={{ repeat: Infinity, duration: 2.6 }}
                    className="flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-500/40 bg-gradient-to-br from-violet-600/30 to-orange-500/20 shadow-lg shadow-violet-500/20"
                  >
                    <Cpu className="h-6 w-6 text-violet-300" />
                  </motion.div>
                  <div className="text-center">
                    <p className="text-xs font-semibold text-zinc-100">7-Agent Pipeline</p>
                    <p className="text-[11px] text-zinc-400">Vision + NLP + Geo + Verify</p>
                  </div>
                </div>

                {/* Found Card */}
                <motion.div
                  initial={{ opacity: 1, y: 0 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.1 }}
                  className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 space-y-2"
                >
                  <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">Found Report</span>
                  <p className="text-sm font-semibold text-white">Wireless Charging Case</p>
                  <p className="text-xs text-zinc-400">Library Desk 24 · 12:15 PM</p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-300">private lock</span>
                    <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-300">verified</span>
                  </div>
                </motion.div>
              </div>

              <div className="mt-5 space-y-2 rounded-xl border border-white/10 bg-zinc-950/60 p-3.5 text-xs">
                <div className="flex items-center justify-between text-zinc-300">
                  <span>Visual Similarity (35%)</span>
                  <span className="font-mono text-orange-400">92%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: "92%" }}
                    transition={{ duration: 0.9, delay: 0.2 }}
                    className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400"
                  />
                </div>
                <p className="text-[11px] text-zinc-400 pt-1">
                  Ownership Verification Agent withholds private answers until claimant passes 2-step proof.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Strip */}
      <section className="border-y border-white/10 bg-zinc-950/60">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-10 sm:px-6 md:grid-cols-4 lg:px-8">
          {[
            { label: "Specialized AI Agents", value: "7 Agents" },
            { label: "Investigation States", value: "11 States" },
            { label: "Weighted Scoring Factors", value: "5 Signals" },
            { label: "Private Evidence Exposure", value: "0% Leaked" },
          ].map((stat) => (
            <div key={stat.label} className="space-y-1">
              <p className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{stat.value}</p>
              <p className="text-xs text-zinc-400">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mb-10 max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">How the Investigation Works</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Every report triggers an auditable multi-agent workflow—never a black-box guess.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-4">
          {[
            {
              step: "Step 1",
              title: "Submit Lost or Found",
              body: "Upload photos and campus zone. Found reports attach private verification evidence.",
            },
            {
              step: "Step 2",
              title: "Multimodal AI Analysis",
              body: "Image & Description agents extract structured attributes, brands, colors, and tokens.",
            },
            {
              step: "Step 3",
              title: "Candidate Ranking",
              body: "Location, Time, and Match agents score candidates transparently using configurable weights.",
            },
            {
              step: "Step 4",
              title: "Verify & Recover",
              body: "Claimants answer private questions. Campus Admins review and issue a handover code.",
            },
          ].map((item) => (
            <div key={item.step} className="rounded-2xl border border-white/10 bg-[#0F1117] p-5 space-y-2">
              <span className="text-xs font-mono text-orange-400">{item.step}</span>
              <h3 className="text-base font-semibold text-white">{item.title}</h3>
              <p className="text-xs leading-relaxed text-zinc-400">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 7-Agent Architecture */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Seven Coordinated AI Agents</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Each agent has a strict single responsibility, structured JSON output, and deterministic fallback.
            </p>
          </div>
          <Link
            href="/investigations"
            className="text-sm font-medium text-orange-400 hover:text-orange-300 inline-flex items-center gap-1"
          >
            Inspect Live Agent Timeline <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {AGENTS.map((agent) => {
            const Icon = agent.icon;
            return (
              <div
                key={agent.num}
                className="rounded-2xl border border-white/10 bg-[#0F1117] p-5 hover:border-white/20 transition-colors"
              >
                <div className="flex items-center justify-between mb-3">
                  <Icon className={`h-5 w-5 ${agent.accent}`} />
                  <span className="text-xs font-mono text-zinc-400">AGENT {agent.num}</span>
                </div>
                <h3 className="text-sm font-semibold text-white">{agent.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{agent.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Security & Privacy */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-zinc-900/90 to-[#0D0F15] p-8 sm:p-10">
          <div className="grid gap-8 md:grid-cols-2 items-center">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-emerald-400">
                <Lock className="h-4 w-4" /> Security &amp; Ownership Integrity
              </div>
              <h2 className="text-2xl font-bold text-white">Confidence Scores Never Replace Proof</h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Found-item private verification answers are stripped at the API boundary and protected by Firestore
                security rules. Claimants must answer item-specific questions before an administrator approves recovery.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                { icon: ShieldCheck, text: "Private answers hidden from claimants" },
                { icon: Users, text: "Role-based Student & Admin access" },
                { icon: Lock, text: "HTTP-only signed session cookies" },
                { icon: MapPin, text: "Zone-level privacy on campus map" },
              ].map((feat) => {
                const FIcon = feat.icon;
                return (
                  <div key={feat.text} className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-black/30 p-3.5 text-zinc-200">
                    <FIcon className="h-4 w-4 text-orange-400 shrink-0" />
                    <span>{feat.text}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#09090B]">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-4 px-4 py-8 text-xs text-zinc-400 sm:px-6 lg:px-8">
          <p>The Lost &amp; Found Detective — &ldquo;Every lost item has a way home.&rdquo;</p>
          <div className="flex items-center gap-5">
            <Link href="/auth" className="hover:text-zinc-300">Demo Login</Link>
            <Link href="/investigations" className="hover:text-zinc-300">Investigations</Link>
            <Link href="/admin" className="hover:text-zinc-300">Admin Console</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
