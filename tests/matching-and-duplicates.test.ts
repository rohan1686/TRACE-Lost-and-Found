import assert from "node:assert/strict";
import test from "node:test";
import { matches, reports } from "@/lib/sample-data";
import {
  clearEmbeddingCacheForTests,
  getEmbeddingCacheSize,
  getOrComputeEmbedding,
  prefilterMatchCandidates,
} from "@/lib/services/embeddings-cache";
import {
  buildVisualFingerprintComparison,
  detectDuplicateReports,
  evaluateMatchPair,
  findCandidateMatchesForReport,
  hasExistingMatchPair,
} from "@/lib/services/matching-engine";
import type { Report } from "@/lib/types";

test("explainable matching produces non-probabilistic breakdown and identifies conflicts", () => {
  const lostLaptop = reports.find((r) => r.id === "TRC-L-1842")!;
  const foundLaptop = reports.find((r) => r.id === "TRC-F-0916")!;
  const strongResult = evaluateMatchPair(lostLaptop, foundLaptop);

  assert.ok(strongResult.breakdown.overallScore >= 75);
  assert.ok(strongResult.breakdown.visualSimilarity >= 70);
  assert.ok(strongResult.breakdown.locationCompatibility >= 85);
  assert.ok(strongResult.breakdown.timeCompatibility >= 90);
  assert.match(strongResult.breakdown.scoreNotice, /not a statistical probability/i);
  assert.ok(strongResult.breakdown.matchingPhysicalCharacteristics.length > 0);
  assert.equal(strongResult.breakdown.conflictingCharacteristics.length, 0);

  // Conflicting sage vs white earbud case
  const lostAirpods = reports.find((r) => r.id === "TRC-L-1806")!;
  const foundWhite = reports.find((r) => r.id === "TRC-F-0884")!;
  const weakResult = evaluateMatchPair(lostAirpods, foundWhite);

  assert.ok(weakResult.breakdown.overallScore < 55);
  assert.ok(
    weakResult.breakdown.conflictingCharacteristics.some((c) =>
      c.toLowerCase().includes("color mismatch"),
    ),
  );
});

test("visual fingerprint comparison marks single-sided or unverified traits as uncertain", () => {
  const lostLaptop = reports.find((r) => r.id === "TRC-L-1842")!;
  const foundLaptop = reports.find((r) => r.id === "TRC-F-0916")!;
  const fp = buildVisualFingerprintComparison(lostLaptop, foundLaptop);

  assert.ok(fp.traits.some((t) => t.status === "matched" && t.category === "scratch"));
  // Sticker residue on lost laptop was uncertain / absent on found laptop
  assert.ok(fp.traits.some((t) => t.status === "uncertain"));
  assert.ok(fp.uncertainCount >= 1);
});

test("embedding cache reuses vectors and pre-filtering excludes distant/opposite reports", () => {
  clearEmbeddingCacheForTests();
  const lostLaptop = { ...reports.find((r) => r.id === "TRC-L-1842")!, embedding: undefined };
  const v1 = getOrComputeEmbedding(lostLaptop);
  const sizeAfterFirst = getEmbeddingCacheSize();
  const v2 = getOrComputeEmbedding(lostLaptop);

  assert.deepEqual(v1, v2);
  assert.equal(getEmbeddingCacheSize(), sizeAfterFirst);

  const candidates = prefilterMatchCandidates(lostLaptop, reports);
  assert.ok(candidates.every((c) => c.kind === "found"));
  assert.ok(candidates.some((c) => c.id === "TRC-F-0916"));
});

test("duplicate detection blocks near-identical report by same reporter and flags uncertain duplicate without auto-merging", () => {
  const existing = reports.find((r) => r.id === "TRC-L-1842")!;

  const exactDup: Report = {
    ...existing,
    id: "TRC-L-9901",
    embedding: undefined,
  };
  const exactHits = detectDuplicateReports(exactDup, reports);
  assert.ok(exactHits.length > 0);
  assert.equal(exactHits[0].existingReportId, existing.id);
  assert.equal(exactHits[0].recommendation, "block_duplicate");
  assert.equal(exactHits[0].identityUncertain, false);

  // Different reporter + slightly ambiguous marks -> uncertain identity, never auto-merged
  const uncertainDup: Report = {
    ...existing,
    id: "TRC-L-9902",
    reporter: "Another Student",
    marks: "Small scratch near keyboard",
    imageCharacteristics: undefined,
    embedding: undefined,
  };
  const uncertainHits = detectDuplicateReports(uncertainDup, reports);
  assert.ok(uncertainHits.length > 0);
  assert.equal(uncertainHits[0].identityUncertain, true);
  assert.equal(uncertainHits[0].recommendation, "flag_uncertain");
});

test("matching engine prevents creating duplicate match records for already-paired reports", () => {
  const lostLaptop = reports.find((r) => r.id === "TRC-L-1842")!;
  assert.equal(hasExistingMatchPair("TRC-L-1842", "TRC-F-0916", matches), true);

  const newMatches = findCandidateMatchesForReport(lostLaptop, reports, matches, 50);
  assert.equal(
    newMatches.some((m) => m.lostId === "TRC-L-1842" && m.foundId === "TRC-F-0916"),
    false,
  );
});
