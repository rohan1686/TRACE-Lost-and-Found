import {
  computeZoneDistanceScore,
  inferCampusZone,
} from "@/lib/services/campus-locations";
import {
  cosineSimilarity,
  getOrComputeEmbedding,
  prefilterDuplicateCandidates,
  prefilterMatchCandidates,
} from "@/lib/services/embeddings-cache";
import { normalizeTextToEnglishTokens } from "@/lib/services/i18n";
import type {
  CharacteristicCategory,
  DuplicateCandidate,
  MatchBreakdown,
  MatchRecord,
  Report,
  VisualCharacteristic,
  VisualFingerprintComparison,
  VisualTraitComparison,
} from "@/lib/types";

const SCORE_NOTICE =
  "Compatibility index (0–100 scale) computed from weighted physical, visual, spatial, and temporal signals — not a statistical probability.";

function jaccardOverlap(aTokens: string[], bTokens: string[]): number {
  if (aTokens.length === 0 || bTokens.length === 0) return 0;
  const setA = new Set(aTokens);
  const setB = new Set(bTokens);
  let shared = 0;
  for (const token of setA) {
    if (setB.has(token)) shared += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : shared / union;
}

function reportTokens(report: Report): string[] {
  if (report.normalizedEnglish?.tokens && report.normalizedEnglish.tokens.length > 0) {
    return report.normalizedEnglish.tokens;
  }
  return normalizeTextToEnglishTokens(
    `${report.itemName} ${report.description ?? ""} ${report.marks} ${report.color} ${report.brand}`,
  );
}

function computeTimeCompatibility(dateA: string, dateB: string): number {
  const tA = Date.parse(dateA);
  const tB = Date.parse(dateB);
  if (Number.isNaN(tA) || Number.isNaN(tB)) return 50;
  const diffDays = Math.abs(tA - tB) / (1000 * 60 * 60 * 24);
  if (diffDays <= 0.5) return 100;
  if (diffDays <= 1.5) return 92;
  if (diffDays <= 3.5) return 82;
  if (diffDays <= 7) return 68;
  if (diffDays <= 14) return 52;
  if (diffDays <= 30) return 35;
  return 15;
}

function computeColorMatch(colorA: string, colorB: string): {
  score: number;
  conflict: string | null;
  sharedLabel: string | null;
} {
  const aTokens = normalizeTextToEnglishTokens(colorA);
  const bTokens = normalizeTextToEnglishTokens(colorB);
  if (aTokens.length === 0 || bTokens.length === 0) {
    return { score: 50, conflict: null, sharedLabel: null };
  }
  const overlap = aTokens.filter((t) => bTokens.includes(t));
  if (overlap.length > 0) {
    return {
      score: 100,
      conflict: null,
      sharedLabel: `Matching color (${overlap.join(", ")})`,
    };
  }
  return {
    score: 12,
    conflict: `Color mismatch: ${colorA} vs ${colorB}`,
    sharedLabel: null,
  };
}

function computeBrandMatch(brandA: string, brandB: string): {
  score: number;
  conflict: string | null;
  sharedLabel: string | null;
} {
  const a = brandA.trim().toLowerCase();
  const b = brandB.trim().toLowerCase();
  if (!a || !b || a === "unmarked" || b === "unmarked") {
    return { score: 65, conflict: null, sharedLabel: null };
  }
  if (a === b || a.includes(b) || b.includes(a)) {
    return {
      score: 100,
      conflict: null,
      sharedLabel: `Matching brand (${brandA})`,
    };
  }
  return {
    score: 15,
    conflict: `Brand mismatch: ${brandA} vs ${brandB}`,
    sharedLabel: null,
  };
}

function extractSupportedTraits(report: Report): VisualCharacteristic[] {
  if (report.imageCharacteristics && report.imageCharacteristics.length > 0) {
    return report.imageCharacteristics;
  }
  // Only report marks explicitly present in the text description, marked uncertain until image-verified
  const marks = report.normalizedEnglish?.marks ?? report.marks;
  if (!marks || marks.trim().length < 3) return [];

  const lower = marks.toLowerCase();
  const traits: VisualCharacteristic[] = [];
  const rules: Array<{ re: RegExp; cat: CharacteristicCategory; label: string }> = [
    { re: /\b(scratch|scratched|scuff|chip)\b/, cat: "scratch", label: "Surface scratch or chip" },
    { re: /\b(crack|cracked|broken|split|torn)\b/, cat: "crack", label: "Crack or structural wear" },
    { re: /\b(sticker|tape|label|decal|pin)\b/, cat: "sticker", label: "Sticker or adhesive mark" },
    { re: /\b(case|sleeve|cover|folio|handle|pocket|strap)\b/, cat: "case", label: "Case or exterior accessory" },
    { re: /\b(engrav|dent|stain|stripe|loose|fob|missing)\b/, cat: "unique_mark", label: "Unique identifying mark" },
  ];

  for (const rule of rules) {
    if (rule.re.test(lower)) {
      traits.push({
        id: `${report.id}-${rule.cat}`,
        category: rule.cat,
        label: rule.label,
        detail: marks.trim(),
        confidence: "uncertain",
        source: "reporter_marks",
      });
    }
  }
  return traits;
}

export function buildVisualFingerprintComparison(
  lost: Report,
  found: Report,
): VisualFingerprintComparison {
  const lostTraits = extractSupportedTraits(lost);
  const foundTraits = extractSupportedTraits(found);

  const traits: VisualTraitComparison[] = [];
  const usedFoundIds = new Set<string>();
  const hasImageEvidence =
    Boolean(lost.imageCharacteristics?.length) || Boolean(found.imageCharacteristics?.length);

  for (const lTrait of lostTraits) {
    const lTokens = normalizeTextToEnglishTokens(`${lTrait.label} ${lTrait.detail}`);
    let bestMatch: VisualCharacteristic | undefined;
    let bestOverlap = 0;

    for (const fTrait of foundTraits) {
      if (usedFoundIds.has(fTrait.id)) continue;
      if (fTrait.category !== lTrait.category) continue;
      const fTokens = normalizeTextToEnglishTokens(`${fTrait.label} ${fTrait.detail}`);
      const overlap = jaccardOverlap(lTokens, fTokens);
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        bestMatch = fTrait;
      }
    }

    if (bestMatch && bestOverlap >= 0.25) {
      usedFoundIds.add(bestMatch.id);
      const bothConfirmed =
        lTrait.confidence === "confirmed" && bestMatch.confidence === "confirmed";
      traits.push({
        id: `${lTrait.id}::${bestMatch.id}`,
        category: lTrait.category,
        label: lTrait.label,
        lostObservation: lTrait.detail,
        foundObservation: bestMatch.detail,
        status: bothConfirmed ? "matched" : "uncertain",
        note: bothConfirmed
          ? "Supported by visual evidence on both reports."
          : "Partially supported; at least one side is marked uncertain pending closer photo inspection.",
      });
    } else if (bestMatch) {
      usedFoundIds.add(bestMatch.id);
      traits.push({
        id: `${lTrait.id}::${bestMatch.id}`,
        category: lTrait.category,
        label: lTrait.label,
        lostObservation: lTrait.detail,
        foundObservation: bestMatch.detail,
        status: "conflict",
        note: "Same trait category observed differently across the two items.",
      });
    } else {
      traits.push({
        id: `${lTrait.id}::missing`,
        category: lTrait.category,
        label: lTrait.label,
        lostObservation: lTrait.detail,
        foundObservation: "Not observed in found report evidence.",
        status: "uncertain",
        note: "Present on lost report only; marked uncertain until verified on physical item.",
      });
    }
  }

  for (const fTrait of foundTraits) {
    if (usedFoundIds.has(fTrait.id)) continue;
    traits.push({
      id: `missing::${fTrait.id}`,
      category: fTrait.category,
      label: fTrait.label,
      lostObservation: "Not mentioned in lost report.",
      foundObservation: fTrait.detail,
      status: "uncertain",
      note: "Observed on found item only; kept unconfirmed to avoid assuming unseen details.",
    });
  }

  const uncertainCount = traits.filter((t) => t.status === "uncertain").length;
  const matchedCount = traits.filter((t) => t.status === "matched").length;
  const conflictCount = traits.filter((t) => t.status === "conflict").length;

  const summary =
    traits.length === 0
      ? "No distinguishing scratches, cracks, stickers, or case details were confirmed in either submission."
      : `${matchedCount} confirmed visual match(es), ${uncertainCount} uncertain finding(s), ${conflictCount} conflict(s).`;

  return {
    summary,
    analysisSource: hasImageEvidence ? "gemini_vision" : "structured_visual_evidence",
    traits,
    uncertainCount,
  };
}

export function evaluateMatchPair(
  lost: Report,
  found: Report,
): {
  breakdown: MatchBreakdown;
  visualFingerprint: VisualFingerprintComparison;
  shared: string[];
} {
  const vecL = getOrComputeEmbedding(lost);
  const vecF = getOrComputeEmbedding(found);
  const embeddingSim = cosineSimilarity(vecL, vecF);

  const lTokens = reportTokens(lost);
  const fTokens = reportTokens(found);
  const textOverlap = jaccardOverlap(lTokens, fTokens);

  const lMarkTokens = normalizeTextToEnglishTokens(lost.normalizedEnglish?.marks ?? lost.marks);
  const fMarkTokens = normalizeTextToEnglishTokens(found.normalizedEnglish?.marks ?? found.marks);
  const markOverlap = jaccardOverlap(lMarkTokens, fMarkTokens);

  const colorResult = computeColorMatch(lost.color, found.color);
  const brandResult = computeBrandMatch(lost.brand, found.brand);
  const visualFingerprint = buildVisualFingerprintComparison(lost, found);

  const matchedTraitsCount = visualFingerprint.traits.filter((t) => t.status === "matched").length;
  const conflictTraitsCount = visualFingerprint.traits.filter((t) => t.status === "conflict").length;

  // Visual similarity blends embedding cosine, color match, and confirmed visual trait alignment
  const rawVisual =
    embeddingSim * 45 +
    (colorResult.score / 100) * 30 +
    Math.min(1, matchedTraitsCount * 0.45 + markOverlap * 0.6) * 25 -
    conflictTraitsCount * 16;
  const visualSimilarity = Math.max(0, Math.min(100, Math.round(rawVisual)));

  const categorySame = lost.category === found.category;
  const descriptionCompatibility = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        (categorySame ? 32 : 8) +
          textOverlap * 42 +
          markOverlap * 18 +
          (brandResult.score / 100) * 8,
      ),
    ),
  );

  const locationCompatibility = computeZoneDistanceScore(
    lost.location,
    found.location,
    lost.campusZoneId,
    found.campusZoneId,
  );

  const timeCompatibility = computeTimeCompatibility(lost.occurredOn, found.occurredOn);

  const matchingPhysicalCharacteristics: string[] = [];
  if (categorySame) matchingPhysicalCharacteristics.push(`Category: ${lost.category}`);
  if (colorResult.sharedLabel) matchingPhysicalCharacteristics.push(colorResult.sharedLabel);
  if (brandResult.sharedLabel) matchingPhysicalCharacteristics.push(brandResult.sharedLabel);
  for (const trait of visualFingerprint.traits) {
    if (trait.status === "matched") {
      matchingPhysicalCharacteristics.push(`${trait.label}: ${trait.lostObservation}`);
    }
  }

  const conflictingCharacteristics: string[] = [];
  if (!categorySame) {
    conflictingCharacteristics.push(`Category differs: ${lost.category} vs ${found.category}`);
  }
  if (colorResult.conflict) conflictingCharacteristics.push(colorResult.conflict);
  if (brandResult.conflict) conflictingCharacteristics.push(brandResult.conflict);
  for (const trait of visualFingerprint.traits) {
    if (trait.status === "conflict") {
      conflictingCharacteristics.push(
        `${trait.label} conflict (${trait.lostObservation} vs ${trait.foundObservation})`,
      );
    }
  }

  const uncertainFindings = visualFingerprint.traits
    .filter((t) => t.status === "uncertain")
    .map((t) => `${t.label}: ${t.note}`);

  let overallRaw =
    visualSimilarity * 0.36 +
    descriptionCompatibility * 0.34 +
    locationCompatibility * 0.16 +
    timeCompatibility * 0.14;

  // Hard conflict penalty so contradictory colors/categories cannot score artificially high
  if (!categorySame) overallRaw -= 28;
  if (colorResult.conflict) overallRaw -= 20;
  if (brandResult.conflict) overallRaw -= 15;

  const overallScore = Math.max(0, Math.min(100, Math.round(overallRaw)));

  const lostZone = inferCampusZone(lost.location).shortName;
  const foundZone = inferCampusZone(found.location).shortName;
  const explanationParts = [
    `Visual index ${visualSimilarity}/100 and description compatibility ${descriptionCompatibility}/100`,
    matchingPhysicalCharacteristics.length > 0
      ? `supported by ${matchingPhysicalCharacteristics.slice(0, 3).join("; ")}`
      : "with limited shared physical traits",
    `across ${lostZone} and ${foundZone} (location compatibility ${locationCompatibility}/100, time compatibility ${timeCompatibility}/100).`,
  ];
  if (conflictingCharacteristics.length > 0) {
    explanationParts.push(`Conflicts noted: ${conflictingCharacteristics.join("; ")}.`);
  }

  return {
    breakdown: {
      visualSimilarity,
      matchingPhysicalCharacteristics,
      descriptionCompatibility,
      locationCompatibility,
      timeCompatibility,
      conflictingCharacteristics,
      uncertainFindings,
      overallScore,
      explanation: explanationParts.join(" "),
      scoreNotice: SCORE_NOTICE,
    },
    visualFingerprint,
    shared: matchingPhysicalCharacteristics.slice(0, 5),
  };
}

export function matchPairKey(lostId: string, foundId: string): string {
  return `${lostId}::${foundId}`;
}

export function hasExistingMatchPair(
  lostId: string,
  foundId: string,
  existingMatches: MatchRecord[],
): boolean {
  const key = matchPairKey(lostId, foundId);
  return existingMatches.some((m) => matchPairKey(m.lostId, m.foundId) === key);
}

/**
 * Generates candidate matches for a newly filed report while:
 * 1. Pre-filtering before deep scoring
 * 2. Reusing cached embeddings
 * 3. Never creating duplicate match records for already-paired reports
 */
export function findCandidateMatchesForReport(
  target: Report,
  allReports: Report[],
  existingMatches: MatchRecord[],
  minScore = 58,
): Array<{
  lostId: string;
  foundId: string;
  breakdown: MatchBreakdown;
  visualFingerprint: VisualFingerprintComparison;
  shared: string[];
}> {
  const candidates = prefilterMatchCandidates(target, allReports);
  const results: Array<{
    lostId: string;
    foundId: string;
    breakdown: MatchBreakdown;
    visualFingerprint: VisualFingerprintComparison;
    shared: string[];
  }> = [];

  for (const candidate of candidates) {
    const lost = target.kind === "lost" ? target : candidate;
    const found = target.kind === "found" ? target : candidate;
    if (hasExistingMatchPair(lost.id, found.id, existingMatches)) {
      continue;
    }

    const evaluation = evaluateMatchPair(lost, found);
    if (evaluation.breakdown.overallScore >= minScore) {
      results.push({
        lostId: lost.id,
        foundId: found.id,
        ...evaluation,
      });
    }
  }

  return results.sort((a, b) => b.breakdown.overallScore - a.breakdown.overallScore);
}

/**
 * Feature 1: Duplicate Report Detection
 * Compares a new filing against existing same-kind reports using visual/embedding similarity,
 * description overlap, timestamps, and campus locations.
 * Never automatically merges reports when identity is uncertain.
 */
export function detectDuplicateReports(
  candidate: Report,
  existingReports: Report[],
): DuplicateCandidate[] {
  const pool = prefilterDuplicateCandidates(candidate, existingReports);
  const vecA = getOrComputeEmbedding(candidate);
  const tokensA = reportTokens(candidate);
  const marksA = normalizeTextToEnglishTokens(candidate.normalizedEnglish?.marks ?? candidate.marks);
  const duplicates: DuplicateCandidate[] = [];

  for (const existing of pool) {
    const vecB = getOrComputeEmbedding(existing);
    const visualSimilarity = Math.round(cosineSimilarity(vecA, vecB) * 100);
    const tokensB = reportTokens(existing);
    const descriptionSimilarity = Math.round(jaccardOverlap(tokensA, tokensB) * 100);
    const marksB = normalizeTextToEnglishTokens(existing.normalizedEnglish?.marks ?? existing.marks);
    const marksSimilarity = jaccardOverlap(marksA, marksB);
    const locationMatch = computeZoneDistanceScore(
      candidate.location,
      existing.location,
      candidate.campusZoneId,
      existing.campusZoneId,
    );
    const timeMatch = computeTimeCompatibility(candidate.occurredOn, existing.occurredOn);

    const colorCheck = computeColorMatch(candidate.color, existing.color);
    const brandCheck = computeBrandMatch(candidate.brand, existing.brand);
    const sameCategory = candidate.category === existing.category;

    let similarityScore = Math.round(
      visualSimilarity * 0.34 +
        descriptionSimilarity * 0.34 +
        locationMatch * 0.16 +
        timeMatch * 0.16,
    );
    if (!sameCategory) similarityScore -= 25;
    if (colorCheck.conflict) similarityScore -= 22;
    if (brandCheck.conflict) similarityScore -= 15;
    similarityScore = Math.max(0, Math.min(100, similarityScore));

    if (similarityScore < 58) continue;

    const reasons: string[] = [];
    if (sameCategory) reasons.push(`Same category (${existing.category})`);
    if (descriptionSimilarity >= 40) reasons.push(`Description similarity (${descriptionSimilarity}/100)`);
    if (visualSimilarity >= 65) reasons.push(`Visual/embedding similarity (${visualSimilarity}/100)`);
    if (locationMatch >= 85) reasons.push(`Same campus zone (${inferCampusZone(existing.location).shortName})`);
    if (timeMatch >= 85) reasons.push(`Same date window (${existing.occurredOn})`);

    const sameReporter =
      candidate.reporter.trim().toLowerCase() === existing.reporter.trim().toLowerCase();
    const strongMarksMatch = marksSimilarity >= 0.5 || (marksA.length === 0 && marksB.length === 0 && sameReporter);

    // Uncertain identity if reporters differ, marks diverge, or overall similarity is below near-exact threshold
    const identityUncertain =
      Boolean(colorCheck.conflict || brandCheck.conflict) ||
      !strongMarksMatch ||
      !sameReporter ||
      similarityScore < 85;

    const recommendation: DuplicateCandidate["recommendation"] =
      !identityUncertain && similarityScore >= 85
        ? "block_duplicate"
        : "flag_uncertain";

    duplicates.push({
      existingReportId: existing.id,
      existingItemName: existing.itemName,
      existingKind: existing.kind,
      similarityScore,
      visualSimilarity,
      descriptionSimilarity,
      locationMatch,
      timeMatch,
      reasons,
      identityUncertain,
      recommendation,
    });
  }

  return duplicates.sort((a, b) => b.similarityScore - a.similarityScore);
}
