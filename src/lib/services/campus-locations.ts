import { sensitiveCategories } from "@/lib/constants";
import type {
  CampusZone,
  CampusZoneSummary,
  RecoveryCase,
  Report,
  UserRole,
} from "@/lib/types";

export const CAMPUS_ZONES: CampusZone[] = [
  {
    id: "library-west",
    name: "Library West",
    shortName: "Library W",
    buildingCode: "LW",
    lat: 37.8722,
    lng: -122.2595,
    xPct: 24,
    yPct: 30,
    aliases: ["library", "library west", "carrel", "lw-", "pustakalaya"],
  },
  {
    id: "student-union",
    name: "Student Union & Food Court",
    shortName: "Union",
    buildingCode: "SU",
    lat: 37.8698,
    lng: -122.2598,
    xPct: 48,
    yPct: 48,
    aliases: ["union", "food court", "union steps", "lost-property bin"],
  },
  {
    id: "engineering-quad",
    name: "Engineering Atrium & Labs",
    shortName: "Eng Atrium",
    buildingCode: "ENG",
    lat: 37.8742,
    lng: -122.2582,
    xPct: 74,
    yPct: 24,
    aliases: ["engineering", "atrium", "chemistry lab", "lab b"],
  },
  {
    id: "science-c12",
    name: "Lecture Hall C12 Wing",
    shortName: "Hall C12",
    buildingCode: "C12",
    lat: 37.8728,
    lng: -122.2569,
    xPct: 68,
    yPct: 46,
    aliases: ["c12", "lecture hall", "row d"],
  },
  {
    id: "rec-center",
    name: "Recreation Center & Gym",
    shortName: "Rec Center",
    buildingCode: "REC",
    lat: 37.8689,
    lng: -122.2624,
    xPct: 22,
    yPct: 68,
    aliases: ["recreation", "gym", "locker", "bike rack", "foyer"],
  },
  {
    id: "kerr-hall",
    name: "Kerr Hall & Central Desk",
    shortName: "Kerr Hall",
    buildingCode: "KERR",
    lat: 37.8712,
    lng: -122.2554,
    xPct: 54,
    yPct: 72,
    aliases: ["kerr", "quad fountain", "campus desk", "lobby"],
  },
  {
    id: "music-hall",
    name: "Music Building",
    shortName: "Music Hall",
    buildingCode: "MUS",
    lat: 37.8703,
    lng: -122.2542,
    xPct: 80,
    yPct: 66,
    aliases: ["music", "practice room"],
  },
  {
    id: "college-ave",
    name: "College Avenue Transit",
    shortName: "College Ave",
    buildingCode: "BUS",
    lat: 37.8682,
    lng: -122.2535,
    xPct: 84,
    yPct: 84,
    aliases: ["college avenue", "bus stop", "transit"],
  },
];

export function inferCampusZone(locationText: string): CampusZone {
  const normalized = locationText.toLowerCase();
  for (const zone of CAMPUS_ZONES) {
    if (
      zone.id === normalized ||
      zone.name.toLowerCase() === normalized ||
      zone.aliases.some((alias) => normalized.includes(alias))
    ) {
      return zone;
    }
  }
  return CAMPUS_ZONES[1]; // Student Union central campus fallback
}

export function getCampusZoneById(zoneId: string | undefined): CampusZone | undefined {
  if (!zoneId) return undefined;
  return CAMPUS_ZONES.find((zone) => zone.id === zoneId);
}

export function isSensitiveReport(report: Pick<Report, "category" | "isSensitiveLocation">): boolean {
  if (report.isSensitiveLocation) return true;
  return sensitiveCategories.includes(
    report.category as (typeof sensitiveCategories)[number],
  );
}

/**
 * Privacy-preserving location formatter:
 * Never expose precise room, carrel, locker, or exact desk coordinates for sensitive items
 * (IDs & cards, Keys & access, Electronics) to public/student viewers.
 */
export function getPublicLocationLabel(
  report: Pick<Report, "location" | "campusZoneId" | "category" | "isSensitiveLocation">,
  viewerRole: UserRole = "student",
): string {
  if (viewerRole === "admin" || viewerRole === "desk_staff") {
    return report.location;
  }
  if (!isSensitiveReport(report)) {
    return report.location;
  }
  const zone =
    getCampusZoneById(report.campusZoneId) ?? inferCampusZone(report.location);
  return `${zone.name} zone (exact spot withheld for security)`;
}

export function computeZoneDistanceScore(locA: string, locB: string, zoneIdA?: string, zoneIdB?: string): number {
  const zoneA = getCampusZoneById(zoneIdA) ?? inferCampusZone(locA);
  const zoneB = getCampusZoneById(zoneIdB) ?? inferCampusZone(locB);

  if (zoneA.id === zoneB.id) {
    const aNorm = locA.toLowerCase();
    const bNorm = locB.toLowerCase();
    const sharedRoom =
      aNorm.split(/[\s,]+/).filter((w) => w.length > 2 && bNorm.includes(w)).length > 1;
    return sharedRoom ? 100 : 90;
  }

  // Approximate planar distance in campus grid percentage units (0..100)
  const dx = zoneA.xPct - zoneB.xPct;
  const dy = zoneA.yPct - zoneB.yPct;
  const dist = Math.hypot(dx, dy);
  if (dist <= 22) return 70;
  if (dist <= 40) return 48;
  return 25;
}

export function summarizeCampusZones(
  allReports: Report[],
  allRecoveries: RecoveryCase[],
): CampusZoneSummary[] {
  const returnedReportIds = new Set<string>();
  for (const r of allReports) {
    if (r.status === "Returned") returnedReportIds.add(r.id);
  }

  const summaries = CAMPUS_ZONES.map((zone) => {
    const inZone = allReports.filter((report) => {
      const inferred = getCampusZoneById(report.campusZoneId) ?? inferCampusZone(report.location);
      return inferred.id === zone.id;
    });

    const lostCount = inZone.filter((r) => r.kind === "lost").length;
    const foundCount = inZone.filter((r) => r.kind === "found").length;
    const recoveredCount = inZone.filter((r) => returnedReportIds.has(r.id)).length;
    const sensitiveRedactedCount = inZone.filter((r) => isSensitiveReport(r)).length;
    const total = lostCount + foundCount;
    const hotspotLevel: CampusZoneSummary["hotspotLevel"] =
      total >= 4 ? "high" : total >= 2 ? "moderate" : "low";

    return {
      ...zone,
      lostCount,
      foundCount,
      recoveredCount,
      sensitiveRedactedCount,
      hotspotLevel,
    };
  });

  // Include any recovery count bonus if recoveries exist for unlinked zones
  void allRecoveries;
  return summaries;
}
