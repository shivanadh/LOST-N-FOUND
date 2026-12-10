"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { Badge } from "@/components/ui/Badge";
import type { NotificationItem } from "@/types";

export default function NotificationsPage() {
  const { user, refreshNotifications, toast } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) void load();
    else setLoading(false);
  }, [user]);

  const markRead = async (notificationId?: string) => {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(notificationId ? { notificationId } : { markAllRead: true }),
    });
    if (res.ok) {
      const data = await res.json();
      setNotifications(data.notifications ?? []);
      await refreshNotifications();
      if (!notificationId) toast("All notifications marked as read", "info");
    }
  };

  if (!user && !loading) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <h1 className="text-xl font-bold text-white">Sign In to View Notifications</h1>
        <Link href="/auth" className="inline-flex rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-zinc-950">
          Go to Login
        </Link>
      </div>
    );
  }

  const displayed = filter === "unread" ? notifications.filter((n) => !n.read) : notifications;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Bell className="h-6 w-6 text-amber-400" />
            Notification Center
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Deduplicated alerts from Notification Agent &amp; Recovery Coordinator.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-white/10 bg-zinc-900 p-1 text-xs">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded px-2.5 py-1 ${filter === "all" ? "bg-white/10 text-white" : "text-zinc-400"}`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={`rounded px-2.5 py-1 ${filter === "unread" ? "bg-white/10 text-white" : "text-zinc-400"}`}
            >
              Unread ({notifications.filter((n) => !n.read).length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => markRead()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            <CheckCheck className="h-3.5 w-3.5" /> Mark all read
          </button>
        </div>
      </div>

      {displayed.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 p-12 text-center text-sm text-zinc-400">
          No notifications in this view.
        </div>
      ) : (
        <div className="space-y-3">
          {displayed.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 transition ${
                n.read ? "border-white/10 bg-[#0F1117]" : "border-orange-500/40 bg-orange-500/5"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <Badge variant={n.type === "SUSPICIOUS_ACTIVITY" ? "rose" : n.read ? "slate" : "orange"}>
                    {n.type.replace(/_/g, " ")}
                  </Badge>
                  <h2 className="text-sm font-semibold text-white">{n.title}</h2>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="text-xs text-orange-400 hover:underline"
                  >
                    Mark read
                  </button>
                )}
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">{n.message}</p>
              <div className="mt-3 flex flex-wrap gap-3 text-xs">
                {n.relatedSessionId && (
                  <Link href={`/verify/${n.relatedSessionId}`} className="text-orange-400 hover:underline">
                    Open Verification →
                  </Link>
                )}
                {n.relatedInvestigationId && (
                  <Link href="/investigations" className="text-violet-400 hover:underline">
                    Open Investigation →
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
