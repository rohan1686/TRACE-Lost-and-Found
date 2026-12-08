"use client";

import { AlertOctagon, Lock, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AnalyticsPanels } from "@/components/AnalyticsPanels";
import type {
  ActivityEntry,
  AnalyticsSnapshot,
  AuthUser,
  MatchRecord,
  Report,
} from "@/lib/types";

type AdminPayload = {
  user: AuthUser;
  analytics: AnalyticsSnapshot;
  suspiciousReports: Report[];
  disputedMatches: MatchRecord[];
  possibleDuplicates: Report[];
  pendingClaims: Array<{ id: string; matchId: string; claimantName: string; proofType: string }>;
  recentActivity: ActivityEntry[];
};

export default function AdminPage() {
  const [data, setData] = useState<AdminPayload | null>(null);
  const [errorStatus, setErrorStatus] = useState<{ status: number; message: string } | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadAdmin = useCallback(async () => {
    setErrorStatus(null);
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setData(null);
      setErrorStatus({
        status: res.status,
        message: err.error ?? "Administrator or Desk Staff authorization required.",
      });
      return;
    }
    const json = (await res.json()) as AdminPayload;
    setData(json);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAdmin();
    }, 0);
    const handler = () => void loadAdmin();
    window.addEventListener("trace:refresh", handler);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("trace:refresh", handler);
    };
  }, [loadAdmin]);

  async function runAdminAction(action: string, targetId: string, extra: Record<string, unknown> = {}) {
    setActionMsg(null);
    const res = await fetch("/api/admin/overview", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-TRACE-Request": "1",
      },
      body: JSON.stringify({ action, targetId, ...extra }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setActionMsg(json.error ?? "Action denied (Admin role required).");
      return;
    }
    setActionMsg(`Completed ${action} on ${targetId}.`);
    void loadAdmin();
  }

  if (errorStatus) {
    return (
      <section className="max-w-xl mx-auto rounded-2xl border border-rose/40 bg-card p-8 text-center space-y-3 trace-rise">
        <Lock className="h-8 w-8 text-rose mx-auto" aria-hidden="true" />
        <h1 className="text-xl font-semibold text-foreground">
          Admin Command Centre · Access Protected ({errorStatus.status})
        </h1>
        <p className="text-sm text-muted">{errorStatus.message}</p>
        <p className="text-xs text-muted">
          Role-based access control is enforced on the server. Select <strong className="text-teal">Admin</strong> or <strong className="text-teal">Desk Staff</strong> in the top role switcher to authenticate.
        </p>
      </section>
    );
  }

  if (!data) {
    return <div className="text-sm text-muted py-12">Loading Admin Command Centre…</div>;
  }

  return (
    <div className="space-y-8 trace-rise">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-teal" aria-hidden="true" />
            Admin Command Centre
          </h1>
          <p className="text-xs text-muted mt-1">
            Authenticated as <strong className="text-foreground">{data.user.name}</strong> ({data.user.role})
          </p>
        </div>
      </div>

      {actionMsg && (
        <div role="status" className="rounded-lg border border-line bg-card px-4 py-2.5 text-xs text-foreground">
          {actionMsg}
        </div>
      )}

      <AnalyticsPanels analytics={data.analytics} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section aria-labelledby="suspicious-heading" className="rounded-xl border border-line bg-card p-5 space-y-3">
          <h2 id="suspicious-heading" className="text-base font-semibold text-foreground flex items-center gap-2">
            <AlertOctagon className="h-4 w-4 text-rose" aria-hidden="true" />
            Suspicious Reports ({data.suspiciousReports.length})
          </h2>
          {data.suspiciousReports.length === 0 ? (
            <p className="text-xs text-muted">No reports currently flagged suspicious.</p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {data.suspiciousReports.map((r) => (
                <li key={r.id} className="rounded-lg border border-rose/30 bg-field p-3 flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold text-foreground">
                      <span className="font-mono text-teal">{r.id}</span> · {r.itemName}
                    </div>
                    <div className="text-muted mt-0.5">{r.suspiciousReason ?? "Flagged for review"}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void runAdminAction("toggle_suspicious", r.id)}
                    className="rounded border border-line px-2.5 py-1 text-xs text-foreground hover:bg-raised shrink-0 cursor-pointer"
                  >
                    Clear flag
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="disputed-heading" className="rounded-xl border border-line bg-card p-5 space-y-3">
          <h2 id="disputed-heading" className="text-base font-semibold text-foreground">
            Disputed Matches ({data.disputedMatches.length})
          </h2>
          {data.disputedMatches.length === 0 ? (
            <p className="text-xs text-muted">No disputed matches open.</p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {data.disputedMatches.map((m) => (
                <li key={m.id} className="rounded-lg border border-amber/30 bg-field p-3 space-y-2">
                  <div className="font-semibold text-foreground">
                    <span className="font-mono text-teal">{m.id}</span> ({m.lostId} ↔ {m.foundId})
                  </div>
                  <div className="text-muted">{m.disputeReason}</div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void runAdminAction("resolve_dispute", m.id, { outcome: "clear" })}
                      className="rounded bg-teal px-2.5 py-1 font-semibold text-ink cursor-pointer"
                    >
                      Approve &amp; clear
                    </button>
                    <button
                      type="button"
                      onClick={() => void runAdminAction("resolve_dispute", m.id, { outcome: "decline" })}
                      className="rounded border border-rose/40 px-2.5 py-1 text-rose cursor-pointer"
                    >
                      Decline match
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="uncertain-dups-heading" className="rounded-xl border border-line bg-card p-5 space-y-3">
        <h2 id="uncertain-dups-heading" className="text-base font-semibold text-foreground">
          Uncertain Duplicate Queue ({data.possibleDuplicates.length})
        </h2>
        <p className="text-xs text-muted">
          Reports flagged with potential duplicates where identity was uncertain—never auto-merged.
        </p>
        {data.possibleDuplicates.length === 0 ? (
          <p className="text-xs text-muted">No uncertain duplicate reports pending review.</p>
        ) : (
          <ul className="space-y-2 text-xs">
            {data.possibleDuplicates.map((r) => (
              <li key={r.id} className="rounded-lg border border-line bg-field p-3">
                <span className="font-mono text-teal">{r.id}</span> · {r.itemName} — possible match to{" "}
                {r.possibleDuplicateIds?.join(", ")}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
