"use client";

import { AlertTriangle, CheckCircle2, Eye, Flag, HelpCircle, Info } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { VisualFingerprintModal } from "@/components/VisualFingerprintModal";
import type { MatchRecord, Report, UserRole } from "@/lib/types";

type MatchItem = {
  match: MatchRecord;
  lostReport: Report | null;
  foundReport: Report | null;
};

export default function MatchesPage() {
  const [items, setItems] = useState<MatchItem[]>([]);
  const [viewerRole, setViewerRole] = useState<UserRole>("student");
  const [selectedForVisual, setSelectedForVisual] = useState<MatchItem | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/matches", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { matches: MatchItem[]; viewerRole: UserRole };
      setItems(data.matches);
      setViewerRole(data.viewerRole);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadMatches();
    }, 0);
    const handler = () => void loadMatches();
    window.addEventListener("trace:refresh", handler);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("trace:refresh", handler);
    };
  }, [loadMatches]);

  async function toggleDispute(match: MatchRecord) {
    const res = await fetch("/api/matches", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-TRACE-Request": "1",
      },
      body: JSON.stringify({
        matchId: match.id,
        disputed: !match.disputed,
        disputeReason: !match.disputed
          ? "Flagged from AI Matches view for secondary review."
          : undefined,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setStatusMessage(data.error ?? "Staff or Admin role required to update dispute flag.");
      return;
    }
    setStatusMessage(`Updated dispute flag on ${match.id}.`);
    void loadMatches();
  }

  return (
    <div className="space-y-6 trace-rise">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            Explainable AI Matching &amp; Visual Fingerprints
          </h1>
          <p className="text-sm text-muted mt-1">
            Scores below represent non-probabilistic compatibility indices (0–100) across visual, descriptive, spatial, and temporal evidence.
          </p>
        </div>
        <Link
          href="/verify"
          className="rounded-lg bg-teal px-4 py-2 text-xs font-semibold text-ink"
        >
          Proceed to ownership verification
        </Link>
      </div>

      {statusMessage && (
        <div role="status" className="rounded-lg border border-line bg-card px-4 py-2.5 text-xs text-foreground">
          {statusMessage}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-muted">Loading candidate matches…</div>
      ) : (
        <div className="space-y-5">
          {items.map((item) => {
            const { match, lostReport, foundReport } = item;
            const breakdown = match.breakdown;
            const overall = breakdown?.overallScore ?? match.alignment;

            return (
              <article
                key={match.id}
                aria-labelledby={`match-heading-${match.id}`}
                className="rounded-xl border border-line bg-card p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-teal">{match.id}</span>
                      <span className="rounded-full border border-line bg-field px-2.5 py-0.5 text-[11px] text-foreground">
                        {match.status}
                      </span>
                      {match.disputed && (
                        <span className="rounded-full border border-rose/50 bg-rose/10 px-2.5 py-0.5 text-[11px] text-rose font-medium">
                          Disputed
                        </span>
                      )}
                    </div>
                    <h2 id={`match-heading-${match.id}`} className="text-lg font-semibold text-foreground mt-1">
                      {lostReport?.itemName ?? match.lostId} ↔ {foundReport?.itemName ?? match.foundId}
                    </h2>
                    <p className="text-xs text-muted">
                      Lost {match.lostId} ({lostReport?.location}) · Found {match.foundId} ({foundReport?.location}) · Recorded {match.recordedAt}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-xs text-muted">Overall Compatibility Index</div>
                    <div className="text-2xl font-semibold text-teal">{overall} / 100</div>
                    <div className="text-[11px] text-muted">Not a probability</div>
                  </div>
                </div>

                {breakdown && (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <ScorePill label="Visual similarity" value={breakdown.visualSimilarity} />
                      <ScorePill label="Description compatibility" value={breakdown.descriptionCompatibility} />
                      <ScorePill label="Location compatibility" value={breakdown.locationCompatibility} />
                      <ScorePill label="Time compatibility" value={breakdown.timeCompatibility} />
                    </div>

                    <div className="rounded-lg border border-line/80 bg-field p-3.5 text-xs space-y-1.5">
                      <div className="font-semibold text-foreground flex items-center gap-1.5">
                        <Info className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                        Why this match was suggested
                      </div>
                      <p className="text-muted leading-relaxed">{breakdown.explanation}</p>
                      <p className="text-[11px] text-muted/80 italic">{breakdown.scoreNotice}</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="rounded-lg border border-teal/30 bg-teal/5 p-3">
                        <div className="font-semibold text-teal flex items-center gap-1 mb-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Matching Physical Characteristics
                        </div>
                        <ul className="space-y-1 text-muted">
                          {breakdown.matchingPhysicalCharacteristics.length === 0 ? (
                            <li>No confirmed physical traits matched.</li>
                          ) : (
                            breakdown.matchingPhysicalCharacteristics.map((trait) => (
                              <li key={trait}>• {trait}</li>
                            ))
                          )}
                        </ul>
                      </div>

                      <div className="rounded-lg border border-rose/30 bg-rose/5 p-3">
                        <div className="font-semibold text-rose flex items-center gap-1 mb-1.5">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          Conflicting Characteristics
                        </div>
                        <ul className="space-y-1 text-muted">
                          {breakdown.conflictingCharacteristics.length === 0 ? (
                            <li>No conflicting characteristics detected.</li>
                          ) : (
                            breakdown.conflictingCharacteristics.map((c) => (
                              <li key={c}>• {c}</li>
                            ))
                          )}
                        </ul>
                      </div>

                      <div className="rounded-lg border border-amber/30 bg-amber/5 p-3">
                        <div className="font-semibold text-amber flex items-center gap-1 mb-1.5">
                          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Uncertain Findings
                        </div>
                        <ul className="space-y-1 text-muted">
                          {breakdown.uncertainFindings.length === 0 ? (
                            <li>No uncertain visual traits pending.</li>
                          ) : (
                            breakdown.uncertainFindings.map((u) => (
                              <li key={u}>• {u}</li>
                            ))
                          )}
                        </ul>
                      </div>
                    </div>
                  </>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap gap-2">
                    {lostReport && foundReport && match.visualFingerprint && (
                      <button
                        type="button"
                        onClick={() => setSelectedForVisual(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-teal/50 bg-teal/10 px-3 py-1.5 text-xs font-semibold text-teal hover:bg-teal/20 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Compare Visual Fingerprint
                      </button>
                    )}
                    <Link
                      href={`/verify?match=${encodeURIComponent(match.id)}`}
                      className="rounded-lg border border-line bg-field px-3 py-1.5 text-xs font-medium text-foreground hover:bg-raised"
                    >
                      Submit ownership proof
                    </Link>
                  </div>

                  {(viewerRole === "desk_staff" || viewerRole === "admin") && (
                    <button
                      type="button"
                      onClick={() => void toggleDispute(match)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-field px-3 py-1.5 text-xs text-muted hover:text-rose cursor-pointer"
                    >
                      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                      {match.disputed ? "Clear dispute" : "Flag as disputed"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedForVisual?.lostReport &&
        selectedForVisual.foundReport &&
        selectedForVisual.match.visualFingerprint && (
          <VisualFingerprintModal
            matchId={selectedForVisual.match.id}
            lostReport={selectedForVisual.lostReport}
            foundReport={selectedForVisual.foundReport}
            fingerprint={selectedForVisual.match.visualFingerprint}
            onClose={() => setSelectedForVisual(null)}
          />
        )}
    </div>
  );
}

function ScorePill({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-line/80 bg-field p-2.5">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-foreground">{value} / 100</span>
        <div className="w-16 h-1.5 rounded-full bg-card overflow-hidden" aria-hidden="true">
          <div className="h-full bg-teal" style={{ width: `${value}%` }} />
        </div>
      </div>
    </div>
  );
}
