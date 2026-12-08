import { NextRequest, NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/server/auth";
import { validateCSRF } from "@/lib/server/csrf";
import { isFcmConfigured, isFirestoreConfigured } from "@/lib/server/firebase-adapter";
import { getStore } from "@/lib/server/store";
import { sanitizeText } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const user = getSessionUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const store = getStore();
  const recipientFilter = request.nextUrl.searchParams.get("recipient")?.trim().toLowerCase();

  const list = store.notifications.filter((n) => {
    if (!recipientFilter) return true;
    return n.recipient.toLowerCase().includes(recipientFilter);
  });

  return NextResponse.json({
    notifications: list,
    unreadCount: list.filter((n) => !n.read).length,
    integrations: {
      firestoreConfigured: isFirestoreConfigured(),
      fcmConfigured: isFcmConfigured(),
    },
    viewerRole: user.role,
  });
}

export async function PATCH(request: NextRequest) {
  const csrf = validateCSRF(request);
  if (!csrf.ok) {
    return NextResponse.json({ error: csrf.error }, { status: csrf.status });
  }

  const user = getSessionUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: { id?: unknown };
  try {
    body = (await request.json()) as { id?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const id = sanitizeText(body.id, 80);
  const store = getStore();

  if (id === "ALL") {
    for (const n of store.notifications) {
      n.read = true;
    }
    return NextResponse.json({ ok: true });
  }

  const found = store.notifications.find((n) => n.id === id);
  if (!found) {
    return NextResponse.json({ error: "Notification not found." }, { status: 404 });
  }
  // Users can only mark their own notifications as read
  if (found.recipient.toLowerCase() !== user.name.toLowerCase() && user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: cannot mark another user's notification as read." }, { status: 403 });
  }
  found.read = true;
  return NextResponse.json({ notification: found });
}
