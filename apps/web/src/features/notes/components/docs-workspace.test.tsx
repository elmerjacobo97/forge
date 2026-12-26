// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  updateNoteAction: vi.fn(),
  enableShareAction: vi.fn(),
  disableShareAction: vi.fn(),
  resolveCommentAction: vi.fn(),
  deleteCommentAction: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/docs",
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}));

vi.mock("../actions", () => ({
  createNoteAction: vi.fn(),
  updateNoteAction: mocks.updateNoteAction,
  deleteNoteAction: vi.fn(),
  enableShareAction: mocks.enableShareAction,
  disableShareAction: mocks.disableShareAction,
  resolveCommentAction: mocks.resolveCommentAction,
  deleteCommentAction: mocks.deleteCommentAction,
}));

import { renderInDocs } from "@/test/render-in-docs";
import type { DocComment, Note, NoteProject } from "../types";
import { DocCommentsPanel } from "./doc-comments-panel";
import { DocShareDialog } from "./doc-share-dialog";
import { DocWorkspace } from "./doc-workspace";

const projects: NoteProject[] = [{ id: "92acfbba-6bc4-456a-96eb-965ce5b090fd", name: "Forge" }];

const personalNote: Note = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Personal Setup",
  content: "Just plain text without headings.",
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

const projectSpec: Note = {
  id: "22222222-2222-4222-8222-222222222222",
  title: "Spec 34 Docs",
  content: "# Overview\n\nIntro paragraph.\n\n## Architecture\n\nDetails here.",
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

const sampleComment: DocComment = {
  id: "c1111111-1111-4111-8111-111111111111",
  noteId: projectSpec.id,
  authorName: "Ada Lovelace",
  body: "Can we clarify the share token expiry?",
  sectionId: null,
  sectionTitle: null,
  resolvedAt: null,
  createdAt: "2026-12-17T12:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("DocWorkspace", () => {
  it("renders Markdown with heading anchors and automatic TOC, and toggles View / Markdown / Split", () => {
    renderInDocs(
      <DocWorkspace
        doc={projectSpec}
        comments={[]}
        onBackToList={vi.fn()}
        onEditStart={vi.fn()}
      />,
    );

    // TOC is shown for headings H1-H3
    const toc = screen.getByRole("navigation", { name: "Table of contents" });
    expect(toc).toBeTruthy();
    expect(screen.getByRole("link", { name: "Overview" }).getAttribute("href")).toBe("#overview");
    expect(screen.getByRole("link", { name: "Architecture" }).getAttribute("href")).toBe(
      "#architecture",
    );

    // Switch to Edit mode
    fireEvent.click(screen.getByRole("button", { name: "markdown" }));
    expect(screen.getByRole("textbox", { name: "Document markdown content" })).toBeTruthy();

    // Switch to Split mode (both editor and rendered preview)
    fireEvent.click(screen.getByRole("button", { name: "split" }));
    expect(screen.getByRole("textbox", { name: "Document markdown content" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Architecture" })).toBeTruthy();
  });

  it("keeps heading ids matching the TOC links after re-rendering", () => {
    renderInDocs(
      <DocWorkspace
        doc={projectSpec}
        comments={[]}
        onBackToList={vi.fn()}
        onEditStart={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "split" }));
    fireEvent.click(screen.getByRole("button", { name: "view" }));

    const link = screen.getByRole("link", { name: "Architecture" });
    expect(`#${screen.getByRole("heading", { name: "Architecture" }).id}`).toBe(
      link.getAttribute("href"),
    );
  });

  it("opens the comments panel when there are open comments and toggles it from the header", () => {
    renderInDocs(
      <DocWorkspace
        doc={projectSpec}
        comments={[sampleComment]}
        onBackToList={vi.fn()}
        onEditStart={vi.fn()}
      />,
    );

    const toggle = screen.getByRole("button", { name: /^Comments/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(sampleComment.body)).toBeTruthy();

    fireEvent.click(toggle);
    expect(screen.queryByText(sampleComment.body)).toBeNull();
  });

  it("keeps the comments panel closed when every comment is resolved", () => {
    renderInDocs(
      <DocWorkspace
        doc={projectSpec}
        comments={[{ ...sampleComment, resolvedAt: "2026-12-18T12:00:00.000Z" }]}
        onBackToList={vi.fn()}
        onEditStart={vi.fn()}
      />,
    );

    expect(screen.queryByRole("region", { name: "Document comments" })).toBeNull();
  });

  it("enables Save only with unsaved edits and saves them", async () => {
    mocks.updateNoteAction.mockResolvedValue({ ok: true, updatedAt: "2026-12-18T10:00:00.000Z" });
    renderInDocs(
      <DocWorkspace
        doc={personalNote}
        comments={[]}
        onBackToList={vi.fn()}
        onEditStart={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "markdown" }));
    const saveButton = screen.getByRole<HTMLButtonElement>("button", { name: "Save" });
    expect(saveButton.disabled).toBe(true);

    fireEvent.change(screen.getByRole("textbox", { name: "Document markdown content" }), {
      target: { value: "New text" },
    });
    fireEvent.click(saveButton);

    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith("Doc saved."));
    expect(saveButton.disabled).toBe(true);
  });

  it("hides the docs list, and shows it again", () => {
    renderInDocs(
      <DocWorkspace
        doc={personalNote}
        comments={[]}
        onBackToList={vi.fn()}
        onEditStart={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Hide docs list" }));
    expect(document.cookie).toContain("forge_docs_list_hidden=1");

    fireEvent.click(screen.getByRole("button", { name: "Show docs list" }));
    expect(screen.getByRole("button", { name: "Hide docs list" })).toBeTruthy();
  });

  it("hides TOC when document has no headings", () => {
    renderInDocs(
      <DocWorkspace
        doc={personalNote}
        comments={[]}
        onBackToList={vi.fn()}
        onEditStart={vi.fn()}
      />,
    );

    expect(screen.queryByRole("navigation", { name: "Table of contents" })).toBeNull();
  });
});

describe("DocShareDialog", () => {
  const sharedNote: Note = {
    ...personalNote,
    shareToken: "b".repeat(48),
    sharedAt: "2026-12-17T12:00:00.000Z",
  };

  it("enables sharing, and regenerates the link only after confirmation", async () => {
    mocks.enableShareAction.mockResolvedValue({ ok: true });
    const { rerender } = render(
      <DocShareDialog
        doc={personalNote}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("switch", { name: "Enable public share link" }));
    await waitFor(() => {
      expect(mocks.enableShareAction).toHaveBeenCalledWith(personalNote.id, undefined);
    });

    rerender(
      <DocShareDialog
        doc={sharedNote}
        onClose={vi.fn()}
      />,
    );

    // A click on a disabled button is dropped, so wait until sharing has settled.
    const regenerateButton = screen.getByRole<HTMLButtonElement>("button", {
      name: "Regenerate link",
    });
    await waitFor(() => expect(regenerateButton.disabled).toBe(false));
    fireEvent.click(regenerateButton);
    expect(mocks.enableShareAction).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Confirm regenerate" }));

    await waitFor(() => {
      expect(mocks.enableShareAction).toHaveBeenLastCalledWith(personalNote.id, {
        regenerate: true,
      });
    });
  });

  it("turns reader comments off without touching the link", async () => {
    mocks.enableShareAction.mockResolvedValue({ ok: true });
    render(
      <DocShareDialog
        doc={sharedNote}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("switch", { name: "Allow comments" }));

    await waitFor(() => {
      expect(mocks.enableShareAction).toHaveBeenCalledWith(sharedNote.id, {
        commentsEnabled: false,
      });
    });
  });

  it("follows a change made in another tab", () => {
    const { rerender } = render(
      <DocShareDialog
        doc={personalNote}
        onClose={vi.fn()}
      />,
    );

    rerender(
      <DocShareDialog
        doc={sharedNote}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Public share URL" }).value).toBe(
      `${window.location.origin}/s/${sharedNote.shareToken}`,
    );

    rerender(
      <DocShareDialog
        doc={{ ...sharedNote, sharedAt: null }}
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByRole("textbox", { name: "Public share URL" })).toBeNull();
  });
});

describe("DocCommentsPanel", () => {
  it("resolves and deletes comments", async () => {
    mocks.resolveCommentAction.mockResolvedValue({ ok: true });
    mocks.deleteCommentAction.mockResolvedValue({ ok: true });

    const token = "a".repeat(48);
    render(
      <DocCommentsPanel
        comments={[sampleComment]}
        headings={[]}
        projectId={projects[0].id}
        shareToken={token}
      />,
    );

    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Resolve" }));

    await waitFor(() => {
      expect(mocks.resolveCommentAction).toHaveBeenCalledWith(
        sampleComment.id,
        true,
        projects[0].id,
        token,
      );
    });

    // A click on a disabled button is dropped, so wait until resolving has settled.
    const deleteButton = screen.getByRole<HTMLButtonElement>("button", {
      name: "Delete comment by Ada Lovelace",
    });
    await waitFor(() => expect(deleteButton.disabled).toBe(false));
    fireEvent.click(deleteButton);

    await waitFor(() => {
      expect(mocks.deleteCommentAction).toHaveBeenCalledWith(
        sampleComment.id,
        projects[0].id,
        token,
      );
    });
  });
});

describe("DocWorkspace realtime prop sync", () => {
  it("syncs updated doc props when clean and preserves unsaved local edits when dirty", () => {
    const { rerender } = renderInDocs(
      <DocWorkspace
        doc={projectSpec}
        comments={[]}
        onBackToList={vi.fn()}
        onEditStart={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "Spec 34 Docs" })).toBeTruthy();

    const remotelyUpdated: Note = {
      ...projectSpec,
      title: "Spec 34 Docs (MCP Updated)",
      content: "# Updated remotely\n\nFresh content from MCP.",
      updatedAt: "2026-12-18T20:10:00.000Z",
    };

    rerender(
      <DocWorkspace
        doc={remotelyUpdated}
        comments={[]}
        onBackToList={vi.fn()}
        onEditStart={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "Spec 34 Docs (MCP Updated)" })).toBeTruthy();
    expect(screen.getByText("Fresh content from MCP.")).toBeTruthy();

    // Switch to edit mode and introduce unsaved local edits
    fireEvent.click(screen.getByRole("button", { name: "edit" }));
    const titleInput = screen.getByLabelText("Document title") as HTMLInputElement;
    fireEvent.change(titleInput, { target: { value: "My Unsaved Draft" } });

    const secondRemoteUpdate: Note = {
      ...remotelyUpdated,
      title: "Another remote update",
      updatedAt: "2026-12-18T20:12:00.000Z",
    };

    rerender(
      <DocWorkspace
        doc={secondRemoteUpdate}
        comments={[]}
        onBackToList={vi.fn()}
        onEditStart={vi.fn()}
      />,
    );

    expect(titleInput.value).toBe("My Unsaved Draft");
  });
});
