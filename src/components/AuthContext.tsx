"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";
import type { GoogleServicesStatus, UserProfile } from "@/types";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";

interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  text: string;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  services: GoogleServicesStatus | null;
  unreadCount: number;
  refreshAuth: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  logout: () => Promise<void>;
  toast: (text: string, type?: "success" | "error" | "info") => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [services, setServices] = useState<GoogleServicesStatus | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = useCallback((text: string, type: "success" | "error" | "info" = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const unread = (data.notifications ?? []).filter((n: { read: boolean }) => !n.read).length;
        setUnreadCount(unread);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const [meRes, healthRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/health", { cache: "no-store" }),
      ]);
      if (meRes.ok) {
        const meData = await meRes.json();
        setUser(meData.user ?? null);
        if (meData.user) {
          await refreshNotifications();
        } else {
          setUnreadCount(0);
        }
      }
      if (healthRes.ok) {
        const hData = await healthRes.json();
        setServices(hData.services ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, [refreshNotifications]);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setUnreadCount(0);
    toast("Signed out successfully", "info");
  }, [toast]);

  return (
    <MotionConfig reducedMotion="user">
      <AuthContext.Provider
        value={{ user, loading, services, unreadCount, refreshAuth, refreshNotifications, logout, toast }}
      >
        {children}

        {/* Accessible Live Toast Container */}
        <div
          aria-live="polite"
          aria-atomic="true"
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto flex items-start gap-3 rounded-xl border border-white/10 bg-zinc-900/95 p-3.5 shadow-2xl backdrop-blur-md text-sm text-zinc-100"
            >
              {t.type === "success" && <CheckCircle2 className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />}
              {t.type === "error" && <AlertTriangle className="h-4 w-4 text-rose-400 mt-0.5 shrink-0" />}
              {t.type === "info" && <Info className="h-4 w-4 text-orange-400 mt-0.5 shrink-0" />}
              <span className="flex-1 leading-snug">{t.text}</span>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                aria-label="Dismiss notification"
                className="text-zinc-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </AuthContext.Provider>
    </MotionConfig>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
