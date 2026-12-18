import { describe, expect, it } from "vitest";

import { parseNoteFilters } from "./note-filters";

const projectId = "92acfbba-6bc4-456a-96eb-965ce5b090fd";
const docId = "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec501";

describe("parseNoteFilters", () => {
  it("returns defaults for empty params", () => {
    expect(parseNoteFilters({})).toEqual({
      q: "",
      tag: "all",
      project: "all",
      kind: "all",
      status: "all",
      doc: undefined,
    });
  });

  it("reads q, tag, project, kind, status and selected doc", () => {
    expect(
      parseNoteFilters({
        q: " expo ",
        tag: "rn-0.76",
        project: projectId,
        kind: "spec",
        status: "in_review",
        doc: docId,
      }),
    ).toEqual({
      q: "expo",
      tag: "rn-0.76",
      project: projectId,
      kind: "spec",
      status: "in_review",
      doc: docId,
    });
  });

  it("falls back per-field on invalid project, kind, status or doc without dropping valid filters", () => {
    expect(parseNoteFilters({ q: "expo", project: "nope" })).toEqual({
      q: "expo",
      tag: "all",
      project: "all",
      kind: "all",
      status: "all",
      doc: undefined,
    });
    expect(parseNoteFilters({ kind: "spec", doc: "not-a-uuid" })).toEqual({
      q: "",
      tag: "all",
      project: "all",
      kind: "spec",
      status: "all",
      doc: undefined,
    });
    expect(parseNoteFilters({ kind: "wiki", status: "archived" })).toEqual({
      q: "",
      tag: "all",
      project: "all",
      kind: "all",
      status: "all",
      doc: undefined,
    });
  });
});
