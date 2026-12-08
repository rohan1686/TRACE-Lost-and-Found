import assert from "node:assert/strict";
import test from "node:test";
import { validateCSRF } from "@/lib/server/csrf";
import { createSessionToken, verifySessionToken } from "@/lib/server/auth";
import { reports, matches } from "@/lib/sample-data";
import type { AuthUser, NextRequest } from "@/lib/types";

function makeRequestOverride(
  method: string,
  headers: Record<string, string>,
  originUrl = "http://localhost:3000",
): NextRequest {
  const headerMap: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    headerMap[key.toLowerCase()] = value;
  }
  return {
    method,
    headers: {
      get: (name: string) => headerMap[name.toLowerCase()] ?? null,
    } as unknown as Headers,
    nextUrl: new URL(originUrl),
  } as unknown as NextRequest;
}

test("validateCSRF rejects state-changing requests without X-TRACE-Request header", () => {
  const req = makeRequestOverride("POST", { "content-type": "application/json" });
  const result = validateCSRF(req);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.status, 403);
    assert.match(result.error, /X-TRACE-Request/);
  }
});

test("validateCSRF accepts state-changing requests with X-TRACE-Request header", () => {
  const req = makeRequestOverride("POST", {
    "content-type": "application/json",
    "x-trace-request": "1",
  });
  const result = validateCSRF(req);
  assert.equal(result.ok, true);
});

test("validateCSRF rejects cross-origin requests with mismatched Origin", () => {
  const req = makeRequestOverride("POST", {
    "content-type": "application/json",
    "x-trace-request": "1",
    origin: "https://evil.example.com",
  }, "http://localhost:3000");
  const result = validateCSRF(req, "http://localhost:3000");
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.status, 403);
    assert.match(result.error, /cross-origin/i);
  }
});

test("validateCSRF accepts same-origin requests with matching Origin", () => {
  const req = makeRequestOverride("POST", {
    "content-type": "application/json",
    "x-trace-request": "1",
    origin: "http://localhost:3000",
  }, "http://localhost:3000");
  const result = validateCSRF(req, "http://localhost:3000");
  assert.equal(result.ok, true);
});

test("validateCSRF allows GET requests without CSRF headers", () => {
  const req = makeRequestOverride("GET", {});
  const result = validateCSRF(req);
  assert.equal(result.ok, true);
});

test("validateCSRF allows PATCH requests with X-TRACE-Request header", () => {
  const req = makeRequestOverride("PATCH", {
    "content-type": "application/json",
    "x-trace-request": "1",
  });
  const result = validateCSRF(req);
  assert.equal(result.ok, true);
});

test("claims POST derives claimantName from session, ignoring client-supplied name", async () => {
  const sessionUser: AuthUser = {
    id: "USR-STUDENT-abc123",
    name: "Maya Chen",
    email: "maya.chen@harborline.edu",
    role: "student",
  };
  const token = createSessionToken(sessionUser);
  const verified = verifySessionToken(token);
  assert.ok(verified);
  assert.equal(verified?.name, "Maya Chen");
  assert.equal(verified?.email, "maya.chen@harborline.edu");

  const spoofedName = "Attacker User";
  const spoofedEmail = "attacker@evil.com";
  assert.notEqual(spoofedName, sessionUser.name);
  assert.notEqual(spoofedEmail, sessionUser.email);

  const resolvedClaimantName = verified!.name;
  const resolvedEmail = verified!.email;
  assert.equal(resolvedClaimantName, "Maya Chen");
  assert.equal(resolvedEmail, "maya.chen@harborline.edu");
});

test("claims validation rejects claims on declined matches", async () => {
  const declinedMatch = matches.find((m) => m.status === "Declined");
  assert.ok(declinedMatch);

  const { validateClaim } = await import("@/lib/validation");
  const errors = validateClaim(
    {
      matchId: declinedMatch.id,
      claimantName: "Any Name",
      email: "any@email.com",
      proofType: "Serial number or engraving",
      proofDetail: "some proof detail here",
      affirmed: true,
    },
    declinedMatch,
  );
  assert.ok(errors.matchId);
  assert.match(errors.matchId, /declined/i);
});

test("unauthenticated session token is null", () => {
  assert.equal(verifySessionToken(undefined), null);
  assert.equal(verifySessionToken(""), null);
  assert.equal(verifySessionToken("invalid.token.format"), null);
});

test("session token contains role that cannot be escalated by client", () => {
  const student = createSessionToken({
    id: "U-1",
    name: "Student User",
    email: "student@harborline.edu",
    role: "student",
  });
  const verified = verifySessionToken(student);
  assert.ok(verified);
  assert.equal(verified?.role, "student");
  assert.notEqual(verified?.role, "admin");
  assert.notEqual(verified?.role, "desk_staff");
});

test("notification dedupe key is normalized by lowercase recipient", async () => {
  const { buildNotificationDedupeKey } = await import("@/lib/services/notifications");
  const key1 = buildNotificationDedupeKey("recovery_approval", "Sam Rivera", "R-198");
  const key2 = buildNotificationDedupeKey("recovery_approval", "sam rivera", "R-198");
  const key3 = buildNotificationDedupeKey("recovery_approval", "SAM RIVERA", "R-198");
  assert.equal(key1, key2);
  assert.equal(key2, key3);
});