// @vitest-environment jsdom

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import type { Project } from "@/features/dev-board/types/project";
import { CommandPalette } from "./command-palette";

const projects: Project[] = [
  { id: "p1", name: "Tarjetly", description: "", status: "in_progress", createdAt: "2026-01-01" },
  { id: "p2", name: "SpeakBound", description: "", status: "archived", createdAt: "2026-01-01" },
];
const fetchMock = vi.fn();

function renderPalette() {
  const onOpenChange = vi.fn();
  render(
    <CommandPalette
      open
      onOpenChange={onOpenChange}
      onOpenQuickLog={vi.fn()}
      projects={projects}
    />,
  );
  return { onOpenChange };
}

async function type(value: string) {
  fireEvent.change(screen.getByPlaceholderText("Search docs, tickets, posts, projects…"), {
    target: { value },
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView = vi.fn();
  fetchMock.mockResolvedValue(
    Response.json({
      docs: [{ id: "d1", title: "Tax catalog", kind: "spec", projectId: null }],
      tickets: [{ id: "t1", title: "Fix tax webhook", column: "review", projectId: "p1" }],
      posts: [
        {
          id: "s1",
          title: "Tax tips",
          account: "@dev",
          status: "scheduled",
          scheduledOn: "2027-01-04",
        },
      ],
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("CommandPalette", () => {
  it("shows open projects and pages before typing, without asking the server", () => {
    renderPalette();

    expect(screen.getByText("Tarjetly")).toBeTruthy();
    expect(screen.queryByText("SpeakBound")).toBeNull();
    expect(screen.getByText("Work Log")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("finds tickets and docs, and opens the chosen ticket", async () => {
    const { onOpenChange } = renderPalette();
    await type("tax");

    expect(fetchMock.mock.lastCall?.[0]).toBe("/api/search?q=tax");
    expect(screen.getByText("Personal · Spec")).toBeTruthy();
    expect(screen.getByText("Tarjetly · Review")).toBeTruthy();

    fireEvent.click(screen.getByText("Fix tax webhook"));
    expect(push).toHaveBeenCalledWith("/dev-board/p1?ticket=t1");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("opens a post over the month it belongs to", async () => {
    renderPalette();
    await type("tax");
    fireEvent.click(screen.getByText("Tax tips"));
    expect(push).toHaveBeenCalledWith("/posts?month=2027-01&post=s1");
  });

  it("finds an archived project by name", async () => {
    renderPalette();
    await type("speak");
    expect(screen.getByText("SpeakBound")).toBeTruthy();
  });

  it("tells a failed search apart from an empty one", async () => {
    renderPalette();
    fetchMock.mockResolvedValueOnce(Response.json({ docs: [], tickets: [], posts: [] }));
    await type("zzzz");
    expect(screen.getByText("No results found.")).toBeTruthy();

    fetchMock.mockResolvedValueOnce(Response.json({ error: "x" }, { status: 500 }));
    await type("zzzzz");
    expect(
      screen.getByText("Docs, tickets, and posts could not be searched. Try again."),
    ).toBeTruthy();
  });
});
