import { NextRequest, NextResponse } from "next/server";
import { getSessionUserFromRequest, requireRole } from "@/lib/server/auth";
import { validateCSRF } from "@/lib/server/csrf";
import { getStore } from "@/lib/server/store";
import { computeAnalyticsSnapshot } from "@/lib/services/analytics";
import { summarizeCampusZones } from "@/lib/services/campus-locations";
import { sanitizeText } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const user = getSessionUserFromRequest(request);
  const authCheck = requireRole(user, ["admin", "desk_staff"]);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const store = getStore();
  const analytics = computeAnalyticsSnapshot(
    store.reports,
    store.matches,
    store.recoveryCases,
  );
  const campusZones = summarizeCampusZones(store.reports, store.recoveryCases);

  return NextResponse.json({
    user: authCheck.user,
    analytics,
    campusZones,
    suspiciousReports: store.reports.filter((r) => Boolean(r.flaggedSuspicious)),
    disputedMatches: store.matches.filter((m) => Boolean(m.disputed)),
    possibleDuplicates: store.reports.filter(
      (r) => Array.isArray(r.possibleDuplicateIds) && r.possibleDuplicateIds.length > 0,
    ),
    pendingClaims: store.claims.filter((c) => c.status === "pending"),
    recentActivity: store.activity.slice(0, 12),
  });
}

export async function POST(request: NextRequest) {
  const csrf = validateCSRF(request);
  if (!csrf.ok) {
    return NextResponse.json({ error: csrf.error }, { status: csrf.status });
  }

  const user = getSessionUserFromRequest(request);
  const authCheck = requireRole(user, ["admin"]);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const action = sanitizeText(body.action, 60);
  const targetId = sanitizeText(body.targetId, 40);
  const store = getStore();

  if (action === "toggle_suspicious") {
    const report = store.reports.find((r) => r.id === targetId);
    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });
    report.flaggedSuspicious = !report.flaggedSuspicious;
    report.suspiciousReason = report.flaggedSuspicious
      ? sanitizeText(body.reason, 200) || "Flagged by administrator."
      : undefined;
    store.activity.unshift({
      time: new Date().toTimeString().slice(0, 5),
      actor: `${authCheck.user.name} (admin)`,
      detail: `${report.flaggedSuspicious ? "Flagged" : "Cleared"} suspicious status on report ${report.id}.`,
    });
    return NextResponse.json({ report });
  }

  if (action === "resolve_dispute") {
    const match = store.matches.find((m) => m.id === targetId);
    if (!match) return NextResponse.json({ error: "Match not found." }, { status: 404 });
    match.disputed = false;
    match.disputeReason = undefined;
    if (body.outcome === "decline") {
      match.status = "Declined";
    } else if (body.outcome === "clear") {
      match.status = "Cleared";
    }
    store.activity.unshift({
      time: new Date().toTimeString().slice(0, 5),
      actor: `${authCheck.user.name} (admin)`,
      detail: `Resolved dispute on match ${match.id} (${match.status}).`,
    });
    return NextResponse.json({ match });
  }

  return NextResponse.json({ error: "Unsupported admin action." }, { status: 400 });
}
