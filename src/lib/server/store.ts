import {
  activity as seedActivity,
  matches as seedMatches,
  recoveryCases as seedRecoveries,
  reports as seedReports,
} from "@/lib/sample-data";
import { getOrComputeEmbedding } from "@/lib/services/embeddings-cache";
import {
  getPublicLocationLabel,
  inferCampusZone,
  isSensitiveReport,
} from "@/lib/services/campus-locations";
import { buildLocalizedNormalization } from "@/lib/services/i18n";
import { evaluateMatchPair } from "@/lib/services/matching-engine";
import { createDeduplicatedNotification } from "@/lib/services/notifications";
import type {
  ActivityEntry,
  MatchRecord,
  NotificationRecord,
  RecoveryCase,
  RecoveryTokenRecord,
  Report,
  SessionClaim,
  UserRole,
} from "@/lib/types";

export type ProtectedImageEntry = {
  id: string;
  reportId: string;
  dataUrl: string;
  mimeType: string;
  uploaderEmail?: string;
  isSensitive: boolean;
  createdAt: string;
};

export type VerificationClaimRecord = SessionClaim & {
  id: string;
  email: string;
  proofDetail: string;
  status: "pending" | "approved" | "rejected";
  reviewedBy?: string;
  reviewedAt?: string;
};

type TraceStoreState = {
  reports: Report[];
  matches: MatchRecord[];
  recoveryCases: RecoveryCase[];
  activity: ActivityEntry[];
  claims: VerificationClaimRecord[];
  qrTokens: RecoveryTokenRecord[];
  notifications: NotificationRecord[];
  images: Map<string, ProtectedImageEntry>;
};

const globalForStore = globalThis as unknown as { __traceStore?: TraceStoreState };

function buildInitialState(): TraceStoreState {
  const reports: Report[] = seedReports.map((r) => {
    const locNorm = buildLocalizedNormalization(
      {
        itemName: r.itemName,
        description: r.description ?? r.marks,
        marks: r.marks,
      },
      r.originalLanguage ?? "en",
    );
    const enriched: Report = {
      ...r,
      campusZoneId: r.campusZoneId ?? inferCampusZone(r.location).id,
      isSensitiveLocation: isSensitiveReport(r),
      ...locNorm,
    };
    enriched.embedding = getOrComputeEmbedding(enriched);
    return enriched;
  });

  const reportMap = new Map(reports.map((r) => [r.id, r]));

  const matches: MatchRecord[] = seedMatches.map((m) => {
    const lost = reportMap.get(m.lostId);
    const found = reportMap.get(m.foundId);
    if (!lost || !found) return { ...m };
    const evalResult = evaluateMatchPair(lost, found);
    return {
      ...m,
      breakdown: evalResult.breakdown,
      visualFingerprint: evalResult.visualFingerprint,
    };
  });

  const notifications: NotificationRecord[] = [
    {
      id: "NTF-SEED-1",
      dedupeKey: "recovery_approval::sam rivera::R-198",
      recipient: "Sam Rivera",
      type: "recovery_approval",
      title: "Recovery approved for M-432",
      message: "Ownership verified for Residence keys on a blue fob. Ready for QR pickup at Kerr Hall lobby.",
      relatedId: "R-198",
      createdAt: "2026-12-08T10:40:00.000Z",
      read: false,
      storageBackend: "memory_fallback",
      fcmDispatched: false,
    },
    {
      id: "NTF-SEED-2",
      dedupeKey: "verification_request::maya chen::M-441",
      recipient: "Maya Chen",
      type: "verification_request",
      title: "Verification requested for 14-inch MacBook Pro",
      message: "A matching space-black MacBook Pro was logged at Library West. Submit serial/ownership proof to verify.",
      relatedId: "M-441",
      createdAt: "2026-12-08T09:55:00.000Z",
      read: false,
      storageBackend: "memory_fallback",
      fcmDispatched: false,
    },
  ];

  return {
    reports,
    matches,
    recoveryCases: seedRecoveries.map((rc) => ({
      ...rc,
      stages: rc.stages.map((s) => ({ ...s })),
    })),
    activity: [...seedActivity],
    claims: [],
    qrTokens: [],
    notifications,
    images: new Map(),
  };
}

export function getStore(): TraceStoreState {
  if (!globalForStore.__traceStore) {
    globalForStore.__traceStore = buildInitialState();
  }
  return globalForStore.__traceStore;
}

export function resetStoreForTests() {
  globalForStore.__traceStore = buildInitialState();
}

export function sanitizeReportForViewer(report: Report, viewerRole: UserRole = "student"): Report {
  const safeLocation = getPublicLocationLabel(report, viewerRole);
  if (viewerRole === "admin" || viewerRole === "desk_staff") {
    return { ...report, location: safeLocation };
  }
  return {
    ...report,
    location: safeLocation,
    // Keep reporter first/display name only; never leak internal flags to students
    flaggedSuspicious: undefined,
    suspiciousReason: undefined,
  };
}

export async function recordNotification(
  input: Parameters<typeof createDeduplicatedNotification>[1],
) {
  const store = getStore();
  return createDeduplicatedNotification(store.notifications, input);
}
