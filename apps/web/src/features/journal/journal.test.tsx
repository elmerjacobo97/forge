// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  usePathname: () => "/journal",
  useRouter: () => ({ replace: vi.fn() }),
}));

vi.mock("./actions", () => ({
  createJournalEntryAction: vi.fn(),
  updateJournalEntryAction: vi.fn(),
  deleteJournalEntryAction: vi.fn(),
}));

import type { WeekLog } from "./types";
import { Journal } from "./journal";

afterEach(cleanup);

const dates = [
  "2026-11-09",
  "2026-11-10",
  "2026-11-11",
  "2026-11-12",
  "2026-11-13",
  "2026-11-14",
  "2026-11-15",
];

function weekLog(overrides: Partial<WeekLog["days"][number]> = {}, index = 0): WeekLog {
  return {
    weekStart: "2026-11-09",
    weekEnd: "2026-11-15",
    days: dates.map((date, position) => ({
      date,
      entries: [],
      meetings: [],
      tickets: [],
      ...(position === index ? overrides : {}),
    })),
  };
}

describe("Journal", () => {
  it("renders seven empty days Monday to Sunday", () => {
    render(
      <Journal
        weekLog={weekLog()}
        today="2026-11-10"
        projects={[]}
      />,
    );
    expect(screen.getAllByText("Nothing logged.")).toHaveLength(7);
    expect(screen.getByText("Monday, Nov 9")).toBeTruthy();
    expect(screen.getByText("Sunday, Nov 15")).toBeTruthy();
    expect(screen.getByText("Today", { selector: "span" })).toBeTruthy();
  });

  it("shows meetings as read-only links and entries with actions", () => {
    render(
      <Journal
        weekLog={weekLog({
          meetings: [
            {
              id: "meeting-1",
              title: "Kickoff",
              meetingAt: "2026-11-09T15:00:00.000Z",
              project: null,
            },
          ],
          entries: [
            {
              id: "entry-1",
              entryDate: "2026-11-09",
              kind: "task",
              body: "Wrote the spec",
              projectId: null,
              createdAt: "2026-11-09T16:00:00.000Z",
              updatedAt: "2026-11-09T16:00:00.000Z",
            },
          ],
        })}
        today="2026-11-10"
        projects={[]}
      />,
    );

    expect(screen.getByRole("link", { name: /Kickoff/ }).getAttribute("href")).toBe(
      "/meetings/meeting-1",
    );
    expect(screen.getByText("Wrote the spec")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Entry actions" })).toBeTruthy();
    expect(screen.getAllByText("Nothing logged.")).toHaveLength(6);
  });
});
