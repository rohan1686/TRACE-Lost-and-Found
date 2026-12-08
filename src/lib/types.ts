export type ReportKind = "lost" | "found";

export type ReportStatus = "Open" | "In review" | "Matched" | "Returned";

export type SupportedLocale = "en" | "hi" | "te";

export type CharacteristicCategory =
  | "scratch"
  | "crack"
  | "sticker"
  | "case"
  | "unique_mark";

export type CharacteristicConfidence = "confirmed" | "uncertain";

export type VisualCharacteristic = {
  id: string;
  category: CharacteristicCategory;
  label: string;
  detail: string;
  region?: string;
  confidence: CharacteristicConfidence;
  source: "image_analysis" | "reporter_marks";
};

export type LocalizedTextSnapshot = {
  itemName: string;
  description: string;
  marks: string;
};

export type Report = {
  id: string;
  kind: ReportKind;
  itemName: string;
  category: string;
  color: string;
  brand: string;
  location: string;
  occurredOn: string;
  reporter: string;
  status: ReportStatus;
  marks: string;
  description?: string;
  originalLanguage?: SupportedLocale;
  originalText?: LocalizedTextSnapshot;
  normalizedEnglish?: LocalizedTextSnapshot & { tokens: string[] };
  campusZoneId?: string;
  isSensitiveLocation?: boolean;
  imageId?: string;
  imageUrl?: string;
  imageCharacteristics?: VisualCharacteristic[];
  embedding?: number[];
  duplicateOfId?: string;
  possibleDuplicateIds?: string[];
  flaggedSuspicious?: boolean;
  suspiciousReason?: string;
  createdAt?: string;
};

export type MatchStatus =
  | "Needs review"
  | "Awaiting claimant"
  | "Cleared"
  | "Declined";

export type VisualTraitComparison = {
  id: string;
  category: CharacteristicCategory;
  label: string;
  lostObservation: string;
  foundObservation: string;
  status: "matched" | "uncertain" | "conflict";
  note: string;
};

export type VisualFingerprintComparison = {
  summary: string;
  analysisSource: "gemini_vision" | "structured_visual_evidence";
  traits: VisualTraitComparison[];
  uncertainCount: number;
};

export type MatchBreakdown = {
  visualSimilarity: number;
  matchingPhysicalCharacteristics: string[];
  descriptionCompatibility: number;
  locationCompatibility: number;
  timeCompatibility: number;
  conflictingCharacteristics: string[];
  uncertainFindings: string[];
  overallScore: number;
  explanation: string;
  scoreNotice: string;
};

export type MatchRecord = {
  id: string;
  lostId: string;
  foundId: string;
  alignment: number;
  status: MatchStatus;
  shared: string[];
  note: string;
  recordedAt: string;
  breakdown?: MatchBreakdown;
  visualFingerprint?: VisualFingerprintComparison;
  disputed?: boolean;
  disputeReason?: string;
};

export type DuplicateCandidate = {
  existingReportId: string;
  existingItemName: string;
  existingKind: ReportKind;
  similarityScore: number;
  visualSimilarity: number;
  descriptionSimilarity: number;
  locationMatch: number;
  timeMatch: number;
  reasons: string[];
  identityUncertain: boolean;
  recommendation: "block_duplicate" | "flag_uncertain" | "allow";
};

export type StageState = "done" | "current" | "upcoming";

export type RecoveryStage = {
  label: string;
  detail: string;
  at: string;
  state: StageState;
};

export type RecoveryCase = {
  id: string;
  matchId: string;
  itemName: string;
  claimant: string;
  current: string;
  place: string;
  window: string;
  stages: RecoveryStage[];
  qrTokenId?: string;
  handoverCompletedAt?: string;
  handoverVerifiedBy?: string;
};

export type RecoveryTokenStatus = "active" | "used" | "expired";

export type RecoveryTokenRecord = {
  tokenId: string;
  tokenHash: string;
  recoveryId: string;
  matchId: string;
  issuedAt: string;
  expiresAt: string;
  usedAt?: string;
  usedByAdmin?: string;
  status: RecoveryTokenStatus;
};

export type ActivityEntry = {
  time: string;
  actor: string;
  detail: string;
};

export type SessionReport = {
  reference: string;
  kind: ReportKind;
  itemName: string;
  category: string;
  location: string;
  occurredOn: string;
  reporterName: string;
  filedAt: string;
};

export type SessionClaim = {
  matchId: string;
  claimantName: string;
  proofType: string;
  filedAt: string;
};

export type UserRole = "student" | "desk_staff" | "admin";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

export type CampusZone = {
  id: string;
  name: string;
  shortName: string;
  buildingCode: string;
  lat: number;
  lng: number;
  xPct: number;
  yPct: number;
  aliases: string[];
};

export type CampusZoneSummary = CampusZone & {
  lostCount: number;
  foundCount: number;
  recoveredCount: number;
  sensitiveRedactedCount: number;
  hotspotLevel: "low" | "moderate" | "high";
};

export type NotificationType =
  | "potential_match"
  | "verification_request"
  | "verification_outcome"
  | "recovery_approval"
  | "handover_complete";

export type NotificationRecord = {
  id: string;
  dedupeKey: string;
  recipient: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedId: string;
  createdAt: string;
  read: boolean;
  storageBackend: "firestore" | "memory_fallback";
  fcmDispatched: boolean;
};

export type SmartSearchFilters = {
  kind?: ReportKind | "all";
  category?: string;
  color?: string;
  brand?: string;
  campusZoneId?: string;
  dateRangeDays?: number;
  keywords: string[];
  marksKeywords: string[];
  parserMode: "deterministic" | "cached" | "gemini";
  confidence: "high" | "medium" | "low";
  interpretedSummary: string;
};

export type EvaluationPair = {
  id: string;
  label: "positive" | "negative";
  lostReport: Report;
  foundReport: Report;
  notes: string;
};

export type AnalyticsSnapshot = {
  liveOperational: {
    itemsReported: number;
    lostReports: number;
    foundReports: number;
    itemsMatched: number;
    itemsRecovered: number;
    averageRecoveryHours: number | null;
    activeMatches: number;
    pendingVerifications: number;
    suspiciousReports: number;
    disputedMatches: number;
  };
  evaluationDataset: {
    datasetName: string;
    labelledPairs: number;
    positivePairs: number;
    negativePairs: number;
    truePositives: number;
    falsePositives: number;
    falseNegatives: number;
    trueNegatives: number;
    matchPrecision: number;
    falsePositiveRate: number;
    threshold: number;
  };
};
