import { NextRequest, NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/server/auth";
import { checkRateLimit } from "@/lib/server/rate-limit";
import { getStore, sanitizeReportForViewer } from "@/lib/server/store";
import {
  filterAndRankReports,
  resolveSmartSearchFilters,
} from "@/lib/services/smart-search";
import { sanitizeText } from "@/lib/validation";

async function handleSearch(query: string, request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`search:${ip}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Search rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  const user = getSessionUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const viewerRole = user.role;
  const store = getStore();

  const cleanQuery = sanitizeText(query, 240);
  const filters = await resolveSmartSearchFilters(cleanQuery);
  const ranked = filterAndRankReports(store.reports, filters, viewerRole);

  return NextResponse.json({
    query: cleanQuery,
    filters,
    totalResults: ranked.length,
    results: ranked.map((entry) => ({
      ...entry,
      report: sanitizeReportForViewer(entry.report, viewerRole),
    })),
  });
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q") ?? "";
  return handleSearch(query, request);
}

export async function POST(request: NextRequest) {
  let body: { query?: unknown };
  try {
    body = (await request.json()) as { query?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  return handleSearch(typeof body.query === "string" ? body.query : "", request);
}
