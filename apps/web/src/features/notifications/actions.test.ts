import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUser = vi.hoisted(() => vi.fn());
const markRead = vi.hoisted(() => vi.fn());
const markAllRead = vi.hoisted(() => vi.fn());
const deleteNotification = vi.hoisted(() => vi.fn());

vi.mock("@/features/auth/server", () => ({ getCurrentUser }));
vi.mock("./services/notifications-service", () => ({
  notificationsService: { markRead, markAllRead, deleteNotification },
}));

import {
  deleteNotificationAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "./actions";

const validId = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentUser.mockResolvedValue({ id: "user-1", email: "dev@example.com", name: "Dev" });
});

describe("notifications actions", () => {
  it("rejects unauthenticated requests", async () => {
    getCurrentUser.mockResolvedValue(null);

    expect(await markNotificationReadAction(validId)).toEqual({
      ok: false,
      message: "Sign in to manage notifications.",
    });
    expect(await markAllNotificationsReadAction()).toEqual({
      ok: false,
      message: "Sign in to manage notifications.",
    });
    expect(await deleteNotificationAction(validId)).toEqual({
      ok: false,
      message: "Sign in to manage notifications.",
    });
    expect(markRead).not.toHaveBeenCalled();
  });

  it("validates UUIDs before delegating to notificationsService", async () => {
    expect(await markNotificationReadAction("not-a-uuid")).toEqual({
      ok: false,
      message: "Invalid notification id.",
    });
    expect(await deleteNotificationAction("not-a-uuid")).toEqual({
      ok: false,
      message: "Invalid notification id.",
    });

    markRead.mockResolvedValue(undefined);
    markAllRead.mockResolvedValue(undefined);
    deleteNotification.mockResolvedValue(undefined);

    expect(await markNotificationReadAction(validId)).toEqual({ ok: true });
    expect(await markAllNotificationsReadAction()).toEqual({ ok: true });
    expect(await deleteNotificationAction(validId)).toEqual({ ok: true });

    expect(markRead).toHaveBeenCalledWith(validId);
    expect(markAllRead).toHaveBeenCalledOnce();
    expect(deleteNotification).toHaveBeenCalledWith(validId);
  });
});
