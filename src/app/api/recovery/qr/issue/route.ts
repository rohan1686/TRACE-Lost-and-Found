import { NextRequest, NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/server/auth";
import { validateCSRF } from "@/lib/server/csrf";
import { checkRateLimit } from "@/lib/server/rate-limit";
import { getStore, recordNotification } from "@/lib/server/store";
import { issueRecoveryQrToken } from "@/lib/services/qr-recovery";
import { sanitizeText } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const csrf = validateCSRF(request);
  if (!csrf.ok) {
    return NextResponse.json({ error: csrf.error }, { status: csrf.status });
  }

  const user = getSessionUserFromRequest(request);
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required to issue a recovery QR pass." },
      { status: 401 },
    );
  }

  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`qr:issue:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded for QR generation." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  let body: { recoveryId?: unknown };
  try {
    body = (await request.json()) as { recoveryId?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const recoveryId = sanitizeText(body.recoveryId, 40);
  const store = getStore();
  const recovery = store.recoveryCases.find((rc) => rc.id === recoveryId);
  if (!recovery) {
    return NextResponse.json({ error: "Recovery case not found." }, { status: 404 });
  }

  const isStaff = user.role === "admin" || user.role === "desk_staff";
  const isClaimant =
    user.name.trim().toLowerCase() === recovery.claimant.trim().toLowerCase();
  if (!isStaff && !isClaimant) {
    return NextResponse.json(
      { error: "Forbidden: only the verified claimant or authorized staff may issue this QR pass." },
      { status: 403 },
    );
  }

  if (recovery.current === "Returned") {
    return NextResponse.json(
      { error: "This item has already been handed over and returned." },
      { status: 409 },
    );
  }

  const match = store.matches.find((m) => m.id === recovery.matchId);
  if (!match || match.status !== "Cleared") {
    return NextResponse.json(
      { error: "Ownership verification must be Cleared before issuing a recovery QR token." },
      { status: 403 },
    );
  }

  // Expire any previously active tokens for this recovery case so only one token is valid
  for (const existing of store.qrTokens) {
    if (existing.recoveryId === recovery.id && existing.status === "active") {
      existing.status = "expired";
    }
  }

  const issued = await issueRecoveryQrToken(recovery.id, recovery.matchId);
  store.qrTokens.unshift(issued.record);
  recovery.qrTokenId = issued.record.tokenId;

  await recordNotification({
    recipient: recovery.claimant,
    type: "recovery_approval",
    title: `One-time QR pass issued for ${recovery.id}`,
    message: `Present QR pass ${issued.record.tokenId} at ${recovery.place}. Token expires after single use.`,
    relatedId: issued.record.tokenId,
  });

  store.activity.unshift({
    time: new Date().toTimeString().slice(0, 5),
    actor: "Recovery agent",
    detail: `Issued one-time QR token ${issued.record.tokenId} for recovery case ${recovery.id}.`,
  });

  return NextResponse.json({
    tokenId: issued.record.tokenId,
    recoveryId: recovery.id,
    expiresAt: issued.record.expiresAt,
    qrPayload: issued.qrPayloadString,
    qrSvg: issued.qrSvg,
    piiIncluded: false,
  });
}
