import assert from "node:assert/strict";
import test from "node:test";
import { matches, reports } from "@/lib/sample-data";
import {
  createSessionToken,
  requireRole,
  verifySessionToken,
} from "@/lib/server/auth";
import { checkRateLimit, clearRateLimitsForTests } from "@/lib/server/rate-limit";
import { getPublicLocationLabel } from "@/lib/services/campus-locations";
import {
  validateClaim,
  validateImageUpload,
  validateReport,
} from "@/lib/validation";

test("invalid inputs are rejected for reports, claims, and images", () => {
  const reportErrors = validateReport(
    {
      itemName: "A",
      category: "InvalidCategory",
      color: "",
      brand: "x".repeat(70),
      description: "Too short",
      marks: "",
      location: "ab",
      occurredOn: "2026-12-20",
      reporterName: "R",
      email: "not-an-email",
      phone: "123",
      language: "fr" as "en",
    },
    "2026-12-08",
  );

  assert.ok(reportErrors.itemName);
  assert.ok(reportErrors.category);
  assert.ok(reportErrors.color);
  assert.ok(reportErrors.brand);
  assert.ok(reportErrors.description);
  assert.ok(reportErrors.location);
  assert.ok(reportErrors.occurredOn);
  assert.ok(reportErrors.reporterName);
  assert.ok(reportErrors.email);
  assert.ok(reportErrors.phone);
  assert.ok(reportErrors.language);

  const declinedMatch = matches.find((m) => m.status === "Declined");
  const claimErrors = validateClaim(
    {
      matchId: declinedMatch?.id ?? "M-421",
      claimantName: "A",
      email: "bad",
      proofType: "Unknown",
      proofDetail: "short",
      affirmed: false,
    },
    declinedMatch,
  );
  assert.ok(claimErrors.matchId);
  assert.ok(claimErrors.claimantName);
  assert.ok(claimErrors.email);
  assert.ok(claimErrors.proofType);
  assert.ok(claimErrors.proofDetail);
  assert.ok(claimErrors.affirmed);

  const badImage = validateImageUpload("data:text/html;base64,PGh0bWw+");
  assert.equal(badImage.valid, false);
});

test("RBAC enforces signed session tokens and blocks unauthorized roles", () => {
  const adminToken = createSessionToken({
    id: "ADM-1",
    name: "Admin User",
    email: "admin@harborline.edu",
    role: "admin",
  });
  const verified = verifySessionToken(adminToken);
  assert.equal(verified?.role, "admin");

  // Tampered token fails verification
  const tampered = `${adminToken.slice(0, -4)}XXXX`;
  assert.equal(verifySessionToken(tampered), null);

  assert.equal(requireRole(null, ["admin"]).ok, false);
  const studentForbidden = requireRole(
    { id: "S-1", name: "Student", email: "s@harborline.edu", role: "student" },
    ["admin", "desk_staff"],
  );
  assert.equal(studentForbidden.ok, false);
  if (!studentForbidden.ok) {
    assert.equal(studentForbidden.status, 403);
  }
});

test("sensitive locations are redacted for public viewers and visible to authorized staff", () => {
  const foundLaptop = reports.find((r) => r.id === "TRC-F-0916")!;
  const publicLoc = getPublicLocationLabel(foundLaptop, "student");
  const staffLoc = getPublicLocationLabel(foundLaptop, "admin");

  assert.doesNotMatch(publicLoc, /carrel 3B/i);
  assert.match(publicLoc, /withheld for security/i);
  assert.match(staffLoc, /carrel 3B/i);
});

test("rate limiter blocks bursts exceeding configured threshold", () => {
  clearRateLimitsForTests();
  for (let i = 0; i < 3; i += 1) {
    assert.equal(checkRateLimit("test:ip", 3, 60_000, 1000).allowed, true);
  }
  const blocked = checkRateLimit("test:ip", 3, 60_000, 1000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
});
