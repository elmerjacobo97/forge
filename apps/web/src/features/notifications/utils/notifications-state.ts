import type { AppNotification, NotificationsInitialData } from "../types";
import type { NotificationChange } from "./notifications-realtime";

const MAX_LOADED_NOTIFICATIONS = 50;

function compareNotificationsDesc(a: AppNotification, b: AppNotification): number {
  const diff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
  if (!Number.isNaN(diff) && diff !== 0) return diff;
  return b.id.localeCompare(a.id);
}

/**
 * Reconciles a realtime notification broadcast against the in-memory bell state
 * while keeping `unreadCount` accurate even when more than MAX_LOADED items exist.
 */
export function applyRealtimeNotification(
  state: NotificationsInitialData,
  change: NotificationChange,
): NotificationsInitialData {
  const { action, notification } = change;
  const existing = state.notifications.find((item) => item.id === notification.id);

  if (action === "delete") {
    if (!existing) {
      return {
        notifications: state.notifications,
        unreadCount:
          notification.readAt === null ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
      };
    }

    return {
      notifications: state.notifications.filter((item) => item.id !== notification.id),
      unreadCount:
        existing.readAt === null ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
    };
  }

  if (action === "insert") {
    const without = state.notifications.filter((item) => item.id !== notification.id);
    const notifications = [notification, ...without]
      .sort(compareNotificationsDesc)
      .slice(0, MAX_LOADED_NOTIFICATIONS);

    const delta = existing
      ? Number(notification.readAt === null) - Number(existing.readAt === null)
      : notification.readAt === null
        ? 1
        : 0;

    return {
      notifications,
      unreadCount: Math.max(0, state.unreadCount + delta),
    };
  }

  // action === "update"
  if (!existing) {
    return state;
  }

  const notifications = state.notifications
    .map((item) => (item.id === notification.id ? notification : item))
    .sort(compareNotificationsDesc);

  const delta = Number(notification.readAt === null) - Number(existing.readAt === null);

  return {
    notifications,
    unreadCount: Math.max(0, state.unreadCount + delta),
  };
}

export function markNotificationReadInState(
  state: NotificationsInitialData,
  notificationId: string,
  readAt = new Date().toISOString(),
): NotificationsInitialData {
  const target = state.notifications.find((item) => item.id === notificationId);
  if (!target || target.readAt !== null) return state;

  return {
    notifications: state.notifications.map((item) =>
      item.id === notificationId ? { ...item, readAt } : item,
    ),
    unreadCount: Math.max(0, state.unreadCount - 1),
  };
}

export function markAllNotificationsReadInState(
  state: NotificationsInitialData,
  readAt = new Date().toISOString(),
): NotificationsInitialData {
  if (state.unreadCount === 0 && state.notifications.every((item) => item.readAt !== null)) {
    return state;
  }

  return {
    notifications: state.notifications.map((item) =>
      item.readAt === null ? { ...item, readAt } : item,
    ),
    unreadCount: 0,
  };
}

export function removeNotificationFromState(
  state: NotificationsInitialData,
  notificationId: string,
): NotificationsInitialData {
  const target = state.notifications.find((item) => item.id === notificationId);
  if (!target) return state;

  return {
    notifications: state.notifications.filter((item) => item.id !== notificationId),
    unreadCount: target.readAt === null ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
  };
}
