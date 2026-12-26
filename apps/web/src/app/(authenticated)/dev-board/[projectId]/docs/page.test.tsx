import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  redirect: vi.fn(() => {
    throw new Error("REDIRECT");
  }),
  getCurrentUser: vi.fn(),
  getProject: vi.fn(),
  listDocs: vi.fn(),
  getNote: vi.fn(),
  listComments: vi.fn(),
  getShare: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  notFound: mocks.notFound,
  redirect: mocks.redirect,
}));
vi.mock("@/features/auth/server", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));
vi.mock("@/features/notes/notes", () => ({
  Notes: () => null,
}));
vi.mock("@/features/dev-board/services/projects-service", () => ({
  projectsService: { getProject: mocks.getProject },
}));
vi.mock("@/features/notes/services/notes-service", () => ({
  notesService: {
    listDocs: mocks.listDocs,
    getNote: mocks.getNote,
    listComments: mocks.listComments,
  },
}));
vi.mock("@/features/notes/services/docs-preferences-service", () => ({
  getDocsPreferences: async () => ({ listHidden: "", openGroups: "" }),
}));
vi.mock("@/features/notes/services/project-share-service", () => ({
  projectShareService: { getShare: mocks.getShare },
}));

import type { Project } from "@/features/dev-board/types/project";
import type { Note } from "@/features/notes/types";
import DevBoardProjectDocsPage from "./page";

const project: Project = {
  id: "92acfbba-6bc4-456a-96eb-965ce5b090fd",
  name: "Forge",
  description: "Dev tools",
  status: "in_progress",
  createdAt: "2026-09-23T00:00:00.000Z",
};

const sampleDoc: Note = {
  id: "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec501",
  title: "Spec 34",
  content: "# Spec",
  tags: ["spec"],
  projectId: project.id,
  kind: "spec",
  status: "draft",
  shareToken: null,
  sharedAt: null,
  commentsEnabled: true,
  createdAt: "2026-12-17T10:00:00.000Z",
  updatedAt: "2026-12-17T10:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUser.mockResolvedValue({
    id: "user-1",
    email: "dev@example.com",
    name: "Dev",
    avatarUrl: null,
  });
});

function renderPage(searchParams: Record<string, string> = {}) {
  return DevBoardProjectDocsPage({
    params: Promise.resolve({ projectId: project.id }),
    searchParams: Promise.resolve(searchParams),
  });
}

describe("DevBoardProjectDocsPage", () => {
  it("calls notFound when the project does not exist", async () => {
    mocks.getProject.mockResolvedValue(null);

    await expect(renderPage()).rejects.toThrow("NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledOnce();
    expect(mocks.listDocs).not.toHaveBeenCalled();
  });

  it("loads docs filtered to the project and fetches selected doc comments", async () => {
    mocks.getProject.mockResolvedValue(project);
    mocks.listDocs.mockResolvedValue({ docs: [sampleDoc], tags: ["spec"] });
    mocks.getNote.mockResolvedValue(sampleDoc);
    mocks.listComments.mockResolvedValue([]);
    mocks.getShare.mockResolvedValue({ shareToken: null, sharedAt: null, sharedDocCount: 0 });

    await renderPage({ kind: "spec" });

    expect(mocks.listDocs).toHaveBeenCalledWith(
      expect.objectContaining({
        project: project.id,
        kind: "spec",
      }),
    );
    expect(mocks.listComments).toHaveBeenCalledWith(sampleDoc.id);
    expect(mocks.getShare).toHaveBeenCalledWith(project.id);
  });
});
