import { NextRequest, NextResponse } from "next/server";
import { getSessionUserFromRequest, requireRole } from "@/lib/server/auth";
import { validateCSRF } from "@/lib/server/csrf";
import { checkRateLimit } from "@/lib/server/rate-limit";
import { getStore, recordNotification } from "@/lib/server/store";
import { sanitizeText, validateClaim } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const user = getSessionUserFromRequest(request);
  const authCheck = requireRole(user, ["desk_staff", "admin"]);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }
  const store = getStore();
  return NextResponse.json({ claims: store.claims });
}

export async function POST(request: NextRequest) {
  const csrf = validateCSRF(request);
  if (!csrf.ok) {
    return NextResponse.json({ error: csrf.error }, { status: csrf.status });
  }

  const user = getSessionUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required to submit a claim." }, { status: 401 });
  }
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`claims:post:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many claim submissions. Please wait." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const store = getStore();
  const matchId = sanitizeText(body.matchId, 40);
  const match = store.matches.find((m) => m.id === matchId);

  // Claimant identity is derived from the authenticated session — never trusted from the client.
  const values = {
    matchId,
    claimantName: user.name,
    email: user.email,
    proofType: sanitizeText(body.proofType, 80),
    proofDetail: sanitizeText(body.proofDetail, 500),
    affirmed: body.affirmed === true,
  };

  const errors = validateClaim(values, match);
  if (Object.keys(errors).length > 0) {
    return NextResponse.json(
      { error: "Please fix the highlighted verification fields.", fieldErrors: errors },
      { status: 400 },
    );
  }

  const claimId = `CLM-${Date.now().toString(36).toUpperCase()}`;
  const claimRecord = {
    id: claimId,
    matchId: values.matchId,
    claimantName: values.claimantName,
    email: values.email.toLowerCase(),
    proofType: values.proofType,
    proofDetail: values.proofDetail,
    filedAt: new Date().toISOString().slice(0, 16).replace("T", " · "),
    status: "pending" as const,
  };

  store.claims.unshift(claimRecord);
  if (match && match.status === "Needs review") {
    match.status = "Awaiting claimant";
  }

  await recordNotification({
    recipient: values.claimantName,
    type: "verification_request",
    title: `Ownership claim ${claimId} received`,
    message: `Your ${values.proofType.toLowerCase()} proof for match ${values.matchId} is queued for desk review.`,
    relatedId: claimId,
  });

  store.activity.unshift({
    time: new Date().toTimeString().slice(0, 5),
    actor: "Ownership agent",
    detail: `Logged claim ${claimId} from ${values.claimantName} on match ${values.matchId} (${values.proofType}).`,
  });

  return NextResponse.json({ claim: claimRecord }, { status: 201 });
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
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const claimId = sanitizeText(body.claimId, 40);
  const decision = body.decision === "approved" || body.decision === "rejected" ? body.decision : null;
  if (!decision) {
    return NextResponse.json({ error: "Decision must be 'approved' or 'rejected'." }, { status: 400 });
  }

  const store = getStore();
  const claim = store.claims.find((c) => c.id === claimId);
  if (!claim) {
    return NextResponse.json({ error: "Claim not found." }, { status: 404 });
  }

  claim.status = decision;
  claim.reviewedBy = authCheck.user.name;
  claim.reviewedAt = new Date().toISOString();

  const match = store.matches.find((m) => m.id === claim.matchId);
  if (match) {
    match.status = decision === "approved" ? "Cleared" : "Declined";
  }

  await recordNotification({
    recipient: claim.claimantName,
    type: "verification_outcome",
    title: `Verification ${decision} for ${claim.matchId}`,
    message:
      decision === "approved"
        ? `Ownership confirmed by ${authCheck.user.name}.`
        : `Ownership proof for ${claim.matchId} could not be confirmed.`,
    relatedId: claim.id,
  });

  if (decision === "approved" && match) {
    let recovery = store.recoveryCases.find((rc) => rc.matchId === match.id);
    const lostReport = store.reports.find((r) => r.id === match.lostId);
    if (!recovery) {
      const recoveryId = `R-${Math.floor(210 + Math.random() * 700)}`;
      recovery = {
        id: recoveryId,
        matchId: match.id,
        itemName: lostReport?.itemName ?? "Verified item",
        claimant: claim.claimantName,
        current: "Handoff scheduled",
        place: "Campus desk, Kerr Hall lobby",
        window: "Today · Next 2 hours",
        stages: [
          { label: "Report filed", detail: `Filed by ${claim.claimantName}.`, at: lostReport?.occurredOn ?? "", state: "done" },
          { label: "Comparison recorded", detail: `Match ${match.id} evaluated.`, at: match.recordedAt, state: "done" },
          { label: "Ownership review", detail: `Approved by ${authCheck.user.name}.`, at: claim.reviewedAt.slice(0, 16).replace("T", " · "), state: "done" },
          { label: "Handoff scheduled", detail: "One-time QR recovery ready to issue.", at: claim.reviewedAt.slice(0, 16).replace("T", " · "), state: "current" },
          { label: "Returned", detail: "Waiting for QR handover.", at: "", state: "upcoming" },
        ],
      };
      store.recoveryCases.unshift(recovery);
    }

    await recordNotification({
      recipient: claim.claimantName,
      type: "recovery_approval",
      title: `Recovery approved: ${recovery.id}`,
      message: `Your item is approved for pickup at ${recovery.place}. Generate your one-time QR token on the Recovery page.`,
      relatedId: recovery.id,
    });
  }

  return NextResponse.json({ claim, match });
}
