"use client";

import {
  Bell,
  CheckCheck,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { deskNav } from "@/lib/constants";
import { cx } from "@/lib/cx";
import { campus } from "@/lib/sample-data";
import type { AuthUser, NotificationRecord, UserRole } from "@/lib/types";

const ROLE_PRESETS: Array<{ role: UserRole; label: string; name: string; email: string }> = [
  {
    role: "student",
    label: "Student",
    name: "Maya Chen",
    email: "maya.chen@harborline.edu",
  },
  {
    role: "desk_staff",
    label: "Desk Staff",
    name: "A. Shah, desk",
    email: "a.shah@harborline.edu",
  },
  {
    role: "admin",
    label: "Admin",
    name: "R. Bennett (Admin)",
    email: "admin@harborline.edu",
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [integrations, setIntegrations] = useState<{
    firestoreConfigured: boolean;
    fcmConfigured: boolean;
  }>({ firestoreConfigured: false, fcmConfigured: false });

  const refreshHeaderState = useCallback(async () => {
    try {
      const [sessionRes, notifRes] = await Promise.all([
        fetch("/api/auth/session", { cache: "no-store" }),
        fetch("/api/notifications", { cache: "no-store" }),
      ]);
      if (sessionRes.ok) {
        const sData = (await sessionRes.json()) as { user: AuthUser | null };
        setUser(sData.user);
      }
      if (notifRes.ok) {
        const nData = (await notifRes.json()) as {
          notifications: NotificationRecord[];
          unreadCount: number;
          integrations: { firestoreConfigured: boolean; fcmConfigured: boolean };
        };
        setNotifications(nData.notifications);
        setUnreadCount(nData.unreadCount);
        setIntegrations(nData.integrations);
      }
    } catch {
      // Keep UI responsive even during transient errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (!active) return;
      await refreshHeaderState();
    };
    const timer = window.setTimeout(() => {
      void run();
    }, 0);
    const handler = () => void run();
    window.addEventListener("trace:refresh", handler);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener("trace:refresh", handler);
    };
  }, [refreshHeaderState]);

  async function switchRole(preset: (typeof ROLE_PRESETS)[number]) {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-TRACE-Request": "1",
        },
        body: JSON.stringify({
          role: preset.role,
          name: preset.name,
          email: preset.email,
        }),
      });
      const data = (await res.json()) as { user?: AuthUser; error?: string };
      if (!res.ok) {
        setAuthError(data.error ?? "Unable to switch role.");
      } else {
        setUser(data.user ?? null);
        window.dispatchEvent(new Event("trace:refresh"));
      }
    } catch {
      setAuthError("Network error while updating session.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    setAuthBusy(true);
    try {
      await fetch("/api/auth/session", {
        method: "DELETE",
        headers: { "X-TRACE-Request": "1" },
      });
      setUser(null);
      window.dispatchEvent(new Event("trace:refresh"));
    } finally {
      setAuthBusy(false);
    }
  }

  async function markNotificationRead(id: string) {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-TRACE-Request": "1",
      },
      body: JSON.stringify({ id }),
    });
    void refreshHeaderState();
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-line/70 bg-card/85 backdrop-blur-md sticky top-0 z-40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="inline-flex items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-raised/70 transition-colors"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal/15 border border-teal/40 text-teal font-mono text-sm font-bold">
                  TR
                </span>
                <div>
                  <span className="font-semibold tracking-tight text-foreground text-base block leading-tight">
                    TRACE
                  </span>
                  <span className="text-xs text-muted block">
                    {campus.name} · {campus.desk}
                  </span>
                </div>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center gap-1 rounded-full border border-line bg-field p-1 text-xs"
                role="group"
                aria-label="Active access role"
              >
                <span className="px-2 text-muted inline-flex items-center gap-1">
                  <UserCheck className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                  Role:
                </span>
                {ROLE_PRESETS.map((preset) => {
                  const active = user?.role === preset.role;
                  return (
                    <button
                      key={preset.role}
                      type="button"
                      disabled={authBusy}
                      onClick={() => void switchRole(preset)}
                      aria-pressed={active}
                      className={cx(
                        "rounded-full px-2.5 py-1 font-medium transition-colors cursor-pointer",
                        active
                          ? "bg-teal text-ink"
                          : "text-muted hover:text-foreground hover:bg-raised",
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
                {user && (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void signOut()}
                    className="rounded-full px-2 py-1 text-rose hover:bg-raised cursor-pointer"
                    title="Clear session cookie"
                  >
                    Sign out
                  </button>
                )}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-expanded={notifOpen}
                  aria-controls="notifications-popover"
                  aria-label={`Notifications (${unreadCount} unread)`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-field px-3 py-1.5 text-xs font-medium text-foreground hover:bg-raised transition-colors cursor-pointer"
                >
                  <Bell className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                  <span>Alerts</span>
                  {unreadCount > 0 && (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-teal px-1 text-[11px] font-bold text-ink">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    id="notifications-popover"
                    role="dialog"
                    aria-label="Automated notifications"
                    className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-line bg-card shadow-2xl p-4 z-50"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-line/70">
                      <div>
                        <h2 className="text-sm font-semibold text-foreground">
                          Notifications
                        </h2>
                        <p className="text-[11px] text-muted">
                          Store: {integrations.firestoreConfigured ? "Firestore" : "Server operational log"} · FCM:{" "}
                          {integrations.fcmConfigured ? "Enabled" : "Not configured"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void markNotificationRead("ALL")}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-teal hover:bg-raised cursor-pointer"
                        >
                          <CheckCheck className="h-3 w-3" aria-hidden="true" />
                          Mark all read
                        </button>
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          aria-label="Close notifications"
                          className="rounded p-1 text-muted hover:text-foreground hover:bg-raised cursor-pointer"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <ul className="mt-2 max-h-72 overflow-y-auto divide-y divide-line/50">
                      {notifications.length === 0 ? (
                        <li className="py-4 text-xs text-muted">No notifications yet.</li>
                      ) : (
                        notifications.slice(0, 10).map((n) => (
                          <li key={n.id} className="py-2.5 flex flex-col gap-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-foreground">
                                {n.title}
                              </span>
                              {!n.read && (
                                <button
                                  type="button"
                                  onClick={() => void markNotificationRead(n.id)}
                                  className="text-[11px] text-teal hover:underline cursor-pointer"
                                >
                                  Read
                                </button>
                              )}
                            </div>
                            <p className="text-xs text-muted">{n.message}</p>
                            <span className="text-[10px] font-mono text-muted/80">
                              {n.type.replace("_", " ")} · {n.recipient}
                            </span>
                          </li>
                        ))
                      )}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>

          {authError && (
            <p role="alert" className="text-xs text-rose">
              {authError}
            </p>
          )}

          <nav aria-label="Primary navigation" className="flex flex-wrap gap-1.5">
            {deskNav.map((item) => {
              const isActive =
                pathname === item.href ||
                Boolean(pathname?.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cx(
                    "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors inline-flex items-center gap-1.5",
                    isActive
                      ? "bg-teal/15 text-teal border border-teal/40"
                      : "text-muted hover:text-foreground hover:bg-raised/70 border border-transparent",
                  )}
                >
                  {item.href === "/admin" && (
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main id="main-content" className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-8">
        {children}
      </main>

      <footer className="border-t border-line/60 bg-card/50 py-4 text-xs text-muted">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2">
          <span>
            TRACE Lost &amp; Found · {campus.name} ({campus.term})
          </span>
          <span>
            Privacy-first matching · Non-probabilistic compatibility scores · Single-use zero-PII QR recovery
          </span>
        </div>
      </footer>
    </div>
  );
}
