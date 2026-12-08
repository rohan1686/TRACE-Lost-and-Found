import type { SessionClaim, SessionReport } from "@/lib/types";

const REPORTS_KEY = "trace.sessionReports.v1";
const CLAIMS_KEY = "trace.sessionClaims.v1";

function readList<T>(key: string, guard: (value: unknown) => value is T) {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(guard).slice(0, 8);
  } catch {
    return [];
  }
}

function writeList(key: string, value: unknown) {
  window.localStorage.setItem(key, JSON.stringify(value));
}

function isSessionReport(value: unknown): value is SessionReport {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.reference === "string" &&
    (row.kind === "lost" || row.kind === "found") &&
    typeof row.itemName === "string" &&
    typeof row.category === "string" &&
    typeof row.location === "string" &&
    typeof row.occurredOn === "string" &&
    typeof row.reporterName === "string" &&
    typeof row.filedAt === "string"
  );
}

function isSessionClaim(value: unknown): value is SessionClaim {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.matchId === "string" &&
    typeof row.claimantName === "string" &&
    typeof row.proofType === "string" &&
    typeof row.filedAt === "string"
  );
}

export function readSessionReports() {
  return readList(REPORTS_KEY, isSessionReport);
}

export function saveSessionReport(report: SessionReport) {
  try {
    const next = [
      report,
      ...readSessionReports().filter((item) => item.reference !== report.reference),
    ].slice(0, 8);
    writeList(REPORTS_KEY, next);
    return true;
  } catch {
    return false;
  }
}

export function readSessionClaims() {
  return readList(CLAIMS_KEY, isSessionClaim);
}

export function saveSessionClaim(claim: SessionClaim) {
  try {
    const next = [
      claim,
      ...readSessionClaims().filter((item) => item.matchId !== claim.matchId),
    ].slice(0, 8);
    writeList(CLAIMS_KEY, next);
    return true;
  } catch {
    return false;
  }
}
