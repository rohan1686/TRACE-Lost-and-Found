import { labelledEvaluationDataset } from "@/lib/eval-dataset";
import { evaluateMatchPair } from "@/lib/services/matching-engine";
import type {
  AnalyticsSnapshot,
  MatchRecord,
  RecoveryCase,
  Report,
} from "@/lib/types";

const EVALUATION_THRESHOLD = 65;

const MONTH_INDEX: Record<string, number> = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};

function parseDisplayStamp(stamp: string): number | null {
  if (!stamp) return null;
  const iso = Date.parse(stamp);
  if (!Number.isNaN(iso)) return iso;

  const match = /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})\s*·\s*(\d{2}):(\d{2})$/.exec(
    stamp.trim(),
  );
  if (!match) return null;
  const month = MONTH_INDEX[match[2]];
  if (month === undefined) return null;
  return Date.UTC(
    Number(match[3]),
    month,
    Number(match[1]),
    Number(match[4]),
    Number(match[5]),
  );
}

export function computeAverageRecoveryHours(recoveryCases: RecoveryCase[]): number | null {
  const durations: number[] = [];
  for (const rc of recoveryCases) {
    if (rc.current !== "Returned") continue;
    const filed = parseDisplayStamp(rc.stages[0]?.at ?? "");
    const returned =
      parseDisplayStamp(rc.handoverCompletedAt ?? "") ??
      parseDisplayStamp(rc.stages[rc.stages.length - 1]?.at ?? "");
    if (filed !== null && returned !== null && returned >= filed) {
      durations.push((returned - filed) / (1000 * 60 * 60));
    }
  }
  if (durations.length === 0) return null;
  const avg = durations.reduce((sum, h) => sum + h, 0) / durations.length;
  return Number(avg.toFixed(1));
}

export function evaluateBenchmarkDataset(threshold = EVALUATION_THRESHOLD) {
  let truePositives = 0;
  let falsePositives = 0;
  let falseNegatives = 0;
  let trueNegatives = 0;

  const pairDetails = labelledEvaluationDataset.map((pair) => {
    const result = evaluateMatchPair(pair.lostReport, pair.foundReport);
    const predictedPositive = result.breakdown.overallScore >= threshold;

    if (pair.label === "positive" && predictedPositive) truePositives += 1;
    else if (pair.label === "positive" && !predictedPositive) falseNegatives += 1;
    else if (pair.label === "negative" && predictedPositive) falsePositives += 1;
    else trueNegatives += 1;

    return {
      id: pair.id,
      label: pair.label,
      predictedPositive,
      overallScore: result.breakdown.overallScore,
      visualSimilarity: result.breakdown.visualSimilarity,
      conflicts: result.breakdown.conflictingCharacteristics,
      notes: pair.notes,
    };
  });

  const predictedPositives = truePositives + falsePositives;
  const actualNegatives = falsePositives + trueNegatives;
  const matchPrecision =
    predictedPositives === 0 ? 0 : Number((truePositives / predictedPositives).toFixed(3));
  const falsePositiveRate =
    actualNegatives === 0 ? 0 : Number((falsePositives / actualNegatives).toFixed(3));

  return {
    summary: {
      datasetName: "TRACE Labelled Image & Attribute Benchmark (v1)",
      labelledPairs: labelledEvaluationDataset.length,
      positivePairs: labelledEvaluationDataset.filter((p) => p.label === "positive").length,
      negativePairs: labelledEvaluationDataset.filter((p) => p.label === "negative").length,
      truePositives,
      falsePositives,
      falseNegatives,
      trueNegatives,
      matchPrecision,
      falsePositiveRate,
      threshold,
    },
    pairDetails,
  };
}

export function computeAnalyticsSnapshot(
  allReports: Report[],
  allMatches: MatchRecord[],
  allRecoveries: RecoveryCase[],
): AnalyticsSnapshot {
  const evalResult = evaluateBenchmarkDataset();

  return {
    liveOperational: {
      itemsReported: allReports.length,
      lostReports: allReports.filter((r) => r.kind === "lost").length,
      foundReports: allReports.filter((r) => r.kind === "found").length,
      itemsMatched: allMatches.filter((m) => m.status !== "Declined").length,
      itemsRecovered: allRecoveries.filter((r) => r.current === "Returned").length,
      averageRecoveryHours: computeAverageRecoveryHours(allRecoveries),
      activeMatches: allMatches.filter(
        (m) => m.status === "Needs review" || m.status === "Awaiting claimant",
      ).length,
      pendingVerifications: allMatches.filter((m) => m.status === "Awaiting claimant").length,
      suspiciousReports: allReports.filter((r) => Boolean(r.flaggedSuspicious)).length,
      disputedMatches: allMatches.filter((m) => Boolean(m.disputed)).length,
    },
    evaluationDataset: evalResult.summary,
  };
}
