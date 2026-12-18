// @vitest-environment jsdom

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  markNotificationReadAction: vi.fn(),
  markAllNotificationsReadAction: vi.fn(),
  deleteNotificationAction: vi.fn(),
  toastMessage: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  getBrowserNotificationPermission: vi.fn(),
  loadBrowserAlertsMuted: vi.fn(),
  saveBrowserAlertsMuted: vi.fn(),
  requestBrowserNotificationPermission: vi.fn(),
  showBrowserNotification: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock("sonner", () => ({
  toast: {
    message: mocks.toastMessage,
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}));

vi.mock("../actions", () => ({
  markNotificationReadAction: mocks.markNotificationReadAction,
  markAllNotificationsReadAction: mocks.markAllNotificationsReadAction,
  deleteNotificationAction: mocks.deleteNotificationAction,
}));

vi.mock("../hooks/use-notifications-realtime", () => ({
  useNotificationsRealtime: vi.fn(),
}));

vi.mock("../utils/browser-notification", () => ({
  getBrowserNotificationPermission: mocks.getBrowserNotificationPermission,
  loadBrowserAlertsMuted: mocks.loadBrowserAlertsMuted,
  saveBrowserAlertsMuted: mocks.saveBrowserAlertsMuted,
  requestBrowserNotificationPermission: mocks.requestBrowserNotificationPermission,
  showBrowserNotification: mocks.showBrowserNotification,
}));

import { useNotificationsRealtime } from "../hooks/use-notifications-realtime";
import type { AppNotification } from "../types";
import { NotificationBell } from "./notification-bell";

const sampleNotification: AppNotification = {
  id: "11111111-1111-4111-8111-111111111111",
  kind: "doc_comment",
  title: 'Ada Lovelace commented on "Spec 34"',
  body: "Can we clarify the rollout?",
  href: "/docs?doc=22222222-2222-4222-8222-222222222222",
  entityType: "doc",
  entityId: "22222222-2222-4222-8222-222222222222",
  actorName: "Ada Lovelace",
  readAt: null,
  createdAt: "2026-12-18T20:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.markNotificationReadAction.mockResolvedValue({ ok: true });
  mocks.markAllNotificationsReadAction.mockResolvedValue({ ok: true });
  mocks.deleteNotificationAction.mockResolvedValue({ ok: true });
  mocks.getBrowserNotificationPermission.mockReturnValue("default");
  mocks.loadBrowserAlertsMuted.mockReturnValue(false);
  mocks.requestBrowserNotificationPermission.mockResolvedValue("granted");
  mocks.showBrowserNotification.mockReturnValue(true);
});

describe("NotificationBell", () => {
  it("shows unread badge, opens inbox, marks read on click, and navigates to href", async () => {
    render(
      <NotificationBell
        userId="user-1"
        initialData={{ notifications: [sampleNotification], unreadCount: 1 }}
      />,
    );

    const trigger = screen.getByRole("button", { name: "Notifications (1 unread)" });
    fireEvent.click(trigger);

    expect(screen.getByText('Ada Lovelace commented on "Spec 34"')).toBeTruthy();
    expect(screen.getByText("Can we clarify the rollout?")).toBeTruthy();

    fireEvent.click(screen.getByText('Ada Lovelace commented on "Spec 34"'));

    await waitFor(() => {
      expect(mocks.markNotificationReadAction).toHaveBeenCalledWith(sampleNotification.id);
    });
    expect(mocks.push).toHaveBeenCalledWith(sampleNotification.href);
    expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();
  });

  it("handles live realtime inserts with toast + browser notification, mark all read, dismiss, and browser alert opt-in", async () => {
    render(
      <NotificationBell
        userId="user-1"
        initialData={{ notifications: [], unreadCount: 0 }}
      />,
    );

    const onRealtimeChange = vi.mocked(useNotificationsRealtime).mock.lastCall?.[1];
    if (!onRealtimeChange) throw new Error("NotificationBell did not subscribe to realtime.");

    act(() => {
      onRealtimeChange({ action: "insert", notification: sampleNotification });
    });

    expect(screen.getByRole("button", { name: "Notifications (1 unread)" })).toBeTruthy();
    expect(mocks.toastMessage).toHaveBeenCalledWith(
      sampleNotification.title,
      expect.objectContaining({
        description: sampleNotification.body,
        action: expect.objectContaining({ label: "Open" }),
      }),
    );
    expect(mocks.showBrowserNotification).toHaveBeenCalledWith(
      sampleNotification,
      expect.any(Function),
    );

    fireEvent.click(screen.getByRole("button", { name: "Notifications (1 unread)" }));

    // Enable browser alerts
    fireEvent.click(screen.getByRole("button", { name: /Enable browser alerts/i }));
    await waitFor(() => {
      expect(mocks.requestBrowserNotificationPermission).toHaveBeenCalledOnce();
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Browser alerts enabled.");

    // Mark all read
    fireEvent.click(screen.getByRole("button", { name: "Mark all read" }));
    await waitFor(() => {
      expect(mocks.markAllNotificationsReadAction).toHaveBeenCalledOnce();
    });
    expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();

    const dismissButton = screen.getByRole("button", {
      name: `Dismiss notification: ${sampleNotification.title}`,
    }) as HTMLButtonElement;
    await waitFor(() => expect(dismissButton.disabled).toBe(false));

    // Dismiss notification
    fireEvent.click(dismissButton);
    await waitFor(() => {
      expect(mocks.deleteNotificationAction).toHaveBeenCalledWith(sampleNotification.id);
    });
    expect(screen.getByText("All caught up")).toBeTruthy();
  });
});
