"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Shield, Sparkles, UserCheck, Users } from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { DEMO_ACCOUNTS } from "@/lib/constants";
import { isFirebaseClientConfigured, getFirebaseAuth, googleAuthProvider } from "@/lib/firebase/client";
import { signInWithPopup } from "firebase/auth";
import { Badge } from "@/components/ui/Badge";

export default function AuthPage() {
  const router = useRouter();
  const { refreshAuth, toast } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [department, setDepartment] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const firebaseReady = isFirebaseClientConfigured();

  const handleDemoLogin = async (demoRole: "student" | "finder" | "admin") => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoRole }),
      });
      if (!res.ok) throw new Error("Demo login failed");
      await refreshAuth();
      toast(`Signed in as ${DEMO_ACCOUNTS[demoRole].name}`, "success");
      router.push(demoRole === "admin" ? "/admin" : "/dashboard");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Login failed", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const payload =
        mode === "login" ? { email, password } : { name, email, password, department };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Authentication failed");
      await refreshAuth();
      toast(mode === "login" ? "Welcome back!" : "Account created!", "success");
      router.push(data.user?.role === "admin" ? "/admin" : "/dashboard");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Authentication error";
      setFormError(msg);
      toast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    const auth = getFirebaseAuth();
    if (!auth) {
      toast("Firebase client credentials are not configured. Use Demo Login below.", "info");
      return;
    }
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      const exRes = await fetch("/api/auth/firebase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      if (!exRes.ok) throw new Error("Failed to establish server session");
      await refreshAuth();
      toast(`Google signed in as ${cred.user.email}`, "success");
      router.push("/dashboard");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Google Sign-In cancelled", "error");
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Form */}
        <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0F1117] p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-white">
                {mode === "login" ? "Sign In to Detective" : "Create Student Account"}
              </h1>
              <p className="text-xs text-zinc-400 mt-1">
                Role-based access for Students and Campus Administrators.
              </p>
            </div>
            <div className="flex rounded-lg border border-white/10 bg-zinc-900 p-1 text-xs">
              <button
                type="button"
                onClick={() => setMode("login")}
                className={`rounded-md px-3 py-1 font-medium transition ${
                  mode === "login" ? "bg-white/10 text-white" : "text-zinc-400 hover:text-white"
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => setMode("signup")}
                className={`rounded-md px-3 py-1 font-medium transition ${
                  mode === "signup" ? "bg-white/10 text-white" : "text-zinc-400 hover:text-white"
                }`}
              >
                Sign Up
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div
                id="auth-form-error"
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
              >
                {formError}
              </div>
            )}
            {mode === "signup" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Priya Nair"
                    className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="department" className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Department
                  </label>
                  <input
                    id="department"
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Computer Science"
                    className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-medium text-zinc-300 mb-1.5">
                University Email
              </label>
              <input
                id="email"
                type="email"
                required
                aria-invalid={Boolean(formError)}
                aria-describedby={formError ? "auth-form-error" : undefined}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav.sharma@university.edu"
                className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-orange-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 py-2.5 text-sm font-semibold text-zinc-950 hover:brightness-110 transition disabled:opacity-60"
            >
              {submitting ? "Authenticating..." : mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/10" />
            <span className="text-[11px] uppercase tracking-wider text-zinc-400">or</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-zinc-900 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800 transition"
          >
            Continue with Google {firebaseReady ? "" : "(Firebase Config Required)"}
          </button>
        </div>

        {/* Right: Hackathon Demo Quick Login */}
        <div className="lg:col-span-5 rounded-2xl border border-amber-500/25 bg-[#0F1117] p-6 space-y-5">
          <div className="space-y-1.5">
            <Badge variant="amber">
              <Sparkles className="h-3 w-3" /> Hackathon Demo Access
            </Badge>
            <h2 className="text-lg font-semibold text-white pt-1">One-Click Demo Accounts</h2>
            <p className="text-xs text-zinc-400">
              Test the complete lost-to-recovered workflow across Student, Finder, and Campus Administrator roles.
            </p>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => handleDemoLogin("student")}
              disabled={submitting}
              className="w-full text-left rounded-xl border border-white/10 bg-zinc-950/70 p-4 hover:border-orange-500/50 transition"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-semibold text-white">
                  <UserCheck className="h-4 w-4 text-orange-400" />
                  {DEMO_ACCOUNTS.student.name}
                </span>
                <Badge variant="orange">Student / Claimant</Badge>
              </div>
              <p className="mt-1.5 text-xs font-mono text-zinc-400">{DEMO_ACCOUNTS.student.email}</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">Pass: {DEMO_ACCOUNTS.student.password}</p>
            </button>

            <button
              type="button"
              onClick={() => handleDemoLogin("finder")}
              disabled={submitting}
              className="w-full text-left rounded-xl border border-white/10 bg-zinc-950/70 p-4 hover:border-emerald-500/50 transition"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Users className="h-4 w-4 text-emerald-400" />
                  {DEMO_ACCOUNTS.finder.name}
                </span>
                <Badge variant="emerald">Student / Finder</Badge>
              </div>
              <p className="mt-1.5 text-xs font-mono text-zinc-400">{DEMO_ACCOUNTS.finder.email}</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">Pass: {DEMO_ACCOUNTS.finder.password}</p>
            </button>

            <button
              type="button"
              onClick={() => handleDemoLogin("admin")}
              disabled={submitting}
              className="w-full text-left rounded-xl border border-white/10 bg-zinc-950/70 p-4 hover:border-violet-500/50 transition"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Shield className="h-4 w-4 text-violet-400" />
                  {DEMO_ACCOUNTS.admin.name}
                </span>
                <Badge variant="violet">Campus Admin</Badge>
              </div>
              <p className="mt-1.5 text-xs font-mono text-zinc-400">{DEMO_ACCOUNTS.admin.email}</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">Pass: {DEMO_ACCOUNTS.admin.password}</p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
