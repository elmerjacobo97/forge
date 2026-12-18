import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { NotificationsInitialData } from "../types";
import {
  NOTIFICATION_SELECT,
  notificationRowSchema,
  toNotification,
} from "../utils/notification-row";

function failure(error: { message?: string } | null, fallback: string): Error {
  return new Error(error?.message || fallback);
}

export const notificationsService = {
  async fetchInitialData(limit = 30): Promise<NotificationsInitialData> {
    const supabase = await createSupabaseServerClient();
    const [listResult, unreadResult] = await Promise.all([
      supabase
        .from("notifications")
        .select(NOTIFICATION_SELECT)
        .order("created_at", { ascending: false })
        .limit(limit),
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .is("read_at", null),
    ]);

    if (listResult.error) throw failure(listResult.error, "Failed to load notifications.");
    if (unreadResult.error) throw failure(unreadResult.error, "Failed to count notifications.");

    const notifications = notificationRowSchema
      .array()
      .parse(listResult.data ?? [])
      .map(toNotification);

    return {
      notifications,
      unreadCount: unreadResult.count ?? 0,
    };
  },

  async markRead(notificationId: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notificationId)
      .is("read_at", null);
    if (error) throw failure(error, "Failed to mark notification as read.");
  },

  async markAllRead(): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .is("read_at", null);
    if (error) throw failure(error, "Failed to mark notifications as read.");
  },

  async deleteNotification(notificationId: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("notifications").delete().eq("id", notificationId);
    if (error) throw failure(error, "Failed to delete notification.");
  },
};
