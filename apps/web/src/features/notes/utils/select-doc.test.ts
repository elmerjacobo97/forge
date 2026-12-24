import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getNote: vi.fn() }));
vi.mock("../services/notes-service", () => ({ notesService: { getNote: mocks.getNote } }));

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

const notes = [makeDoc("first"), makeDoc("second")];

beforeEach(() => vi.clearAllMocks());

describe("selectDoc", () => {
  it("opens the first doc without a link and the listed doc with one", async () => {
    expect((await selectDoc({ docId: undefined, notes }))?.id).toBe("first");
    expect((await selectDoc({ docId: "second", notes }))?.id).toBe("second");
    expect(mocks.getNote).not.toHaveBeenCalled();
  });

  it("loads a linked doc that is outside the list", async () => {
    mocks.getNote.mockResolvedValue(makeDoc("older"));
    expect((await selectDoc({ docId: "older", notes }))?.id).toBe("older");
  });

  it("falls back when the doc is gone or belongs to another project", async () => {
    mocks.getNote.mockResolvedValueOnce(null);
    expect((await selectDoc({ docId: "gone", notes }))?.id).toBe("first");

    mocks.getNote.mockResolvedValueOnce(makeDoc("other", "project-2"));
    const selected = await selectDoc({ docId: "other", notes, projectId: "project-1" });
    expect(selected?.id).toBe("first");
  });
});
