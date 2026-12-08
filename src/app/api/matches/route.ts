import { NextRequest, NextResponse } from "next/server";
import { getSessionUserFromRequest, requireRole } from "@/lib/server/auth";
import { validateCSRF } from "@/lib/server/csrf";
import { getStore, sanitizeReportForViewer } from "@/lib/server/store";
import { sanitizeText } from "@/lib/validation";
import type { MatchStatus } from "@/lib/types";

export async function GET(request: NextRequest) {
  const user = getSessionUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const viewerRole = user.role;
  const store = getStore();
  const reportMap = new Map(store.reports.map((r) => [r.id, r]));

  const items = store.matches.map((match) => {
    const lost = reportMap.get(match.lostId);
    const found = reportMap.get(match.foundId);
    return {
      match,
      lostReport: lost ? sanitizeReportForViewer(lost, viewerRole) : null,
      foundReport: found ? sanitizeReportForViewer(found, viewerRole) : null,
    };
  });

  return NextResponse.json({ matches: items, viewerRole });
}

export async function PATCH(request: NextRequest) {
  const csrf = validateCSRF(request);
  if (!csrf.ok) {
    return NextResponse.json({ error: csrf.error }, { status: csrf.status });
  }

  const user = getSessionUserFromRequest(request);
  const authCheck = requireRole(user, ["desk_staff", "admin"]);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const matchId = sanitizeText(body.matchId, 40);
  const store = getStore();
  const match = store.matches.find((m) => m.id === matchId);
  if (!match) {
    return NextResponse.json({ error: "Match record not found." }, { status: 404 });
  }

  if (typeof body.status === "string") {
    const validStatuses: MatchStatus[] = [
      "Needs review",
      "Awaiting claimant",
      "Cleared",
      "Declined",
    ];
    if (!validStatuses.includes(body.status as MatchStatus)) {
      return NextResponse.json({ error: "Invalid match status." }, { status: 400 });
    }
    match.status = body.status as MatchStatus;
  }

  if (typeof body.disputed === "boolean") {
    match.disputed = body.disputed;
    match.disputeReason = body.disputed
      ? sanitizeText(body.disputeReason, 240) || "Flagged for dispute resolution."
      : undefined;
  }

  store.activity.unshift({
    time: new Date().toTimeString().slice(0, 5),
    actor: `${authCheck.user.name} (${authCheck.user.role})`,
    detail: `Updated match ${match.id}: status=${match.status}${match.disputed ? " [Disputed]" : ""}.`,
  });

  return NextResponse.json({ match });
}
