import assert from "node:assert/strict";
import test from "node:test";
import { recoveryCases } from "@/lib/sample-data";
import {
  issueRecoveryQrToken,
  validateAndConsumeQrToken,
} from "@/lib/services/qr-recovery";
import type { AuthUser, RecoveryCase, RecoveryTokenRecord } from "@/lib/types";

test("QR recovery flow issues zero-PII token, enforces admin role, expires after single use, and records handover", async () => {
  const clonedCases: RecoveryCase[] = structuredClone(recoveryCases);
  const targetCase = clonedCases.find((rc) => rc.id === "R-198")!;
  const tokens: RecoveryTokenRecord[] = [];

  const issued = await issueRecoveryQrToken(targetCase.id, targetCase.matchId, 60);
  tokens.push(issued.record);

  // QR payload must NEVER contain PII like claimant name, email, or phone
  assert.doesNotMatch(issued.qrPayloadString, /Sam Rivera/i);
  assert.doesNotMatch(issued.qrPayloadString, /@/);
  assert.ok(issued.qrSvg.includes("<svg"));

  const studentUser: AuthUser = {
    id: "U-1",
    name: "Sam Rivera",
    email: "sam@harborline.edu",
    role: "student",
  };
  const denied = validateAndConsumeQrToken(
    issued.qrPayloadString,
    studentUser,
    tokens,
    clonedCases,
  );
  assert.equal(denied.ok, false);
  if (!denied.ok) {
    assert.equal(denied.status, 403);
  }

  const adminUser: AuthUser = {
    id: "U-ADM",
    name: "R. Bennett (Admin)",
    email: "admin@harborline.edu",
    role: "admin",
  };
  const accepted = validateAndConsumeQrToken(
    issued.qrPayloadString,
    adminUser,
    tokens,
    clonedCases,
  );
  assert.equal(accepted.ok, true);
  if (accepted.ok) {
    assert.equal(accepted.tokenRecord.status, "used");
    assert.equal(accepted.recoveryCase.current, "Returned");
    assert.equal(accepted.recoveryCase.handoverVerifiedBy, adminUser.name);
  }

  // Replaying the same QR token must fail with 409 Conflict
  const replay = validateAndConsumeQrToken(
    issued.qrPayloadString,
    adminUser,
    tokens,
    clonedCases,
  );
  assert.equal(replay.ok, false);
  if (!replay.ok) {
    assert.equal(replay.status, 409);
  }
});

test("QR validation rejects expired tokens with 410", async () => {
  const clonedCases: RecoveryCase[] = structuredClone(recoveryCases);
  const targetCase = clonedCases.find((rc) => rc.id === "R-198")!;
  const issued = await issueRecoveryQrToken(targetCase.id, targetCase.matchId, 10, new Date("2026-12-08T10:00:00Z"));

  const adminUser: AuthUser = {
    id: "U-ADM",
    name: "Admin",
    email: "admin@harborline.edu",
    role: "admin",
  };

  const expired = validateAndConsumeQrToken(
    issued.qrPayloadString,
    adminUser,
    [issued.record],
    clonedCases,
    new Date("2026-12-08T11:00:00Z"),
  );
  assert.equal(expired.ok, false);
  if (!expired.ok) {
    assert.equal(expired.status, 410);
  }
});
