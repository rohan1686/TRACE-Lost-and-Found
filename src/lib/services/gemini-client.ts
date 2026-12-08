import type {
  SmartSearchFilters,
  SupportedLocale,
  VisualCharacteristic,
} from "@/lib/types";

type FetchLike = typeof fetch;

const geminiCache = new Map<string, { expiresAt: number; value: unknown }>();
const CACHE_TTL_MS = 1000 * 60 * 15;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
}

function getCached<T>(key: string): T | undefined {
  const hit = geminiCache.get(key);
  if (!hit) return undefined;
  if (Date.now() > hit.expiresAt) {
    geminiCache.delete(key);
    return undefined;
  }
  return hit.value as T;
}

function setCached(key: string, value: unknown) {
  if (geminiCache.size > 200) {
    const oldest = geminiCache.keys().next().value;
    if (oldest) geminiCache.delete(oldest);
  }
  geminiCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

async function callGeminiJson<T>(
  cacheKey: string,
  parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>,
  fetchFn: FetchLike = fetch,
): Promise<T | null> {
  const cached = getCached<T>(cacheKey);
  if (cached !== undefined) return cached;

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const response = await fetchFn(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) return null;
    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    const parsed = JSON.parse(rawText) as T;
    setCached(cacheKey, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export async function parseSmartSearchWithGemini(
  query: string,
  fetchFn: FetchLike = fetch,
): Promise<Partial<SmartSearchFilters> | null> {
  const prompt = [
    "Convert this campus lost-and-found natural language search into strict JSON.",
    "Fields: kind ('lost'|'found'|'all'), category (one of Electronics, Keys & access, Bags, Apparel, IDs & cards, Eyewear, Bottles & drinkware, Books & notes, Other, or null), color (string|null), brand (string|null), campusZoneId (library-west|student-union|engineering-quad|science-c12|rec-center|kerr-hall|music-hall|college-ave|null), dateRangeDays (number|null), keywords (string[]), marksKeywords (string[]), interpretedSummary (string).",
    `Query: ${JSON.stringify(query)}`,
  ].join("\n");

  return callGeminiJson<Partial<SmartSearchFilters>>(
    `search:${query.toLowerCase().trim()}`,
    [{ text: prompt }],
    fetchFn,
  );
}

export async function analyzeItemImageWithGemini(
  imageDataUrl: string,
  itemHint: string,
  fetchFn: FetchLike = fetch,
): Promise<VisualCharacteristic[] | null> {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    imageDataUrl,
  );
  if (!match) return null;

  const [, mimeType, base64Data] = match;
  const prompt = [
    "Inspect this lost-and-found item image.",
    "ONLY report distinguishing visual characteristics actually visible in the image (scratches, cracks, stickers, case details, unique visible marks).",
    "Do NOT invent unseen details. If a mark is blurry or ambiguous, set confidence to 'uncertain'.",
    `Item context: ${JSON.stringify(itemHint)}`,
    "Return JSON array of objects: [{ category: 'scratch'|'crack'|'sticker'|'case'|'unique_mark', label: string, detail: string, region: string, confidence: 'confirmed'|'uncertain' }].",
  ].join("\n");

  const result = await callGeminiJson<
    Array<{
      category?: string;
      label?: string;
      detail?: string;
      region?: string;
      confidence?: string;
    }>
  >(
    `vision:${base64Data.slice(0, 64)}:${itemHint}`,
    [
      { text: prompt },
      { inlineData: { mimeType, data: base64Data } },
    ],
    fetchFn,
  );

  if (!Array.isArray(result)) return null;
  const validCategories = new Set(["scratch", "crack", "sticker", "case", "unique_mark"]);
  return result
    .filter((entry) => entry && typeof entry.label === "string" && entry.label.trim().length > 0)
    .slice(0, 8)
    .map((entry, idx) => ({
      id: `gem-vis-${idx + 1}`,
      category: validCategories.has(entry.category ?? "")
        ? (entry.category as VisualCharacteristic["category"])
        : "unique_mark",
      label: String(entry.label).slice(0, 60),
      detail: String(entry.detail ?? entry.label).slice(0, 140),
      region: entry.region ? String(entry.region).slice(0, 50) : undefined,
      confidence: entry.confidence === "uncertain" ? "uncertain" : "confirmed",
      source: "image_analysis",
    }));
}

export async function translateReportWithGemini(
  text: string,
  locale: SupportedLocale,
  fetchFn: FetchLike = fetch,
): Promise<string | null> {
  if (locale === "en" || !text.trim()) return null;
  const result = await callGeminiJson<{ english?: string }>(
    `tr:${locale}:${text}`,
    [
      {
        text: `Translate this ${locale === "hi" ? "Hindi" : "Telugu"} lost-and-found item note accurately into concise English without inventing details. Return JSON {"english": "..."}.\nText: ${JSON.stringify(text)}`,
      },
    ],
    fetchFn,
  );
  return typeof result?.english === "string" && result.english.trim().length > 0
    ? result.english.trim()
    : null;
}
