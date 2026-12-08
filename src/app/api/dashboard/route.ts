import { NextRequest, NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/server/auth";
import { isFcmConfigured, isFirestoreConfigured } from "@/lib/server/firebase-adapter";
import { getStore, sanitizeReportForViewer } from "@/lib/server/store";
import { computeAnalyticsSnapshot } from "@/lib/services/analytics";
import { summarizeCampusZones } from "@/lib/services/campus-locations";
import { isGeminiConfigured } from "@/lib/services/gemini-client";

export async function GET(request: NextRequest) {
  const user = getSessionUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const viewerRole = user.role;
  const store = getStore();

  const analytics = computeAnalyticsSnapshot(
    store.reports,
    store.matches,
    store.recoveryCases,
  );
  const campusZones = summarizeCampusZones(store.reports, store.recoveryCases);

  return NextResponse.json({
    viewerRole,
    user,
    reports: store.reports.slice(0, 14).map((r) => sanitizeReportForViewer(r, viewerRole)),
    analytics,
    campusZones,
    activity: store.activity.slice(0, 8),
    unreadNotifications: store.notifications.filter((n) => !n.read).length,
    services: {
      geminiConfigured: isGeminiConfigured(),
      firestoreConfigured: isFirestoreConfigured(),
      fcmConfigured: isFcmConfigured(),
      googleMapsConfigured: Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim()),
    },
  });
}
