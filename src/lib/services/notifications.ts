import {
  dispatchFcmIfConfigured,
  persistNotificationToFirestore,
} from "@/lib/server/firebase-adapter";
import type { NotificationRecord, NotificationType } from "@/lib/types";

export type CreateNotificationInput = {
  recipient: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedId: string;
  fcmDeviceToken?: string;
};

export function buildNotificationDedupeKey(
  type: NotificationType,
  recipient: string,
  relatedId: string,
): string {
  return `${type}::${recipient.trim().toLowerCase()}::${relatedId.trim()}`;
}

export async function createDeduplicatedNotification(
  existing: NotificationRecord[],
  input: CreateNotificationInput,
  fetchFn?: typeof fetch,
): Promise<{ created: boolean; notification: NotificationRecord }> {
  const dedupeKey = buildNotificationDedupeKey(
    input.type,
    input.recipient,
    input.relatedId,
  );
  const duplicate = existing.find((n) => n.dedupeKey === dedupeKey);
  if (duplicate) {
    return { created: false, notification: duplicate };
  }

  const record: NotificationRecord = {
    id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    dedupeKey,
    recipient: input.recipient,
    type: input.type,
    title: input.title,
    message: input.message,
    relatedId: input.relatedId,
    createdAt: new Date().toISOString(),
    read: false,
    storageBackend: "memory_fallback",
    fcmDispatched: false,
  };

  const firestoreOk = await persistNotificationToFirestore(record, fetchFn);
  if (firestoreOk) {
    record.storageBackend = "firestore";
  }

  const fcmOk = await dispatchFcmIfConfigured(
    record,
    input.fcmDeviceToken,
    fetchFn,
  );
  record.fcmDispatched = fcmOk;

  existing.unshift(record);
  return { created: true, notification: record };
}
