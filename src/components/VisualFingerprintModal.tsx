"use client";

import { AlertTriangle, CheckCircle2, Eye, HelpCircle, X } from "lucide-react";
import type { Report, VisualFingerprintComparison, VisualTraitComparison } from "@/lib/types";

function ItemVisualCard({
  heading,
  report,
  traits,
  side,
}: {
  heading: string;
  report: Report;
  traits: VisualTraitComparison[];
  side: "lost" | "found";
}) {
  return (
    <div className="rounded-xl border border-line bg-field p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-teal">
          {heading}
        </span>
        <span className="font-mono text-xs text-muted">{report.id}</span>
      </div>

      {report.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={report.imageUrl}
          alt={`${heading}: ${report.itemName}`}
          className="w-full h-44 object-contain rounded-lg border border-line bg-background p-2"
        />
      ) : (
        <div
          className="w-full h-44 rounded-lg border border-dashed border-line bg-background/80 p-4 flex flex-col justify-between"
          role="img"
          aria-label={`Visual evidence schematic for ${report.itemName}`}
        >
          <div className="flex items-center justify-between text-xs text-muted">
            <span>{report.category}</span>
            <span>{report.color}</span>
          </div>
          <div className="text-center">
            <div className="text-sm font-semibold text-foreground">{report.itemName}</div>
            <div className="text-xs text-muted mt-1">{report.brand}</div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {traits.slice(0, 3).map((t) => (
              <span
                key={t.id}
                className="rounded border border-line bg-card px-2 py-0.5 text-[11px] text-foreground"
              >
                {t.category.replace("_", " ")}: {t.label}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="text-xs space-y-1">
        <div>
          <span className="text-muted">Reported marks: </span>
          <span className="text-foreground">{report.marks || "None specified"}</span>
        </div>
        <div>
          <span className="text-muted">Observation on this item: </span>
          <ul className="mt-1 space-y-1">
            {traits.map((t) => (
              <li key={t.id} className="text-muted">
                • <strong className="text-foreground">{t.label}:</strong>{" "}
                {side === "lost" ? t.lostObservation : t.foundObservation}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function VisualFingerprintModal({
  lostReport,
  foundReport,
  fingerprint,
  matchId,
  onClose,
}: {
  lostReport: Report;
  foundReport: Report;
  fingerprint: VisualFingerprintComparison;
  matchId: string;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fingerprint-dialog-title"
      className="fixed inset-0 z-50 bg-background/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-4xl rounded-2xl border border-line bg-card shadow-2xl p-6 my-8">
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <h2 id="fingerprint-dialog-title" className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Eye className="h-5 w-5 text-teal" aria-hidden="true" />
              Side-by-Side Visual Fingerprint Comparison · {matchId}
            </h2>
            <p className="text-xs text-muted mt-1">{fingerprint.summary}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close visual comparison"
            className="rounded-lg border border-line p-1.5 text-muted hover:text-foreground hover:bg-raised cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <ItemVisualCard
            heading="Lost item report"
            report={lostReport}
            traits={fingerprint.traits}
            side="lost"
          />
          <ItemVisualCard
            heading="Found item report"
            report={foundReport}
            traits={fingerprint.traits}
            side="found"
          />
        </div>

        <div className="mt-5">
          <h3 className="text-sm font-semibold text-foreground mb-2">
            Distinguishing Characteristics Audit (evidence-backed only)
          </h3>
          {fingerprint.traits.length === 0 ? (
            <p className="text-xs text-muted rounded-lg border border-line bg-field p-3">
              No distinguishing scratches, cracks, stickers, or case marks were supported by the available evidence.
            </p>
          ) : (
            <ul className="space-y-2">
              {fingerprint.traits.map((trait) => {
                const Icon =
                  trait.status === "matched"
                    ? CheckCircle2
                    : trait.status === "conflict"
                      ? AlertTriangle
                      : HelpCircle;
                const badgeClass =
                  trait.status === "matched"
                    ? "border-teal/40 bg-teal/10 text-teal"
                    : trait.status === "conflict"
                      ? "border-rose/40 bg-rose/10 text-rose"
                      : "border-amber/40 bg-amber/10 text-amber";

                return (
                  <li
                    key={trait.id}
                    className="rounded-lg border border-line bg-field p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono uppercase text-muted">
                          {trait.category.replace("_", " ")}
                        </span>
                        <span className="text-sm font-semibold text-foreground">
                          {trait.label}
                        </span>
                      </div>
                      <p className="text-xs text-muted mt-0.5">{trait.note}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium shrink-0 ${badgeClass}`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {trait.status === "uncertain"
                        ? "Uncertain finding"
                        : trait.status === "matched"
                          ? "Confirmed match"
                          : "Conflict"}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
