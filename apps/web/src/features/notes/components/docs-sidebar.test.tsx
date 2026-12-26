// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/docs",
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("../actions", () => ({
  deleteNoteAction: vi.fn(),
  enableShareAction: vi.fn(),
  disableShareAction: vi.fn(),
}));

import type { NoteFilters } from "../schemas/note-filters";
import type { DocSummary, NoteProject } from "../types";
import { DocsSidebar } from "./docs-sidebar";

const projects: NoteProject[] = [{ id: "92acfbba-6bc4-456a-96eb-965ce5b090fd", name: "Forge" }];

const personalNote: DocSummary = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Personal Setup",
  tags: ["setup"],
  projectId: null,
  kind: "note",
  status: null,
  shareToken: null,
  sharedAt: null,
  commentsEnabled: true,
  createdAt: "2026-12-10T10:00:00.000Z",
  updatedAt: "2026-12-10T10:00:00.000Z",
};

const projectSpec: DocSummary = {
  id: "22222222-2222-4222-8222-222222222222",
  title: "Spec 34 Docs",
  tags: ["spec", "docs"],
  projectId: projects[0].id,
  kind: "spec",
  status: "in_review",
  shareToken: "a".repeat(48),
  sharedAt: "2026-12-17T10:00:00.000Z",
  commentsEnabled: true,
  createdAt: "2026-12-16T10:00:00.000Z",
  updatedAt: "2026-12-17T10:00:00.000Z",
};

const baseFilters: NoteFilters = {
  q: "",
  tag: "all",
  project: "all",
  kind: "all",
  status: "all",
  doc: undefined,
};

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("DocsSidebar", () => {
  function renderSidebar(filters: NoteFilters = baseFilters) {
    render(
      <DocsSidebar
        docs={[personalNote, projectSpec]}
        selectedDocId={projectSpec.id}
        selectedGroupKey={projectSpec.projectId}
        filters={filters}
        tags={["spec", "setup"]}
        projects={projects}
        onNewDoc={vi.fn()}
        onDeletingChange={vi.fn()}
      />,
    );
  }

  it("opens only the group of the open doc and remembers the ones the user opens", () => {
    renderSidebar();
    expect(screen.getByRole("button", { name: /^Spec 34 Docs/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Personal Setup/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^Personal/ }));
    expect(screen.getByRole("button", { name: /^Personal Setup/ })).toBeTruthy();

    cleanup();
    renderSidebar();
    expect(screen.getByRole("button", { name: /^Personal Setup/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Personal1/ }));
    expect(screen.queryByRole("button", { name: /^Personal Setup/ })).toBeNull();
  });

  it("offers share and delete from the row menu", async () => {
    renderSidebar();

    fireEvent.click(screen.getByRole("button", { name: "Actions for Spec 34 Docs" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));

    expect(await screen.findByRole("dialog", { name: "Delete note?" })).toBeTruthy();
  });

  it("offers the same actions on right click", async () => {
    renderSidebar();

    fireEvent.contextMenu(screen.getByRole("button", { name: /^Spec 34 Docs/ }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Share" }));

    expect(await screen.findByRole("dialog", { name: "Share doc" })).toBeTruthy();
  });

  it("opens every group with results while filtering", () => {
    renderSidebar({ ...baseFilters, q: "setup" });
    expect(screen.getByRole("button", { name: /^Personal Setup/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Spec 34 Docs/ })).toBeTruthy();
  });

  it("names the status and the shared link of each doc", () => {
    renderSidebar();
    expect(screen.getByRole("button", { name: "Spec 34 Docs (In review, Shared)" })).toBeTruthy();
  });

  it("keeps the filters in one menu with a count and a way to clear them", () => {
    renderSidebar({ ...baseFilters, kind: "spec", tag: "spec", doc: projectSpec.id });

    fireEvent.click(screen.getByRole("button", { name: "Filters (2)" }));
    for (const name of ["Type", "Status", "Project", "Tag"]) {
      expect(screen.getByRole("combobox", { name })).toBeTruthy();
    }

    fireEvent.click(screen.getByRole("button", { name: "Clear", hidden: true }));
    expect(mocks.replace).toHaveBeenCalledWith(`/docs?doc=${projectSpec.id}`);
  });

  it("shows an empty state when no docs match", () => {
    render(
      <DocsSidebar
        docs={[]}
        selectedDocId={null}
        selectedGroupKey={null}
        filters={baseFilters}
        tags={[]}
        projects={projects}
        onNewDoc={vi.fn()}
        onDeletingChange={vi.fn()}
      />,
    );

    expect(screen.getByText("No docs found")).toBeTruthy();
  });

  it("updates URL search params when searching", () => {
    vi.useFakeTimers();
    render(
      <DocsSidebar
        docs={[projectSpec]}
        selectedDocId={projectSpec.id}
        selectedGroupKey={projectSpec.projectId}
        filters={{ ...baseFilters, kind: "spec" }}
        tags={["spec"]}
        projects={projects}
        onNewDoc={vi.fn()}
        onDeletingChange={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText("Search docs…"), {
      target: { value: "architecture" },
    });
    act(() => {
      vi.runAllTimers();
    });

    expect(mocks.replace).toHaveBeenCalledWith("/docs?q=architecture&kind=spec");
  });
});
