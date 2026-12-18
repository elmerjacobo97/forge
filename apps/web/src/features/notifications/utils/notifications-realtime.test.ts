import { describe, expect, it } from "vitest";

import { parseNotificationChange } from "./notifications-realtime";

const baseRow = {
  id: "11111111-1111-4111-8111-111111111111",
  user_id: "user-1",
  kind: "doc_comment",
  title: 'Ada Lovelace commented on "Architecture Spec"',
  body: "Looks great — one question on retries.",
  href: "/docs?doc=22222222-2222-4222-8222-222222222222",
  entity_type: "doc",
  entity_id: "22222222-2222-4222-8222-222222222222",
  actor_name: "Ada Lovelace",
  read_at: null,
  created_at: "2026-12-18T20:30:00+00:00",
};

describe("notifications-realtime", () => {
  it("parses insert, update, and delete notification payloads", () => {
    for (const action of ["insert", "update", "delete"] as const) {
      expect(parseNotificationChange({ action, notification: baseRow })).toEqual({
        action,
        notification: {
          id: baseRow.id,
          kind: "doc_comment",
          title: baseRow.title,
          body: baseRow.body,
          href: baseRow.href,
          entityType: "doc",
          entityId: baseRow.entity_id,
          actorName: "Ada Lovelace",
          readAt: null,
          createdAt: baseRow.created_at,
        },
      });
    }
  });

  it("rejects non-relative hrefs and malformed payloads", () => {
    expect(parseNotificationChange(null)).toBeNull();
    expect(
      parseNotificationChange({
        action: "insert",
        notification: { ...baseRow, href: "https://evil.example/phish" },
      }),
    ).toBeNull();
    expect(
      parseNotificationChange({
        action: "insert",
        notification: { ...baseRow, href: "javascript:alert(1)" },
      }),
    ).toBeNull();
    expect(
      parseNotificationChange({
        action: "insert",
        notification: { ...baseRow, kind: "unknown" },
      }),
    ).toBeNull();
  });
});
