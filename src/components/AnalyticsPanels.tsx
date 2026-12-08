"use client";

import type { AnalyticsSnapshot } from "@/lib/types";

export function AnalyticsPanels({ analytics }: { analytics: AnalyticsSnapshot }) {
  const { liveOperational: live, evaluationDataset: evalData } = analytics;

  return (
    <div className="space-y-6">
      <section aria-labelledby="live-metrics-heading" className="rounded-xl border border-line bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 id="live-metrics-heading" className="text-base font-semibold text-foreground">
              Live Operational Metrics
            </h2>
            <p className="text-xs text-muted">
              Computed directly from active campus lost &amp; found filings, matches, and completed handovers.
            </p>
          </div>
          <span className="rounded-full border border-teal/40 bg-teal/10 px-2.5 py-0.5 text-[11px] font-medium text-teal">
            Production Operational Store
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <MetricCard label="Items reported" value={String(live.itemsReported)} detail={`${live.lostReports} lost · ${live.foundReports} found`} />
          <MetricCard label="Items matched" value={String(live.itemsMatched)} detail={`${live.activeMatches} active`} />
          <MetricCard label="Items recovered" value={String(live.itemsRecovered)} detail="Verified handovers" tone="teal" />
          <MetricCard
            label="Avg recovery time"
            value={live.averageRecoveryHours !== null ? `${live.averageRecoveryHours}h` : "N/A"}
            detail="Filing to handover"
          />
          <MetricCard
            label="Pending verifications"
            value={String(live.pendingVerifications)}
            detail="Awaiting claimant"
            tone="amber"
          />
          <MetricCard
            label="Risk queue"
            value={String(live.suspiciousReports + live.disputedMatches)}
            detail={`${live.suspiciousReports} suspicious · ${live.disputedMatches} disputed`}
            tone="rose"
          />
        </div>
      </section>

      <section aria-labelledby="eval-metrics-heading" className="rounded-xl border border-line bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 id="eval-metrics-heading" className="text-base font-semibold text-foreground">
              Labelled Evaluation Dataset Metrics
            </h2>
            <p className="text-xs text-muted">
              {evalData.datasetName} — strictly isolated from live reports ({evalData.positivePairs} positive, {evalData.negativePairs} negative pairs at threshold {evalData.threshold}/100).
            </p>
          </div>
          <span className="rounded-full border border-amber/40 bg-amber/10 px-2.5 py-0.5 text-[11px] font-medium text-amber">
            Offline Benchmark Dataset
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <MetricCard
            label="Match precision"
            value={`${Math.round(evalData.matchPrecision * 100)}%`}
            detail={`TP=${evalData.truePositives} / (TP+FP=${evalData.truePositives + evalData.falsePositives})`}
            tone="teal"
          />
          <MetricCard
            label="False-positive rate"
            value={`${Math.round(evalData.falsePositiveRate * 100)}%`}
            detail={`FP=${evalData.falsePositives} / Neg=${evalData.negativePairs}`}
            tone={evalData.falsePositives === 0 ? "teal" : "rose"}
          />
          <MetricCard
            label="True positives"
            value={`${evalData.truePositives}/${evalData.positivePairs}`}
            detail={`FN=${evalData.falseNegatives}`}
          />
          <MetricCard
            label="True negatives"
            value={`${evalData.trueNegatives}/${evalData.negativePairs}`}
            detail="Conflicting pairs rejected"
          />
        </div>
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  detail,
  tone = "default",
}: {
  label: string;
  value: string;
  detail: string;
  tone?: "default" | "teal" | "amber" | "rose";
}) {
  const valueTone =
    tone === "teal"
      ? "text-teal"
      : tone === "amber"
        ? "text-amber"
        : tone === "rose"
          ? "text-rose"
          : "text-foreground";

  return (
    <div className="rounded-lg border border-line/80 bg-field p-3.5">
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tracking-tight ${valueTone}`}>{value}</div>
      <div className="mt-1 text-[11px] text-muted">{detail}</div>
    </div>
  );
}
