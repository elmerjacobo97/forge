// @vitest-environment jsdom

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/docs",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
}));

vi.mock("./hooks/use-docs-realtime", () => ({
  useDocsRealtime: vi.fn(),
}));

vi.mock("./actions", () => ({
  createNoteAction: vi.fn(),
  updateNoteAction: vi.fn(),
  deleteNoteAction: vi.fn(),
  enableShareAction: vi.fn(),
  disableShareAction: vi.fn(),
  resolveCommentAction: vi.fn(),
  deleteCommentAction: vi.fn(),
}));

import { useDocsRealtime } from "./hooks/use-docs-realtime";
import { Notes } from "./notes";
import type { NoteFilters } from "./schemas/note-filters";
import type { Note } from "./types";

const projectId = "92acfbba-6bc4-456a-96eb-965ce5b090fd";
const otherProjectId = "11111111-1111-4111-8111-111111111111";

const doc1: Note = {
  id: "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec501",
  title: "Spec 34",
  content: "# Spec",
  tags: ["spec"],
  projectId,
  kind: "spec",
  status: "draft",
  shareToken: null,
  sharedAt: null,
  commentsEnabled: true,
  createdAt: "2026-12-17T10:00:00.000Z",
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

describe("Notes realtime", () => {
  it("refreshes with debounce on doc changes and comments for the active doc", () => {
    vi.useFakeTimers();

    render(
      <Notes
        userId="user-1"
        notes={[doc1]}
        selectedDoc={doc1}
        comments={[]}
        filters={baseFilters}
        tags={["spec"]}
        projects={[{ id: projectId, name: "Forge" }]}
        total={1}
      />,
    );

    const handlers = vi.mocked(useDocsRealtime).mock.lastCall?.[1];
    expect(vi.mocked(useDocsRealtime)).toHaveBeenCalledWith("user-1", expect.any(Object));
    if (!handlers?.onDocChange || !handlers?.onCommentChange) {
      throw new Error("Notes did not subscribe to realtime handlers.");
    }

    // Comment for a different doc should be ignored
    act(() => {
      handlers.onCommentChange!({
        action: "insert",
        comment: {
          id: "c-other",
          noteId: "other-doc-id",
          authorName: "Client",
          body: "Hello",
          sectionId: null,
          sectionTitle: null,
          resolvedAt: null,
          createdAt: "2026-12-18T20:00:00+00:00",
        },
      });
      vi.advanceTimersByTime(200);
    });
    expect(mocks.refresh).not.toHaveBeenCalled();

    // Burst of doc + active-doc comment events coalesces into a single refresh
    act(() => {
      handlers.onDocChange!({
        action: "insert",
        doc: {
          id: "doc-new",
          projectId,
          title: "New MCP doc",
          kind: "note",
          status: null,
          updatedAt: "2026-12-18T20:01:00+00:00",
        },
      });
      handlers.onCommentChange!({
        action: "insert",
        comment: {
          id: "c-active",
          noteId: doc1.id,
          authorName: "Client",
          body: "Feedback on Spec 34",
          sectionId: null,
          sectionTitle: null,
          resolvedAt: null,
          createdAt: "2026-12-18T20:01:05+00:00",
        },
      });
      vi.advanceTimersByTime(150);
    });

    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("ignores docs from other projects when lockedProjectId is set, unless the doc was already loaded", () => {
    vi.useFakeTimers();

    render(
      <Notes
        userId="user-1"
        notes={[doc1]}
        selectedDoc={doc1}
        comments={[]}
        filters={{ ...baseFilters, project: projectId }}
        tags={["spec"]}
        projects={[{ id: projectId, name: "Forge" }]}
        total={1}
        lockedProjectId={projectId}
      />,
    );

    const handlers = vi.mocked(useDocsRealtime).mock.lastCall?.[1];
    if (!handlers?.onDocChange) throw new Error("Notes did not subscribe to doc changes.");

    // Unrelated project doc -> ignored
    act(() => {
      handlers.onDocChange!({
        action: "insert",
        doc: {
          id: "unrelated-doc",
          projectId: otherProjectId,
          title: "Other project",
          kind: "note",
          status: null,
          updatedAt: "2026-12-18T20:02:00+00:00",
        },
      });
      vi.advanceTimersByTime(200);
    });
    expect(mocks.refresh).not.toHaveBeenCalled();

    // Loaded doc moved out to another project -> still refreshes
    act(() => {
      handlers.onDocChange!({
        action: "update",
        doc: {
          id: doc1.id,
          projectId: otherProjectId,
          title: doc1.title,
          kind: doc1.kind,
          status: doc1.status,
          updatedAt: "2026-12-18T20:03:00+00:00",
        },
      });
      vi.advanceTimersByTime(150);
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });
});

describe("Notes linked doc", () => {
  it("links the open doc in the URL when editing starts, keeping other params", () => {
    render(
      <Notes
        notes={[doc1]}
        selectedDoc={doc1}
        filters={baseFilters}
        tags={[]}
        projects={[]}
        total={1}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "edit" }));

    expect(mocks.replace).toHaveBeenCalledWith(`/docs?doc=${doc1.id}`, { scroll: false });
  });
});
