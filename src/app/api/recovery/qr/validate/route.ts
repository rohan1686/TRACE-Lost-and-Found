import { NextRequest, NextResponse } from "next/server";
import { getSessionUserFromRequest, requireRole } from "@/lib/server/auth";
import { validateCSRF } from "@/lib/server/csrf";
import { checkRateLimit } from "@/lib/server/rate-limit";
import { getStore, recordNotification } from "@/lib/server/store";
import { validateAndConsumeQrToken } from "@/lib/services/qr-recovery";
import { sanitizeText } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const csrf = validateCSRF(request);
  if (!csrf.ok) {
    return NextResponse.json({ error: csrf.error }, { status: csrf.status });
  }

  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`qr:validate:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many QR validation attempts." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  const user = getSessionUserFromRequest(request);
  const authCheck = requireRole(user, ["admin", "desk_staff"]);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  let body: { qrPayload?: unknown; token?: unknown };
  try {
    body = (await request.json()) as { qrPayload?: unknown; token?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawInput = sanitizeText(body.qrPayload ?? body.token, 500);
  const store = getStore();
  const result = validateAndConsumeQrToken(
    rawInput,
    authCheck.user,
    store.qrTokens,
    store.recoveryCases,
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const linkedMatch = store.matches.find((m) => m.id === result.recoveryCase.matchId);
  if (linkedMatch) {
    const lost = store.reports.find((r) => r.id === linkedMatch.lostId);
    const found = store.reports.find((r) => r.id === linkedMatch.foundId);
    if (lost) lost.status = "Returned";
    if (found) found.status = "Returned";
  }

  await recordNotification({
    recipient: result.recoveryCase.claimant,
    type: "handover_complete",
    title: `Handover complete for ${result.recoveryCase.id}`,
    message: `${result.recoveryCase.itemName} was handed over and verified by ${authCheck.user.name}. Token ${result.tokenRecord.tokenId} is now expired.`,
    relatedId: result.recoveryCase.id,
  });

  store.activity.unshift({
    time: new Date().toTimeString().slice(0, 5),
    actor: `${authCheck.user.name} (${authCheck.user.role})`,
    detail: `Validated QR ${result.tokenRecord.tokenId} and completed handover for ${result.recoveryCase.id}.`,
  });

  return NextResponse.json({
    ok: true,
    tokenId: result.tokenRecord.tokenId,
    tokenStatus: result.tokenRecord.status,
    handoverAt: result.handoverAt,
    recoveryCase: result.recoveryCase,
  });
}
