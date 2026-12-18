import { z } from "zod";

import type { AppNotification } from "../types";
import { notificationRowSchema, toNotification } from "./notification-row";

export const NOTIFICATION_EVENT = "notifications:item";

export type NotificationChangeAction = "insert" | "update" | "delete";

export interface NotificationChange {
  action: NotificationChangeAction;
  notification: AppNotification;
}

const notificationChangeSchema = z.object({
  action: z.enum(["insert", "update", "delete"]),
  notification: notificationRowSchema,
});

export function parseNotificationChange(payload: unknown): NotificationChange | null {
  const parsed = notificationChangeSchema.safeParse(payload);
  if (!parsed.success) return null;

  return {
    action: parsed.data.action,
    notification: toNotification(parsed.data.notification),
  };
}
