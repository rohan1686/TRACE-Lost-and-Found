import { itemCategories } from "@/lib/constants";
import {
  CAMPUS_ZONES,
  getPublicLocationLabel,
  inferCampusZone,
} from "@/lib/services/campus-locations";
import {
  isGeminiConfigured,
  parseSmartSearchWithGemini,
} from "@/lib/services/gemini-client";
import { normalizeTextToEnglishTokens } from "@/lib/services/i18n";
import type { Report, SmartSearchFilters, UserRole } from "@/lib/types";

const searchParseCache = new Map<string, SmartSearchFilters>();

const CATEGORY_KEYWORDS: Array<{ category: (typeof itemCategories)[number]; terms: string[] }> = [
  { category: "Electronics", terms: ["laptop", "macbook", "ipad", "airpods", "earbud", "calculator", "phone", "charger", "tablet", "headphones"] },
  { category: "Keys & access", terms: ["key", "keys", "fob", "keyring", "lanyard", "badge"] },
  { category: "Bags", terms: ["backpack", "bag", "satchel", "duffel", "tote", "pouch"] },
  { category: "Apparel", terms: ["scarf", "jacket", "coat", "hoodie", "hat", "sweater", "gloves"] },
  { category: "IDs & cards", terms: ["id", "card", "wallet", "passport", "license", "student"] },
  { category: "Eyewear", terms: ["glasses", "eyeglasses", "sunglasses", "spectacles", "frames"] },
  { category: "Bottles & drinkware", terms: ["bottle", "flask", "hydro", "tumbler", "mug", "thermos"] },
  { category: "Books & notes", terms: ["notes", "notebook", "book", "textbook", "binder", "folder"] },
];

const KNOWN_COLORS = [
  "black",
  "space black",
  "navy",
  "blue",
  "silver",
  "white",
  "sage",
  "green",
  "tortoiseshell",
  "red",
  "orange",
  "gray",
  "grey",
  "brown",
];

const KNOWN_BRANDS = [
  "apple",
  "uniqlo",
  "warby parker",
  "hydro flask",
  "texas instruments",
  "giro",
  "harborline",
  "nike",
  "fossil",
];

const MARK_TERMS = [
  "scratch",
  "scratched",
  "chip",
  "crack",
  "cracked",
  "sticker",
  "dent",
  "engraved",
  "engraving",
  "frayed",
  "stain",
  "stripe",
  "tape",
  "loose",
  "paracord",
];

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "near", "from", "that", "this", "have", "lost", "found",
  "my", "in", "on", "at", "a", "an", "of", "to", "was", "is", "it", "last", "days", "day",
  "week", "today", "yesterday", "item", "looking", "please", "help", "me", "find",
]);

export function parseSmartSearchLocally(query: string): SmartSearchFilters {
  const normalized = query.trim();
  const tokens = normalizeTextToEnglishTokens(normalized);
  const lower = tokens.join(" ");

  let kind: SmartSearchFilters["kind"] = "all";
  if (/\b(found|turned in)\b/i.test(normalized) && !/\b(lost|missing)\b/i.test(normalized)) {
    kind = "found";
  } else if (/\b(lost|missing|misplaced|left)\b/i.test(normalized) && !/\bfound\b/i.test(normalized)) {
    kind = "lost";
  }

  let category: string | undefined;
  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.terms.some((term) => tokens.includes(term))) {
      category = entry.category;
      break;
    }
  }

  let color: string | undefined;
  for (const candidateColor of KNOWN_COLORS) {
    if (lower.includes(candidateColor)) {
      color = candidateColor;
      break;
    }
  }

  let brand: string | undefined;
  for (const candidateBrand of KNOWN_BRANDS) {
    if (lower.includes(candidateBrand)) {
      brand = candidateBrand;
      break;
    }
  }

  let campusZoneId: string | undefined;
  for (const zone of CAMPUS_ZONES) {
    if (zone.aliases.some((alias) => lower.includes(alias)) || lower.includes(zone.name.toLowerCase())) {
      campusZoneId = zone.id;
      break;
    }
  }

  let dateRangeDays: number | undefined;
  if (/\btoday\b/i.test(normalized)) dateRangeDays = 1;
  else if (/\byesterday\b/i.test(normalized)) dateRangeDays = 2;
  else if (/\b(this week|last week|past week|7 days)\b/i.test(normalized)) dateRangeDays = 10;
  else if (/\b(this month|last month|30 days)\b/i.test(normalized)) dateRangeDays = 31;

  const marksKeywords = tokens.filter((t) => MARK_TERMS.includes(t));
  const keywords = tokens.filter((t) => !STOP_WORDS.has(t));

  const structuredSignals = [category, color, brand, campusZoneId, dateRangeDays].filter(Boolean).length;
  const confidence: SmartSearchFilters["confidence"] =
    structuredSignals >= 2 ? "high" : structuredSignals === 1 || keywords.length >= 2 ? "medium" : "low";

  const summaryParts = [
    kind !== "all" ? `kind: ${kind}` : null,
    category ? `category: ${category}` : null,
    color ? `color: ${color}` : null,
    brand ? `brand: ${brand}` : null,
    campusZoneId ? `zone: ${campusZoneId}` : null,
    dateRangeDays ? `within ${dateRangeDays} days` : null,
  ].filter(Boolean);

  return {
    kind,
    category,
    color,
    brand,
    campusZoneId,
    dateRangeDays,
    keywords,
    marksKeywords,
    parserMode: "deterministic",
    confidence,
    interpretedSummary:
      summaryParts.length > 0
        ? summaryParts.join(" · ")
        : keywords.length > 0
          ? `keywords: ${keywords.join(", ")}`
          : "All open & historical reports",
  };
}

export async function resolveSmartSearchFilters(
  query: string,
  fetchFn?: typeof fetch,
): Promise<SmartSearchFilters> {
  const cacheKey = query.trim().toLowerCase();
  const cached = searchParseCache.get(cacheKey);
  if (cached) {
    return { ...cached, parserMode: "cached" };
  }

  const local = parseSmartSearchLocally(query);

  // Avoid calling Gemini for every search — only invoke when query is ambiguous (low confidence)
  // and Gemini is actually configured.
  if (local.confidence === "low" && query.trim().length >= 8 && isGeminiConfigured()) {
    const geminiResult = await parseSmartSearchWithGemini(query, fetchFn);
    if (geminiResult) {
      const merged: SmartSearchFilters = {
        ...local,
        kind: geminiResult.kind ?? local.kind,
        category: geminiResult.category ?? local.category,
        color: geminiResult.color ?? local.color,
        brand: geminiResult.brand ?? local.brand,
        campusZoneId: geminiResult.campusZoneId ?? local.campusZoneId,
        dateRangeDays: geminiResult.dateRangeDays ?? local.dateRangeDays,
        keywords:
          Array.isArray(geminiResult.keywords) && geminiResult.keywords.length > 0
            ? geminiResult.keywords
            : local.keywords,
        marksKeywords:
          Array.isArray(geminiResult.marksKeywords) && geminiResult.marksKeywords.length > 0
            ? geminiResult.marksKeywords
            : local.marksKeywords,
        interpretedSummary: geminiResult.interpretedSummary || local.interpretedSummary,
        parserMode: "gemini",
        confidence: "medium",
      };
      searchParseCache.set(cacheKey, merged);
      return merged;
    }
  }

  if (cacheKey.length > 0) {
    searchParseCache.set(cacheKey, local);
  }
  return local;
}

export function filterAndRankReports(
  allReports: Report[],
  filters: SmartSearchFilters,
  viewerRole: UserRole = "student",
  referenceDateISO = "2026-12-08",
): Array<{
  report: Report;
  publicLocation: string;
  relevanceScore: number;
  matchedFields: string[];
}> {
  const refTime = Date.parse(referenceDateISO);

  return allReports
    .map((report) => {
      let score = 0;
      const matchedFields: string[] = [];

      if (filters.kind && filters.kind !== "all") {
        if (report.kind !== filters.kind) return null;
        score += 10;
      }

      if (filters.category) {
        if (report.category === filters.category) {
          score += 32;
          matchedFields.push(`Category: ${report.category}`);
        } else {
          score -= 10;
        }
      }

      if (filters.color) {
        if (report.color.toLowerCase().includes(filters.color.toLowerCase())) {
          score += 24;
          matchedFields.push(`Color: ${report.color}`);
        }
      }

      if (filters.brand) {
        if (report.brand.toLowerCase().includes(filters.brand.toLowerCase())) {
          score += 22;
          matchedFields.push(`Brand: ${report.brand}`);
        }
      }

      const zoneId = report.campusZoneId ?? inferCampusZone(report.location).id;
      if (filters.campusZoneId) {
        if (zoneId === filters.campusZoneId) {
          score += 24;
          matchedFields.push(`Zone: ${inferCampusZone(report.location).shortName}`);
        } else {
          score -= 6;
        }
      }

      if (filters.dateRangeDays) {
        const t = Date.parse(report.occurredOn);
        if (!Number.isNaN(t) && !Number.isNaN(refTime)) {
          const diffDays = (refTime - t) / (1000 * 60 * 60 * 24);
          if (diffDays <= filters.dateRangeDays + 1) {
            score += 14;
            matchedFields.push(`Date: ${report.occurredOn}`);
          } else {
            return null;
          }
        }
      }

      const searchableText = [
        report.itemName,
        report.description ?? "",
        report.marks,
        report.color,
        report.brand,
        report.normalizedEnglish?.itemName ?? "",
        report.normalizedEnglish?.description ?? "",
        report.normalizedEnglish?.marks ?? "",
      ]
        .join(" ")
        .toLowerCase();

      let keywordHits = 0;
      for (const kw of filters.keywords) {
        if (searchableText.includes(kw.toLowerCase())) {
          keywordHits += 1;
        }
      }
      if (keywordHits > 0) {
        score += Math.min(40, keywordHits * 12);
        matchedFields.push(`${keywordHits} keyword match(es)`);
      }

      for (const mk of filters.marksKeywords) {
        if (report.marks.toLowerCase().includes(mk.toLowerCase())) {
          score += 15;
          matchedFields.push(`Mark: ${mk}`);
        }
      }

      if (filters.keywords.length > 0 && score < 18) {
        return null;
      }

      return {
        report,
        publicLocation: getPublicLocationLabel(report, viewerRole),
        relevanceScore: Math.max(0, Math.min(100, score)),
        matchedFields,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => b.relevanceScore - a.relevanceScore);
}

export function clearSmartSearchCacheForTests() {
  searchParseCache.clear();
}
