"use client";

import { Lock } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AnalyticsPanels } from "@/components/AnalyticsPanels";
import { CampusMapPanel } from "@/components/CampusMapPanel";
import { SmartSearchPanel } from "@/components/SmartSearchPanel";
import { formatDate } from "@/lib/format";
import { readSessionReports } from "@/lib/session-store";
import type {
  ActivityEntry,
  AnalyticsSnapshot,
  CampusZoneSummary,
  Report,
  SessionReport,
  UserRole,
} from "@/lib/types";

type DashboardPayload = {
  viewerRole: UserRole;
  reports: Report[];
  analytics: AnalyticsSnapshot;
  campusZones: CampusZoneSummary[];
  activity: ActivityEntry[];
  services: {
    geminiConfigured: boolean;
    firestoreConfigured: boolean;
    fcmConfigured: boolean;
    googleMapsConfigured: boolean;
  };
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [sessionReports, setSessionReports] = useState<SessionReport[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load dashboard");
      const json = (await res.json()) as DashboardPayload;
      setData(json);
      setSessionReports(readSessionReports());
    } catch {
      setError("Unable to load live dashboard metrics.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDashboard();
    }, 0);
    const handler = () => void loadDashboard();
    window.addEventListener("trace:refresh", handler);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("trace:refresh", handler);
    };
  }, [loadDashboard]);

  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-rose/40 bg-card p-6 text-sm text-rose">
        {error}
      </div>
    );
  }

  if (!data) {
    return <div className="text-sm text-muted py-12">Loading campus operations dashboard…</div>;
  }

  return (
    <div className="space-y-8 trace-rise">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Campus Desk Dashboard</h1>
          <p className="text-xs text-muted mt-1">
            Active role: <strong className="text-teal">{data.viewerRole}</strong> · Services:{" "}
            Gemini ({data.services.geminiConfigured ? "configured" : "local fallback"}) ·{" "}
            Firestore ({data.services.firestoreConfigured ? "configured" : "operational store"}) ·{" "}
            FCM ({data.services.fcmConfigured ? "configured" : "off"})
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/report/lost"
            className="rounded-lg bg-teal px-3.5 py-2 text-xs font-semibold text-ink"
          >
            + Report lost
          </Link>
          <Link
            href="/report/found"
            className="rounded-lg border border-line bg-field px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-raised"
          >
            + Log found
          </Link>
        </div>
      </div>

      <SmartSearchPanel />

      <CampusMapPanel
        zones={data.campusZones}
        googleMapsConfigured={data.services.googleMapsConfigured}
      />

      <AnalyticsPanels analytics={data.analytics} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section aria-labelledby="recent-reports-heading" className="lg:col-span-2 rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 id="recent-reports-heading" className="text-base font-semibold text-foreground">
              Latest Filings
            </h2>
            <span className="text-xs text-muted">
              Sensitive locations {data.viewerRole === "student" ? "redacted" : "visible to staff"}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line text-muted">
                <tr>
                  <th className="py-2 pr-3 font-medium">ID</th>
                  <th className="py-2 pr-3 font-medium">Item</th>
                  <th className="py-2 pr-3 font-medium">Location</th>
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/50">
                {data.reports.map((report) => (
                  <tr key={report.id} className="hover:bg-field/50">
                    <td className="py-2.5 pr-3 font-mono text-teal whitespace-nowrap">
                      {report.id}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-foreground">{report.itemName}</div>
                      <div className="text-[11px] text-muted">
                        {report.kind.toUpperCase()} · {report.category} · {report.color}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-muted">
                      <span className="inline-flex items-center gap-1">
                        {report.isSensitiveLocation && data.viewerRole === "student" && (
                          <Lock className="h-3 w-3 text-amber shrink-0" aria-hidden="true" />
                        )}
                        {report.location}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-muted">
                      {formatDate(report.occurredOn)}
                    </td>
                    <td className="py-2.5 whitespace-nowrap">
                      <span className="rounded-full border border-line bg-field px-2 py-0.5 text-[11px] text-foreground">
                        {report.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="shift-log-heading" className="rounded-xl border border-line bg-card p-5 space-y-4">
          <h2 id="shift-log-heading" className="text-base font-semibold text-foreground">
            Desk Activity Log
          </h2>
          <ul className="space-y-3">
            {data.activity.map((entry, idx) => (
              <li key={`${entry.time}-${idx}`} className="border-l-2 border-teal/40 pl-3 text-xs">
                <div className="font-mono text-[11px] text-teal">
                  {entry.time} · {entry.actor}
                </div>
                <p className="text-muted mt-0.5">{entry.detail}</p>
              </li>
            ))}
          </ul>

          {sessionReports.length > 0 && (
            <div className="pt-3 border-t border-line/70">
              <h3 className="text-xs font-semibold text-foreground mb-2">
                Your Recent Browser Submissions
              </h3>
              <ul className="space-y-1.5 text-xs text-muted">
                {sessionReports.map((sr) => (
                  <li key={sr.reference}>
                    <span className="font-mono text-teal">{sr.reference}</span> · {sr.itemName} ({sr.filedAt})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
