"use client";

import { CheckCircle2, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { proofTypes } from "@/lib/constants";
import { saveSessionClaim } from "@/lib/session-store";
import type { MatchRecord, Report, UserRole } from "@/lib/types";
import { validateClaim, type ClaimField, type FieldErrors } from "@/lib/validation";

type MatchOption = {
  match: MatchRecord;
  lostReport: Report | null;
  foundReport: Report | null;
};

type ClaimItem = {
  id: string;
  matchId: string;
  claimantName: string;
  email: string;
  proofType: string;
  proofDetail: string;
  filedAt: string;
  status: "pending" | "approved" | "rejected";
  reviewedBy?: string;
};

export default function VerifyPage() {
  const searchParams = useSearchParams();
  const initialMatch = searchParams.get("match") ?? "";

  const [matches, setMatches] = useState<MatchOption[]>([]);
  const [viewerRole, setViewerRole] = useState<UserRole>("student");
  const [claims, setClaims] = useState<ClaimItem[]>([]);

  const [matchId, setMatchId] = useState(initialMatch);
  const [claimantName, setClaimantName] = useState("");
  const [email, setEmail] = useState("");
  const [proofType, setProofType] = useState<string>(proofTypes[0]);
  const [proofDetail, setProofDetail] = useState("");
  const [affirmed, setAffirmed] = useState(false);

  const [errors, setErrors] = useState<FieldErrors<ClaimField>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submittedClaim, setSubmittedClaim] = useState<ClaimItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    const res = await fetch("/api/matches", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { matches: MatchOption[]; viewerRole: UserRole };
      setMatches(data.matches);
      setViewerRole(data.viewerRole);
      if (!matchId && data.matches.length > 0) {
        const open = data.matches.find(
          (m) => m.match.status === "Needs review" || m.match.status === "Awaiting claimant",
        );
        if (open) setMatchId(open.match.id);
      }

      if (data.viewerRole === "desk_staff" || data.viewerRole === "admin") {
        const claimsRes = await fetch("/api/claims", { cache: "no-store" });
        if (claimsRes.ok) {
          const cData = (await claimsRes.json()) as { claims: ClaimItem[] };
          setClaims(cData.claims);
        }
      } else {
        setClaims([]);
      }
    }
  }, [matchId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    const handler = () => void loadData();
    window.addEventListener("trace:refresh", handler);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("trace:refresh", handler);
    };
  }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);

    const selectedMatch = matches.find((m) => m.match.id === matchId)?.match;
    const fieldErrors = validateClaim(
      { matchId, claimantName, email, proofType, proofDetail, affirmed },
      selectedMatch,
    );
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setSubmitting(true);

    try {
      const res = await fetch("/api/claims", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-TRACE-Request": "1",
        },
        body: JSON.stringify({ matchId, claimantName, email, proofType, proofDetail, affirmed }),
      });
      const data = (await res.json()) as {
        claim?: ClaimItem;
        error?: string;
        fieldErrors?: FieldErrors<ClaimField>;
      };
      if (!res.ok || !data.claim) {
        setErrors(data.fieldErrors ?? {});
        setServerError(data.error ?? "Unable to submit ownership verification.");
        return;
      }

      saveSessionClaim({
        matchId: data.claim.matchId,
        claimantName: data.claim.claimantName,
        proofType: data.claim.proofType,
        filedAt: data.claim.filedAt,
      });

      setSubmittedClaim(data.claim);
      setProofDetail("");
      setAffirmed(false);
      window.dispatchEvent(new Event("trace:refresh"));
    } catch {
      setServerError("Network error while submitting claim.");
    } finally {
      setSubmitting(false);
    }
  }

  async function reviewClaim(claimId: string, decision: "approved" | "rejected") {
    const res = await fetch("/api/claims", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-TRACE-Request": "1",
      },
      body: JSON.stringify({ claimId, decision }),
    });
    if (res.ok) {
      window.dispatchEvent(new Event("trace:refresh"));
      void loadData();
    }
  }

  return (
    <div className="space-y-8 trace-rise">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Ownership Verification</h1>
        <p className="text-sm text-muted mt-1">
          Submit verifiable item proof before any held property is cleared for QR recovery.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-xl border border-line bg-card p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-foreground">Submit Ownership Claim</h2>

          {submittedClaim && (
            <div role="status" className="rounded-lg border border-teal/40 bg-teal/10 p-3 text-xs text-foreground flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-teal shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                Claim <strong className="font-mono">{submittedClaim.id}</strong> filed for {submittedClaim.matchId}. Automated notification logged.{" "}
                <Link href="/recovery" className="text-teal underline font-medium">
                  View recovery status
                </Link>
              </div>
            </div>
          )}

          {serverError && (
            <div role="alert" className="rounded-lg border border-rose/40 bg-rose/10 p-3 text-xs text-rose">
              {serverError}
            </div>
          )}

          <div>
            <label htmlFor="verify-matchId" className="block text-xs font-medium text-foreground mb-1">
              Candidate match
            </label>
            <select
              id="verify-matchId"
              value={matchId}
              onChange={(e) => setMatchId(e.target.value)}
              className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
            >
              <option value="">Select a match…</option>
              {matches.map((item) => (
                <option key={item.match.id} value={item.match.id}>
                  {item.match.id} · {item.lostReport?.itemName ?? item.match.lostId} ({item.match.status})
                </option>
              ))}
            </select>
            {errors.matchId && <p role="alert" className="mt-1 text-xs text-rose">{errors.matchId}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="claimantName" className="block text-xs font-medium text-foreground mb-1">
                Claimant name
              </label>
              <input
                id="claimantName"
                value={claimantName}
                onChange={(e) => setClaimantName(e.target.value)}
                className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
              />
              {errors.claimantName && <p role="alert" className="mt-1 text-xs text-rose">{errors.claimantName}</p>}
            </div>

            <div>
              <label htmlFor="claimantEmail" className="block text-xs font-medium text-foreground mb-1">
                University email
              </label>
              <input
                id="claimantEmail"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
              />
              {errors.email && <p role="alert" className="mt-1 text-xs text-rose">{errors.email}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="proofType" className="block text-xs font-medium text-foreground mb-1">
              Proof type
            </label>
            <select
              id="proofType"
              value={proofType}
              onChange={(e) => setProofType(e.target.value)}
              className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
            >
              {proofTypes.map((pt) => (
                <option key={pt} value={pt}>
                  {pt}
                </option>
              ))}
            </select>
            {errors.proofType && <p role="alert" className="mt-1 text-xs text-rose">{errors.proofType}</p>}
          </div>

          <div>
            <label htmlFor="proofDetail" className="block text-xs font-medium text-foreground mb-1">
              Verification detail (stored securely for desk review)
            </label>
            <textarea
              id="proofDetail"
              rows={3}
              value={proofDetail}
              onChange={(e) => setProofDetail(e.target.value)}
              className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-foreground"
              placeholder="e.g. Serial ending 8F4K, wallpaper photo, or pocket contents"
            />
            {errors.proofDetail && <p role="alert" className="mt-1 text-xs text-rose">{errors.proofDetail}</p>}
          </div>

          <label className="flex items-start gap-2 text-xs text-muted cursor-pointer">
            <input
              type="checkbox"
              checked={affirmed}
              onChange={(e) => setAffirmed(e.target.checked)}
              className="mt-0.5 accent-teal"
            />
            <span>
              I confirm the campus desk will verify this proof before releasing the item via one-time QR handover.
            </span>
          </label>
          {errors.affirmed && <p role="alert" className="text-xs text-rose">{errors.affirmed}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-teal px-4 py-2.5 text-sm font-semibold text-ink hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Submitting proof…" : "Submit verification claim"}
          </button>
        </form>

        <section aria-labelledby="staff-queue-heading" className="rounded-xl border border-line bg-card p-6 space-y-4">
          <h2 id="staff-queue-heading" className="text-base font-semibold text-foreground">
            Desk Verification Queue
          </h2>

          {viewerRole !== "desk_staff" && viewerRole !== "admin" ? (
            <div className="rounded-lg border border-line bg-field p-4 text-xs text-muted flex items-start gap-2.5">
              <ShieldAlert className="h-4 w-4 text-amber shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Verification records are protected. Switch role to <strong className="text-foreground">Desk Staff</strong> or <strong className="text-foreground">Admin</strong> in the header to review and approve claims.
              </span>
            </div>
          ) : claims.length === 0 ? (
            <p className="text-xs text-muted">
              No newly submitted claims in the queue yet. Submit a claim on the left to test the end-to-end approval → QR recovery flow.
            </p>
          ) : (
            <ul className="space-y-3">
              {claims.map((c) => (
                <li key={c.id} className="rounded-lg border border-line bg-field p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-teal font-semibold">{c.id} · {c.matchId}</span>
                    <span className="rounded-full border border-line px-2 py-0.5 uppercase text-[10px] text-foreground">
                      {c.status}
                    </span>
                  </div>
                  <div className="text-foreground font-medium">
                    {c.claimantName} ({c.email}) — {c.proofType}
                  </div>
                  <p className="text-muted">{c.proofDetail}</p>
                  {c.status === "pending" && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void reviewClaim(c.id, "approved")}
                        className="rounded bg-teal px-3 py-1 font-semibold text-ink cursor-pointer"
                      >
                        Approve &amp; enable QR
                      </button>
                      <button
                        type="button"
                        onClick={() => void reviewClaim(c.id, "rejected")}
                        className="rounded border border-rose/50 px-3 py-1 text-rose cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
