// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AppNotification } from "../types";
import {
  getBrowserNotificationPermission,
  loadBrowserAlertsMuted,
  requestBrowserNotificationPermission,
  saveBrowserAlertsMuted,
  showBrowserNotification,
} from "./browser-notification";

const sample: AppNotification = {
  id: "n-1",
  kind: "doc_comment",
  title: 'Client commented on "Spec"',
  body: "Looks good!",
  href: "/docs?doc=d-1",
  entityType: "doc",
  entityId: "d-1",
  actorName: "Client",
  readAt: null,
  createdAt: "2026-12-18T20:00:00.000Z",
};

const originalNotification = window.Notification;
const originalHiddenDescriptor = Object.getOwnPropertyDescriptor(document, "hidden");

function setDocumentHidden(hidden: boolean) {
  Object.defineProperty(document, "hidden", {
    configurable: true,
    get: () => hidden,
  });
}

function createNotificationMock(permission: NotificationPermission) {
  const created: FakeNotification[] = [];

  class FakeNotification {
    static permission = permission;
    static requestPermission = vi.fn().mockResolvedValue("granted");
    title: string;
    options?: NotificationOptions;
    onclick: (() => void) | null = null;
    close = vi.fn();

    constructor(title: string, options?: NotificationOptions) {
      this.title = title;
      this.options = options;
      created.push(this);
    }
  }

  Object.defineProperty(window, "Notification", {
    configurable: true,
    writable: true,
    value: FakeNotification,
  });

  return { FakeNotification, created };
}

beforeEach(() => {
  document.cookie = "forge_browser_alerts_muted=; max-age=0; path=/";
  setDocumentHidden(false);
});

afterEach(() => {
  Object.defineProperty(window, "Notification", {
    configurable: true,
    writable: true,
    value: originalNotification,
  });
  if (originalHiddenDescriptor) {
    Object.defineProperty(document, "hidden", originalHiddenDescriptor);
  }
  vi.restoreAllMocks();
});

describe("browser-notification", () => {
  it("reads permission, persists mute state, and requests permission", async () => {
    const { FakeNotification } = createNotificationMock("default");

    expect(getBrowserNotificationPermission()).toBe("default");
    expect(loadBrowserAlertsMuted()).toBe(false);

    saveBrowserAlertsMuted(true);
    expect(loadBrowserAlertsMuted()).toBe(true);
    saveBrowserAlertsMuted(false);
    expect(loadBrowserAlertsMuted()).toBe(false);

    const next = await requestBrowserNotificationPermission();
    expect(FakeNotification.requestPermission).toHaveBeenCalledOnce();
    expect(next).toBe("granted");
  });

  it("shows native notification only when tab is hidden, granted, and unmuted", () => {
    const { created } = createNotificationMock("granted");
    const focusSpy = vi.spyOn(window, "focus").mockImplementation(() => {});
    const onSelect = vi.fn();

    // Visible tab -> skipped
    setDocumentHidden(false);
    expect(showBrowserNotification(sample, onSelect)).toBe(false);
    expect(created).toHaveLength(0);

    // Hidden + muted -> skipped
    setDocumentHidden(true);
    saveBrowserAlertsMuted(true);
    expect(showBrowserNotification(sample, onSelect)).toBe(false);
    expect(created).toHaveLength(0);

    // Hidden + unmuted + granted -> shown and clickable
    saveBrowserAlertsMuted(false);
    expect(showBrowserNotification(sample, onSelect)).toBe(true);
    expect(created).toHaveLength(1);
    expect(created[0]?.title).toBe(sample.title);
    expect(created[0]?.options).toEqual({ body: "Looks good!", tag: "n-1" });

    created[0]?.onclick?.();
    expect(focusSpy).toHaveBeenCalledOnce();
    expect(onSelect).toHaveBeenCalledWith(sample);
    expect(created[0]?.close).toHaveBeenCalledOnce();
  });
});
