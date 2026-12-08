import type { NotificationRecord } from "@/lib/types";

type FetchLike = typeof fetch;

export function isFirestoreConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID?.trim() &&
      process.env.FIREBASE_API_KEY?.trim(),
  );
}

export function isFcmConfigured(): boolean {
  return Boolean(
    process.env.FCM_SERVER_KEY?.trim() &&
      process.env.FIREBASE_PROJECT_ID?.trim(),
  );
}

export async function persistNotificationToFirestore(
  notification: NotificationRecord,
  fetchFn: FetchLike = fetch,
): Promise<boolean> {
  if (!isFirestoreConfigured()) return false;
  const projectId = process.env.FIREBASE_PROJECT_ID!.trim();
  const apiKey = process.env.FIREBASE_API_KEY!.trim();

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/notifications/${encodeURIComponent(notification.id)}?key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetchFn(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fields: {
          id: { stringValue: notification.id },
          dedupeKey: { stringValue: notification.dedupeKey },
          recipient: { stringValue: notification.recipient },
          type: { stringValue: notification.type },
          title: { stringValue: notification.title },
          message: { stringValue: notification.message },
          relatedId: { stringValue: notification.relatedId },
          createdAt: { stringValue: notification.createdAt },
          read: { booleanValue: notification.read },
        },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function dispatchFcmIfConfigured(
  notification: NotificationRecord,
  deviceToken?: string,
  fetchFn: FetchLike = fetch,
): Promise<boolean> {
  if (!isFcmConfigured() || !deviceToken) return false;
  const serverKey = process.env.FCM_SERVER_KEY!.trim();

  try {
    const res = await fetchFn("https://fcm.googleapis.com/fcm/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `key=${serverKey}`,
      },
      body: JSON.stringify({
        to: deviceToken,
        notification: {
          title: notification.title,
          body: notification.message,
        },
        data: {
          type: notification.type,
          relatedId: notification.relatedId,
        },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
