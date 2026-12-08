import { normalizeTextToEnglishTokens } from "@/lib/services/i18n";
import { inferCampusZone } from "@/lib/services/campus-locations";
import type { Report } from "@/lib/types";

const EMBEDDING_DIM = 48;

/**
 * In-memory embedding cache keyed by report ID + content fingerprint
 * so repeated candidate comparisons reuse precomputed embeddings without recomputation.
 */
const embeddingCache = new Map<string, { fingerprint: string; vector: number[] }>();

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function contentFingerprint(report: Report): string {
  return [
    report.itemName,
    report.category,
    report.color,
    report.brand,
    report.marks,
    report.description ?? "",
    report.location,
  ].join("|");
}

function addWeightedToken(vec: number[], token: string, weight: number) {
  const bucket = hashString(token) % EMBEDDING_DIM;
  const sign = (hashString(`s:${token}`) & 1) === 0 ? 1 : -1;
  vec[bucket] += sign * weight;

  if (token.length >= 4) {
    for (let i = 0; i <= token.length - 3; i += 1) {
      const tri = token.slice(i, i + 3);
      const triBucket = hashString(`tri:${tri}`) % EMBEDDING_DIM;
      vec[triBucket] += weight * 0.35;
    }
  }
}

export function computeDeterministicEmbedding(report: Report): number[] {
  const vec = new Array<number>(EMBEDDING_DIM).fill(0);
  const zone = inferCampusZone(report.location);

  const normalizedTokens =
    report.normalizedEnglish?.tokens ??
    normalizeTextToEnglishTokens(
      `${report.itemName} ${report.description ?? ""} ${report.marks} ${report.color} ${report.brand}`,
    );

  for (const token of normalizedTokens) {
    addWeightedToken(vec, token, 1.0);
  }

  for (const token of normalizeTextToEnglishTokens(report.color)) {
    addWeightedToken(vec, `color:${token}`, 1.6);
  }

  if (report.brand && report.brand.toLowerCase() !== "unmarked") {
    for (const token of normalizeTextToEnglishTokens(report.brand)) {
      addWeightedToken(vec, `brand:${token}`, 1.5);
    }
  }

  addWeightedToken(vec, `cat:${report.category.toLowerCase()}`, 2.2);
  addWeightedToken(vec, `zone:${zone.id}`, 0.9);

  if (report.imageCharacteristics) {
    for (const trait of report.imageCharacteristics) {
      addWeightedToken(vec, `trait:${trait.category}`, 1.2);
      for (const t of normalizeTextToEnglishTokens(trait.label)) {
        addWeightedToken(vec, `traitlbl:${t}`, 1.1);
      }
    }
  }

  const norm = Math.hypot(...vec);
  if (norm === 0) return vec;
  return vec.map((v) => Number((v / norm).toFixed(5)));
}

export function getOrComputeEmbedding(report: Report): number[] {
  if (report.embedding && report.embedding.length > 0) {
    return report.embedding;
  }
  const fp = contentFingerprint(report);
  const cached = embeddingCache.get(report.id);
  if (cached && cached.fingerprint === fp) {
    return cached.vector;
  }
  const vector = computeDeterministicEmbedding(report);
  embeddingCache.set(report.id, { fingerprint: fp, vector });
  return vector;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return Math.max(0, Math.min(1, (dot / denom + 1) / 2 * 0.4 + Math.max(0, dot / denom) * 0.6));
}

export function clearEmbeddingCacheForTests() {
  embeddingCache.clear();
}

export function getEmbeddingCacheSize() {
  return embeddingCache.size;
}

/**
 * Fast candidate pre-filtering before running deep scoring or external AI calls.
 * Eliminates mismatched report kinds, far-apart dates (> 90 days), and completely unrelated categories
 * unless there is strong lexical/embedding overlap.
 */
export function prefilterMatchCandidates(
  target: Report,
  pool: Report[],
  maxCandidates = 12,
): Report[] {
  const oppositeKind = target.kind === "lost" ? "found" : "lost";
  const targetVec = getOrComputeEmbedding(target);
  const targetTime = Date.parse(target.occurredOn);

  return pool
    .filter((candidate) => {
      if (candidate.id === target.id) return false;
      if (candidate.kind !== oppositeKind) return false;
      if (candidate.duplicateOfId) return false;

      const candidateTime = Date.parse(candidate.occurredOn);
      if (!Number.isNaN(targetTime) && !Number.isNaN(candidateTime)) {
        const diffDays = Math.abs(targetTime - candidateTime) / (1000 * 60 * 60 * 24);
        if (diffDays > 90) return false;
      }

      if (candidate.category === target.category) return true;
      const sim = cosineSimilarity(targetVec, getOrComputeEmbedding(candidate));
      return sim >= 0.48;
    })
    .sort((a, b) => {
      const simA = cosineSimilarity(targetVec, getOrComputeEmbedding(a));
      const simB = cosineSimilarity(targetVec, getOrComputeEmbedding(b));
      return simB - simA;
    })
    .slice(0, maxCandidates);
}

export function prefilterDuplicateCandidates(
  target: Report,
  pool: Report[],
  maxCandidates = 8,
): Report[] {
  const targetVec = getOrComputeEmbedding(target);
  const targetTime = Date.parse(target.occurredOn);

  return pool
    .filter((candidate) => {
      if (candidate.id === target.id) return false;
      if (candidate.kind !== target.kind) return false;

      const candidateTime = Date.parse(candidate.occurredOn);
      if (!Number.isNaN(targetTime) && !Number.isNaN(candidateTime)) {
        const diffDays = Math.abs(targetTime - candidateTime) / (1000 * 60 * 60 * 24);
        if (diffDays > 30) return false;
      }

      return candidate.category === target.category || cosineSimilarity(targetVec, getOrComputeEmbedding(candidate)) >= 0.52;
    })
    .slice(0, maxCandidates);
}
