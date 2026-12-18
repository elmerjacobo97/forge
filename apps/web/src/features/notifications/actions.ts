"use server";

import { z } from "zod";

import { getCurrentUser } from "@/features/auth/server";
import { notificationsService } from "./services/notifications-service";

export type NotificationActionResult = { ok: true } | { ok: false; message: string };

const notificationIdSchema = z.uuid();

function failure(error: unknown, fallback: string): NotificationActionResult {
  if (error instanceof Error && error.message) return { ok: false, message: error.message };
  return { ok: false, message: fallback };
}

async function isAuthenticated(): Promise<boolean> {
  return (await getCurrentUser()) !== null;
}

export async function markNotificationReadAction(
  notificationId: unknown,
): Promise<NotificationActionResult> {
  if (!(await isAuthenticated())) {
    return { ok: false, message: "Sign in to manage notifications." };
  }

  const parsedId = notificationIdSchema.safeParse(notificationId);
  if (!parsedId.success) {
    return { ok: false, message: "Invalid notification id." };
  }

  try {
    await notificationsService.markRead(parsedId.data);
    return { ok: true };
  } catch (error) {
    return failure(error, "Failed to mark notification as read.");
  }
}

export async function markAllNotificationsReadAction(): Promise<NotificationActionResult> {
  if (!(await isAuthenticated())) {
    return { ok: false, message: "Sign in to manage notifications." };
  }

  try {
    await notificationsService.markAllRead();
    return { ok: true };
  } catch (error) {
    return failure(error, "Failed to mark notifications as read.");
  }
}

export async function deleteNotificationAction(
  notificationId: unknown,
): Promise<NotificationActionResult> {
  if (!(await isAuthenticated())) {
    return { ok: false, message: "Sign in to manage notifications." };
  }

  const parsedId = notificationIdSchema.safeParse(notificationId);
  if (!parsedId.success) {
    return { ok: false, message: "Invalid notification id." };
  }

  try {
    await notificationsService.deleteNotification(parsedId.data);
    return { ok: true };
  } catch (error) {
    return failure(error, "Failed to delete notification.");
  }
}
