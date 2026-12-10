"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Cpu,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageSearch,
  PlusCircle,
  SearchCheck,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import { Badge } from "./ui/Badge";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, services, unreadCount, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/investigations", label: "AI Investigation Center", icon: Cpu },
    { href: "/report/lost", label: "Report Lost", icon: SearchCheck },
    { href: "/report/found", label: "Report Found", icon: PlusCircle },
    ...(user?.role === "admin" ? [{ href: "/admin", label: "Admin Console", icon: ShieldAlert }] : []),
  ];

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#09090B]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-zinc-100 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-lg px-1"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-orange-500 via-amber-500 to-violet-600 shadow-lg shadow-orange-500/20">
              <PackageSearch className="h-4 w-4 text-white" />
            </div>
            <div className="hidden sm:block">
              <span className="text-sm font-semibold tracking-tight text-white">Lost &amp; Found Detective</span>
            </div>
          </Link>

          {services?.demoMode && (
            <Badge variant="amber" className="hidden md:inline-flex">
              <Sparkles className="h-3 w-3" />
              DEMO MODE
            </Badge>
          )}
        </div>

        {/* Desktop Nav */}
        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-1">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  active
                    ? "bg-white/10 text-white"
                    : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5">
          {user ? (
            <>
              <Link
                href="/notifications"
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-orange-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>

              <div className="hidden sm:flex items-center gap-2 rounded-lg border border-white/10 bg-zinc-900/70 px-2.5 py-1.5">
                <div className="text-right">
                  <p className="text-xs font-medium text-zinc-100 leading-none">{user.name}</p>
                  <p className="text-[10px] uppercase tracking-wider text-zinc-400 mt-0.5">{user.role}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="ml-1 rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          ) : (
            <Link
              href="/auth"
              className="rounded-lg bg-gradient-to-r from-orange-500 to-amber-500 px-3.5 py-1.5 text-sm font-semibold text-zinc-950 shadow-sm hover:brightness-110 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              Sign In / Demo
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-zinc-900 text-zinc-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#09090B] px-4 py-3 space-y-1">
          {navLinks.map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-zinc-300 hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
              >
                <Icon className="h-4 w-4" />
                <span>{link.label}</span>
              </Link>
            );
          })}
          {user && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                void handleLogout();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-rose-400 hover:bg-white/5"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out ({user.name})</span>
            </button>
          )}
        </div>
      )}
    </header>
  );
}
