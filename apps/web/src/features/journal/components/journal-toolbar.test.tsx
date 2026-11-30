// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  usePathname: () => "/journal",
  useRouter: () => ({ replace: vi.fn() }),
}));

import { JournalToolbar } from "./journal-toolbar";

afterEach(cleanup);

function renderToolbar(overrides: Partial<Parameters<typeof JournalToolbar>[0]> = {}) {
  return render(
    <JournalToolbar
      weekStart="2026-11-09"
      previousWeek="2026-11-02"
      nextWeek="2026-11-16"
      currentWeek="2026-11-09"
      label="Nov 9 – 15, 2026"
      projects={[]}
      {...overrides}
    />,
  );
}

describe("JournalToolbar", () => {
  it("shows the week range", () => {
    renderToolbar();
    expect(screen.getByText("Nov 9 – 15, 2026")).toBeTruthy();
  });

  it("links previous, next and today through ?week=", () => {
    renderToolbar({ weekStart: "2026-11-02", currentWeek: "2026-11-09" });
    expect(screen.getByRole("link", { name: "Previous week" }).getAttribute("href")).toBe(
      "/journal?week=2026-11-02",
    );
    expect(screen.getByRole("link", { name: "Next week" }).getAttribute("href")).toBe(
      "/journal?week=2026-11-16",
    );
    expect(screen.getByRole("link", { name: "Today" }).getAttribute("href")).toBe(
      "/journal?week=2026-11-09",
    );
  });

  it("keeps the project filter in the links", () => {
    renderToolbar({ projectId: "p-1" });
    expect(screen.getByRole("link", { name: "Next week" }).getAttribute("href")).toBe(
      "/journal?week=2026-11-16&project=p-1",
    );
  });

  it("renders the project filter", () => {
    renderToolbar();
    expect(screen.getByRole("combobox", { name: "Filter by project" })).toBeTruthy();
  });
});
