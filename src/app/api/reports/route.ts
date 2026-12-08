import { NextRequest, NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/server/auth";
import { validateCSRF } from "@/lib/server/csrf";
import { checkRateLimit } from "@/lib/server/rate-limit";
import {
  getStore,
  recordNotification,
  sanitizeReportForViewer,
} from "@/lib/server/store";
import {
  getCampusZoneById,
  inferCampusZone,
  isSensitiveReport,
} from "@/lib/services/campus-locations";
import { getOrComputeEmbedding } from "@/lib/services/embeddings-cache";
import {
  analyzeItemImageWithGemini,
  isGeminiConfigured,
  translateReportWithGemini,
} from "@/lib/services/gemini-client";
import { buildLocalizedNormalization } from "@/lib/services/i18n";
import {
  detectDuplicateReports,
  findCandidateMatchesForReport,
  hasExistingMatchPair,
} from "@/lib/services/matching-engine";
import {
  isSupportedLocale,
  sanitizeText,
  todayISO,
  validateImageUpload,
  validateReport,
} from "@/lib/validation";
import type { MatchRecord, Report, SupportedLocale } from "@/lib/types";

export async function GET(request: NextRequest) {
  const user = getSessionUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const viewerRole = user.role;
  const store = getStore();
  const kindParam = request.nextUrl.searchParams.get("kind");

  const filtered = store.reports
    .filter((r) => (kindParam === "lost" || kindParam === "found" ? r.kind === kindParam : true))
    .map((r) => sanitizeReportForViewer(r, viewerRole));

  return NextResponse.json({
    reports: filtered,
    viewerRole,
  });
}

export async function POST(request: NextRequest) {
  const csrf = validateCSRF(request);
  if (!csrf.ok) {
    return NextResponse.json({ error: csrf.error }, { status: csrf.status });
  }

  const user = getSessionUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required to file a report." }, { status: 401 });
  }
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`reports:post:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before submitting another report." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const kind = body.kind === "found" ? "found" : body.kind === "lost" ? "lost" : null;
  if (!kind) {
    return NextResponse.json({ error: "Report kind must be 'lost' or 'found'." }, { status: 400 });
  }

  const locale: SupportedLocale = isSupportedLocale(body.language) ? body.language : "en";
  const values = {
    itemName: sanitizeText(body.itemName, 80),
    category: sanitizeText(body.category, 60),
    color: sanitizeText(body.color, 60),
    brand: sanitizeText(body.brand, 60),
    description: sanitizeText(body.description, 600),
    marks: sanitizeText(body.marks, 240),
    location: sanitizeText(body.location, 120),
    occurredOn: sanitizeText(body.occurredOn, 20),
    reporterName: sanitizeText(body.reporterName, 80),
    email: sanitizeText(body.email, 120),
    phone: sanitizeText(body.phone, 30),
    language: locale,
    campusZoneId: sanitizeText(body.campusZoneId, 40) || undefined,
  };

  const errors = validateReport(values, todayISO());
  const imageValidation = validateImageUpload(body.imageDataUrl);
  if (!imageValidation.valid) {
    return NextResponse.json(
      { error: imageValidation.error, fieldErrors: { ...errors, imageDataUrl: imageValidation.error } },
      { status: 400 },
    );
  }
  if (Object.keys(errors).length > 0) {
    return NextResponse.json(
      { error: "Please correct the highlighted form fields.", fieldErrors: errors },
      { status: 400 },
    );
  }

  const store = getStore();
  const zone =
    getCampusZoneById(values.campusZoneId) ?? inferCampusZone(values.location);

  let localized = buildLocalizedNormalization(
    {
      itemName: values.itemName,
      description: values.description,
      marks: values.marks,
    },
    locale,
  );

  // Enhance multilingual normalization with Gemini only when non-English AND Gemini is configured
  if (locale !== "en" && isGeminiConfigured()) {
    const translatedDesc = await translateReportWithGemini(
      `${values.itemName}. ${values.description}. ${values.marks}`,
      locale,
    );
    if (translatedDesc) {
      localized = {
        ...localized,
        normalizedEnglish: {
          ...localized.normalizedEnglish,
          description: `${localized.normalizedEnglish.description} (${translatedDesc})`,
        },
      };
    }
  }

  const reportId = `TRC-${kind === "lost" ? "L" : "F"}-${Math.floor(1900 + Math.random() * 8000)}`;
  const isSensitive = isSensitiveReport({
    category: values.category,
    isSensitiveLocation: false,
  });

  let imageId: string | undefined;
  let imageCharacteristics = undefined;

  if (typeof body.imageDataUrl === "string" && body.imageDataUrl.startsWith("data:image/")) {
    imageId = `IMG-${reportId}`;
    const mimeMatch = /^data:(image\/[a-zA-Z0-9+.-]+);base64,/.exec(body.imageDataUrl);
    store.images.set(imageId, {
      id: imageId,
      reportId,
      dataUrl: body.imageDataUrl,
      mimeType: mimeMatch?.[1] ?? "image/png",
      uploaderEmail: values.email.toLowerCase(),
      isSensitive,
      createdAt: new Date().toISOString(),
    });

    if (isGeminiConfigured()) {
      imageCharacteristics =
        (await analyzeItemImageWithGemini(
          body.imageDataUrl,
          `${values.itemName} (${values.color} ${values.brand})`,
        )) ?? undefined;
    }
  }

  const candidateReport: Report = {
    id: reportId,
    kind,
    itemName: values.itemName,
    category: values.category,
    color: values.color,
    brand: values.brand || "Unmarked",
    location: values.location,
    campusZoneId: zone.id,
    isSensitiveLocation: isSensitive,
    occurredOn: values.occurredOn,
    reporter: values.reporterName,
    status: "Open",
    marks: values.marks,
    description: values.description,
    ...localized,
    imageId,
    imageUrl: imageId ? `/api/images/${imageId}` : undefined,
    imageCharacteristics,
    createdAt: new Date().toISOString(),
  };

  candidateReport.embedding = getOrComputeEmbedding(candidateReport);

  // Feature 1: Duplicate Report Detection before committing
  const duplicates = detectDuplicateReports(candidateReport, store.reports);
  const confirmUncertain = body.confirmDespiteDuplicate === true;
  const highConfidenceDuplicate = duplicates.find(
    (d) => d.recommendation === "block_duplicate",
  );

  if (highConfidenceDuplicate && !confirmUncertain) {
    return NextResponse.json(
      {
        status: "duplicate_detected",
        error: `A near-identical ${kind} report (${highConfidenceDuplicate.existingReportId}) already exists.`,
        duplicates,
        autoMerged: false,
      },
      { status: 409 },
    );
  }

  if (duplicates.length > 0) {
    // Do NOT auto-merge when identity is uncertain — record possibleDuplicateIds for desk review
    candidateReport.possibleDuplicateIds = duplicates.map((d) => d.existingReportId);
  }

  store.reports.unshift(candidateReport);

  // Run pre-filtered explainable AI matching against opposite kind without creating duplicate pairs
  const candidateMatches = findCandidateMatchesForReport(
    candidateReport,
    store.reports,
    store.matches,
    62,
  );

  const createdMatches: MatchRecord[] = [];
  for (const cm of candidateMatches.slice(0, 3)) {
    if (hasExistingMatchPair(cm.lostId, cm.foundId, store.matches)) continue;
    const matchId = `M-${Math.floor(450 + Math.random() * 500)}`;
    const record: MatchRecord = {
      id: matchId,
      lostId: cm.lostId,
      foundId: cm.foundId,
      alignment: cm.breakdown.overallScore,
      status: "Needs review",
      shared: cm.shared,
      note: cm.breakdown.explanation,
      recordedAt: new Date().toISOString().slice(0, 16).replace("T", " · "),
      breakdown: cm.breakdown,
      visualFingerprint: cm.visualFingerprint,
    };
    store.matches.unshift(record);
    createdMatches.push(record);

    const lostReport = store.reports.find((r) => r.id === cm.lostId);
    if (lostReport) {
      await recordNotification({
        recipient: lostReport.reporter,
        type: "potential_match",
        title: `Potential match ${matchId} found`,
        message: `${candidateReport.itemName} logged in ${zone.shortName} aligned at ${cm.breakdown.overallScore}/100.`,
        relatedId: matchId,
      });
    }
  }

  store.activity.unshift({
    time: new Date().toTimeString().slice(0, 5),
    actor: "Intake agent",
    detail: `Filed ${kind} report ${candidateReport.id} (${candidateReport.itemName}) in ${zone.shortName}. ${createdMatches.length} candidate match(es) recorded.`,
  });

  return NextResponse.json(
    {
      status: "created",
      report: sanitizeReportForViewer(candidateReport, user?.role ?? "student"),
      duplicates,
      createdMatches,
      autoMerged: false,
    },
    { status: 201 },
  );
}
