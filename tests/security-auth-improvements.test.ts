import assert from "node:assert/strict";
import test from "node:test";
import { reports } from "@/lib/sample-data";
import { buildVisualFingerprintComparison } from "@/lib/services/matching-engine";
import type { Report } from "@/lib/types";

test("visual fingerprint reports gemini_vision when image evidence exists on both reports", () => {
  const lostLaptop = reports.find((r) => r.id === "TRC-L-1842")!;
  const foundLaptop = reports.find((r) => r.id === "TRC-F-0916")!;
  const fp = buildVisualFingerprintComparison(lostLaptop, foundLaptop);

  // Both reports have imageCharacteristics, so analysisSource should reflect gemini vision
  assert.equal(fp.analysisSource, "gemini_vision");
});

test("visual fingerprint reports structured_visual_evidence when no image evidence exists", () => {
  const lostWithImage: Report = {
    ...reports.find((r) => r.id === "TRC-L-1850")!,
    imageCharacteristics: undefined,
  };
  const foundWithImage: Report = {
    ...reports.find((r) => r.id === "TRC-F-0920")!,
    imageCharacteristics: undefined,
  };
  const fp = buildVisualFingerprintComparison(lostWithImage, foundWithImage);

  assert.equal(fp.analysisSource, "structured_visual_evidence");
});

test("visual fingerprint traits preserve uncertainty for single-sided image traits", () => {
  const lostLaptop = reports.find((r) => r.id === "TRC-L-1842")!;
  const foundLaptop = reports.find((r) => r.id === "TRC-F-0916")!;
  const fp = buildVisualFingerprintComparison(lostLaptop, foundLaptop);

  // Sticker residue is on lost laptop (uncertain) but not on found laptop -> uncertain finding
  const stickerTrait = fp.traits.find(
    (t) => t.category === "sticker" || t.label.toLowerCase().includes("sticker"),
  );
  assert.ok(stickerTrait);
  assert.equal(stickerTrait?.status, "uncertain");
  assert.ok(fp.uncertainCount >= 1);
});

test("session token verification rejects missing or malformed tokens", () => {
  import("@/lib/server/auth").then((mod) => {
    const { verifySessionToken, createSessionToken } = mod;

    assert.equal(verifySessionToken(undefined), null);
    assert.equal(verifySessionToken(""), null);
    assert.equal(verifySessionToken("not-a-token"), null);
    assert.equal(verifySessionToken("abc.def"), null);

    // Valid token works
    const user = { id: "U-1", name: "Test User", email: "test@harborline.edu", role: "student" as const };
    const token = createSessionToken(user);
    const verified = verifySessionToken(token);
    assert.ok(verified);
    assert.equal(verified?.role, "student");

    // Tampered signature fails
    const parts = token.split(".");
    const tampered = `${parts[0]}.XXXXX`;
    assert.equal(verifySessionToken(tampered), null);
  });
});