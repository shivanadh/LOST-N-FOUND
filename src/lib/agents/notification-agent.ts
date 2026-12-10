import crypto from "node:crypto";
import type { NotificationItem, NotificationType } from "@/types";

export interface NotificationDraft {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedInvestigationId?: string;
  relatedMatchId?: string;
  relatedSessionId?: string;
}

export function buildNotificationIfUnique(
  existingNotifications: NotificationItem[],
  draft: NotificationDraft
): NotificationItem | null {
  const duplicate = existingNotifications.find(
    (n) =>
      n.userId === draft.userId &&
      n.type === draft.type &&
      n.relatedMatchId === draft.relatedMatchId &&
      n.relatedSessionId === draft.relatedSessionId &&
      n.message === draft.message
  );
  if (duplicate) return null;

  const now = new Date().toISOString();
  return {
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    userId: draft.userId,
    type: draft.type,
    title: draft.title,
    message: draft.message,
    relatedInvestigationId: draft.relatedInvestigationId,
    relatedMatchId: draft.relatedMatchId,
    relatedSessionId: draft.relatedSessionId,
    read: false,
    createdAt: now,
    updatedAt: now,
  };
}
