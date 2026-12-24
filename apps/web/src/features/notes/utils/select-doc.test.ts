import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getNote: vi.fn(), listComments: vi.fn() }));
vi.mock("../services/notes-service", () => ({ notesService: mocks }));

import type { Note } from "../types";
import { selectDoc } from "./select-doc";

function makeDoc(id: string, projectId: string | null = null): Note {
  return {
    id,
    title: id,
    content: "Body",
    tags: [],
    projectId,
    kind: "note",
    status: null,
    shareToken: null,
    sharedAt: null,
    commentsEnabled: true,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
  };
}

const docs = [makeDoc("first"), makeDoc("second")];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getNote.mockImplementation(async (id: string) => makeDoc(id));
  mocks.listComments.mockResolvedValue([]);
});

describe("selectDoc", () => {
  it("loads the first doc without a link and the linked doc with one", async () => {
    expect((await selectDoc({ docId: undefined, docs })).selectedDoc?.id).toBe("first");
    expect((await selectDoc({ docId: "outside-the-list", docs })).selectedDoc?.id).toBe(
      "outside-the-list",
    );
    expect(mocks.listComments).toHaveBeenLastCalledWith("outside-the-list");
  });

  it("falls back when the doc is gone or belongs to another project", async () => {
    mocks.getNote.mockResolvedValueOnce(null);
    expect((await selectDoc({ docId: "gone", docs })).selectedDoc?.id).toBe("first");

    mocks.getNote.mockResolvedValueOnce(makeDoc("other", "project-2"));
    const { selectedDoc } = await selectDoc({ docId: "other", docs, projectId: "project-1" });
    expect(selectedDoc?.id).toBe("first");
  });

  it("opens nothing when there are no docs", async () => {
    expect(await selectDoc({ docId: undefined, docs: [] })).toEqual({
      selectedDoc: null,
      comments: [],
    });
  });
});
