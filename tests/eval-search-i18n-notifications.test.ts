import assert from "node:assert/strict";
import test from "node:test";
import { matches, recoveryCases, reports } from "@/lib/sample-data";
import { createDeduplicatedNotification } from "@/lib/services/notifications";
import {
  computeAnalyticsSnapshot,
  evaluateBenchmarkDataset,
} from "@/lib/services/analytics";
import { buildLocalizedNormalization } from "@/lib/services/i18n";
import {
  clearSmartSearchCacheForTests,
  filterAndRankReports,
  parseSmartSearchLocally,
  resolveSmartSearchFilters,
} from "@/lib/services/smart-search";
import type { NotificationRecord } from "@/lib/types";

test("image-matching evaluation dataset achieves high precision with positive and negative pairs", () => {
  const evaluation = evaluateBenchmarkDataset();
  assert.equal(evaluation.summary.positivePairs, 4);
  assert.equal(evaluation.summary.negativePairs, 4);
  assert.equal(evaluation.summary.truePositives, 4);
  assert.equal(evaluation.summary.falsePositives, 0);
  assert.equal(evaluation.summary.matchPrecision, 1);
  assert.equal(evaluation.summary.falsePositiveRate, 0);
});

test("analytics clearly separates live operational metrics from evaluation dataset metrics", () => {
  const snapshot = computeAnalyticsSnapshot(reports, matches, recoveryCases);
  assert.equal(snapshot.liveOperational.itemsReported, reports.length);
  assert.ok(snapshot.liveOperational.averageRecoveryHours !== null);
  assert.equal(snapshot.evaluationDataset.labelledPairs, 8);
});

test("smart search converts natural language queries into structured filters and caches repeated searches", async () => {
  clearSmartSearchCacheForTests();
  const query = "black Apple laptop near Library West with chip";
  const parsed = parseSmartSearchLocally(query);

  assert.equal(parsed.category, "Electronics");
  assert.equal(parsed.brand, "apple");
  assert.equal(parsed.color, "black");
  assert.equal(parsed.campusZoneId, "library-west");
  assert.equal(parsed.parserMode, "deterministic");

  const first = await resolveSmartSearchFilters(query);
  assert.equal(first.parserMode, "deterministic");
  const second = await resolveSmartSearchFilters(query);
  assert.equal(second.parserMode, "cached");

  const hits = filterAndRankReports(reports, second, "student");
  assert.ok(hits.some((h) => h.report.id === "TRC-L-1842"));
  assert.ok(hits.some((h) => h.report.id === "TRC-F-0916"));
});

test("multilingual reporting preserves original Hindi/Telugu text while normalizing tokens for matching", () => {
  const hindi = buildLocalizedNormalization(
    {
      itemName: "नीली चाबियाँ",
      description: "जिम के पास नीली चाबियाँ खो गईं",
      marks: "KERR 4B",
    },
    "hi",
  );
  assert.equal(hindi.originalLanguage, "hi");
  assert.equal(hindi.originalText.itemName, "नीली चाबियाँ");
  assert.ok(hindi.normalizedEnglish.tokens.includes("blue"));
  assert.ok(hindi.normalizedEnglish.tokens.includes("keys"));

  const telugu = buildLocalizedNormalization(
    {
      itemName: "నల్ల బ్యాగ్",
      description: "లైబ్రరీ దగ్గర నల్ల బ్యాగ్ దొరికింది",
      marks: "గీత ఉంది",
    },
    "te",
  );
  assert.equal(telugu.originalLanguage, "te");
  assert.equal(telugu.originalText.itemName, "నల్ల బ్యాగ్");
  assert.ok(telugu.normalizedEnglish.tokens.includes("black"));
  assert.ok(telugu.normalizedEnglish.tokens.includes("backpack"));
});

test("notification service prevents duplicate notifications for identical event/recipient/entity", async () => {
  const list: NotificationRecord[] = [];
  const first = await createDeduplicatedNotification(list, {
    recipient: "Maya Chen",
    type: "potential_match",
    title: "Match M-441",
    message: "Potential match logged.",
    relatedId: "M-441",
  });
  const second = await createDeduplicatedNotification(list, {
    recipient: "maya chen",
    type: "potential_match",
    title: "Match M-441",
    message: "Duplicate send attempt.",
    relatedId: "M-441",
  });

  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(list.length, 1);
});
