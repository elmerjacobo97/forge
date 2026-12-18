import { describe, expect, it } from "vitest";

import type { AppNotification, NotificationsInitialData } from "../types";
import {
  applyRealtimeNotification,
  markAllNotificationsReadInState,
  markNotificationReadInState,
  removeNotificationFromState,
} from "./notifications-state";

function makeNotification(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: "n-1",
    kind: "doc_comment",
    title: 'Ada commented on "Spec"',
    body: "Nice work",
    href: "/docs?doc=d-1",
    entityType: "doc",
    entityId: "d-1",
    actorName: "Ada",
    readAt: null,
    createdAt: "2026-12-18T20:00:00.000Z",
    ...overrides,
  };
}

describe("notifications-state", () => {
  it("inserts unread notifications at the top, increments unreadCount, and deduplicates", () => {
    const initial: NotificationsInitialData = {
      notifications: [makeNotification({ id: "n-1", createdAt: "2026-12-18T19:00:00.000Z" })],
      unreadCount: 1,
    };

    const incoming = makeNotification({ id: "n-2", createdAt: "2026-12-18T20:00:00+00:00" });
    const afterInsert = applyRealtimeNotification(initial, {
      action: "insert",
      notification: incoming,
    });

    expect(afterInsert.notifications.map((n) => n.id)).toEqual(["n-2", "n-1"]);
    expect(afterInsert.unreadCount).toBe(2);

    // Duplicate insert must not double-count unreadCount
    const afterDedupe = applyRealtimeNotification(afterInsert, {
      action: "insert",
      notification: incoming,
    });
    expect(afterDedupe.notifications).toHaveLength(2);
    expect(afterDedupe.unreadCount).toBe(2);
  });

  it("reconciles update read transitions and delete events accurately", () => {
    const unread = makeNotification({ id: "n-1", readAt: null });
    const initial: NotificationsInitialData = { notifications: [unread], unreadCount: 3 };

    const afterRead = applyRealtimeNotification(initial, {
      action: "update",
      notification: { ...unread, readAt: "2026-12-18T20:05:00.000Z" },
    });
    expect(afterRead.unreadCount).toBe(2);
    expect(afterRead.notifications[0]?.readAt).toBe("2026-12-18T20:05:00.000Z");

    const afterDeleteRead = applyRealtimeNotification(afterRead, {
      action: "delete",
      notification: { ...unread, readAt: "2026-12-18T20:05:00.000Z" },
    });
    expect(afterDeleteRead.notifications).toEqual([]);
    expect(afterDeleteRead.unreadCount).toBe(2);

    const afterDeleteUnread = applyRealtimeNotification(initial, {
      action: "delete",
      notification: unread,
    });
    expect(afterDeleteUnread.notifications).toEqual([]);
    expect(afterDeleteUnread.unreadCount).toBe(2);
  });

  it("applies optimistic markRead, markAllRead, and remove helpers", () => {
    const a = makeNotification({ id: "n-a", readAt: null });
    const b = makeNotification({ id: "n-b", readAt: null });
    const initial: NotificationsInitialData = { notifications: [a, b], unreadCount: 5 };

    const afterOneRead = markNotificationReadInState(initial, "n-a", "2026-12-18T21:00:00Z");
    expect(afterOneRead.unreadCount).toBe(4);
    expect(afterOneRead.notifications[0]?.readAt).toBe("2026-12-18T21:00:00Z");

    const afterRemove = removeNotificationFromState(afterOneRead, "n-b");
    expect(afterRemove.notifications.map((n) => n.id)).toEqual(["n-a"]);
    expect(afterRemove.unreadCount).toBe(3);

    const afterAllRead = markAllNotificationsReadInState(initial, "2026-12-18T21:05:00Z");
    expect(afterAllRead.unreadCount).toBe(0);
    expect(afterAllRead.notifications.every((n) => n.readAt === "2026-12-18T21:05:00Z")).toBe(true);
  });
});
