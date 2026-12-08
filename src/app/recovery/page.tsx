"use client";

import { CheckCircle2, QrCode, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { RecoveryCase } from "@/lib/types";

type IssuedQrState = {
  tokenId: string;
  recoveryId: string;
  expiresAt: string;
  qrPayload: string;
  qrSvg: string;
  piiIncluded: boolean;
};

export default function RecoveryPage() {
  const [cases, setCases] = useState<RecoveryCase[]>([]);
  const [issuedQr, setIssuedQr] = useState<IssuedQrState | null>(null);
  const [qrScanInput, setQrScanInput] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadRecoveries = useCallback(async () => {
    const res = await fetch("/api/recovery", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { recoveryCases: RecoveryCase[] };
      setCases(data.recoveryCases);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadRecoveries();
    }, 0);
    const handler = () => void loadRecoveries();
    window.addEventListener("trace:refresh", handler);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("trace:refresh", handler);
    };
  }, [loadRecoveries]);

  async function generateQr(recoveryId: string) {
    setBusyId(recoveryId);
    setFeedback(null);
    try {
      const res = await fetch("/api/recovery/qr/issue", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-TRACE-Request": "1",
        },
        body: JSON.stringify({ recoveryId }),
      });
      const data = (await res.json()) as IssuedQrState & { error?: string };
      if (!res.ok) {
        setFeedback({ ok: false, text: data.error ?? "Unable to issue QR code." });
        return;
      }
      setIssuedQr(data);
      setQrScanInput(data.qrPayload);
      setFeedback({
        ok: true,
        text: `Issued one-time QR token ${data.tokenId} for ${recoveryId} (contains zero personal info).`,
      });
      window.dispatchEvent(new Event("trace:refresh"));
    } finally {
      setBusyId(null);
    }
  }

  async function validateQr(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/recovery/qr/validate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-TRACE-Request": "1",
      },
      body: JSON.stringify({ qrPayload: qrScanInput }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      tokenId?: string;
      handoverAt?: string;
      error?: string;
    };
    if (!res.ok) {
      setFeedback({ ok: false, text: data.error ?? "QR validation failed." });
      return;
    }
    setFeedback({
      ok: true,
      text: `Handover recorded! Token ${data.tokenId} validated and immediately expired at ${data.handoverAt}.`,
    });
    setIssuedQr(null);
    void loadRecoveries();
    window.dispatchEvent(new Event("trace:refresh"));
  }

  return (
    <div className="space-y-8 trace-rise">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          Recovery Timeline &amp; One-Time QR Handover
        </h1>
        <p className="text-sm text-muted mt-1">
          Cleared ownership cases generate a single-use cryptographic QR pass containing only the recovery reference and opaque token—never personal information.
        </p>
      </div>

      {feedback && (
        <div
          role={feedback.ok ? "status" : "alert"}
          className={`rounded-xl border p-4 text-xs ${
            feedback.ok
              ? "border-teal/40 bg-teal/10 text-foreground"
              : "border-rose/40 bg-rose/10 text-rose"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section aria-labelledby="qr-pass-heading" className="rounded-xl border border-line bg-card p-5 space-y-4">
          <h2 id="qr-pass-heading" className="text-base font-semibold text-foreground flex items-center gap-2">
            <QrCode className="h-4 w-4 text-teal" aria-hidden="true" />
            Claimant One-Time QR Pass
          </h2>

          {issuedQr ? (
            <div className="space-y-3">
              <div
                className="inline-block rounded-xl bg-foreground p-3"
                dangerouslySetInnerHTML={{ __html: issuedQr.qrSvg }}
                aria-label={`QR code for recovery ${issuedQr.recoveryId}`}
              />
              <div className="text-xs text-muted space-y-1">
                <div>
                  Token ID: <strong className="font-mono text-teal">{issuedQr.tokenId}</strong> · Expires {issuedQr.expiresAt}
                </div>
                <div className="font-mono text-[11px] bg-field border border-line rounded p-2 break-all">
                  Payload (zero PII): {issuedQr.qrPayload}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted">
              Select a cleared recovery case below (such as <strong className="text-foreground">R-198</strong>) and click &ldquo;Generate one-time QR&rdquo;.
            </p>
          )}
        </section>

        <section aria-labelledby="qr-scan-heading" className="rounded-xl border border-line bg-card p-5 space-y-4">
          <h2 id="qr-scan-heading" className="text-base font-semibold text-foreground flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-teal" aria-hidden="true" />
            Staff / Admin QR Scanner &amp; Validator
          </h2>
          <p className="text-xs text-muted">
            Requires <strong className="text-foreground">Desk Staff</strong> or <strong className="text-foreground">Admin</strong> role. Validating consumes and expires the token permanently.
          </p>
          <form onSubmit={validateQr} className="space-y-3">
            <div>
              <label htmlFor="qr-scan-input" className="block text-xs font-medium text-foreground mb-1">
                Scanned QR payload or raw token
              </label>
              <textarea
                id="qr-scan-input"
                rows={3}
                value={qrScanInput}
                onChange={(e) => setQrScanInput(e.target.value)}
                placeholder='{"v":1,"r":"R-198","t":"..."}'
                className="w-full rounded-lg border border-line bg-field px-3 py-2 font-mono text-xs text-foreground"
              />
            </div>
            <button
              type="submit"
              disabled={!qrScanInput.trim()}
              className="rounded-lg bg-teal px-4 py-2 text-xs font-semibold text-ink hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              Validate QR &amp; record handover
            </button>
          </form>
        </section>
      </div>

      <section aria-labelledby="recovery-cases-heading" className="space-y-4">
        <h2 id="recovery-cases-heading" className="text-base font-semibold text-foreground">
          Active &amp; Completed Recovery Cases
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cases.map((rc) => {
            const canIssue = rc.current === "Handoff scheduled";
            return (
              <article key={rc.id} className="rounded-xl border border-line bg-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs text-teal">{rc.id} · Match {rc.matchId}</span>
                    <h3 className="text-base font-semibold text-foreground">{rc.itemName}</h3>
                    <p className="text-xs text-muted">
                      Claimant: {rc.claimant} · {rc.place} {rc.window ? `· ${rc.window}` : ""}
                    </p>
                  </div>
                  <span className="rounded-full border border-line bg-field px-2.5 py-0.5 text-[11px] text-foreground">
                    {rc.current}
                  </span>
                </div>

                <ol className="space-y-1.5 text-xs">
                  {rc.stages.map((st) => (
                    <li key={st.label} className="flex items-start gap-2">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 mt-0.5 shrink-0 ${
                          st.state === "done"
                            ? "text-teal"
                            : st.state === "current"
                              ? "text-amber"
                              : "text-muted/40"
                        }`}
                        aria-hidden="true"
                      />
                      <div>
                        <span className="font-medium text-foreground">{st.label}</span>
                        {st.at && <span className="text-muted"> · {st.at}</span>}
                        <div className="text-muted">{st.detail}</div>
                      </div>
                    </li>
                  ))}
                </ol>

                {canIssue && (
                  <button
                    type="button"
                    disabled={busyId === rc.id}
                    onClick={() => void generateQr(rc.id)}
                    className="rounded-lg border border-teal/50 bg-teal/10 px-3 py-1.5 text-xs font-semibold text-teal hover:bg-teal/20 cursor-pointer"
                  >
                    {busyId === rc.id ? "Generating…" : "Generate one-time QR pass"}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
