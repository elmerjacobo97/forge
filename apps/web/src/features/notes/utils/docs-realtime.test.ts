import { describe, expect, it } from "vitest";

import { parseDocChange, parseDocCommentChange } from "./docs-realtime";

const docRow = {
  id: "11111111-1111-4111-8111-111111111111",
  project_id: "92acfbba-6bc4-456a-96eb-965ce5b090fd",
  title: "Architecture Spec",
  kind: "spec",
  status: "in_review",
  updated_at: "2026-12-18T20:15:00+00:00",
};

const commentRow = {
  id: "22222222-2222-4222-8222-222222222222",
  note_id: docRow.id,
  author_name: "Ada Lovelace",
  body: "Looks great — one question on retries.",
  section_id: null,
  section_title: null,
  resolved_at: null,
  created_at: "2026-12-18T20:16:00+00:00",
};

describe("docs-realtime", () => {
  it("parses doc insert, update, and delete payloads", () => {
    for (const action of ["insert", "update", "delete"] as const) {
      expect(parseDocChange({ action, doc: docRow })).toEqual({
        action,
        doc: {
          id: docRow.id,
          projectId: docRow.project_id,
          title: docRow.title,
          kind: "spec",
          status: "in_review",
          updatedAt: docRow.updated_at,
        },
      });
    }
  });

  it("parses doc payloads with nullable project_id and status", () => {
    expect(
      parseDocChange({
        action: "insert",
        doc: { ...docRow, project_id: null, kind: "note", status: null },
      }),
    ).toMatchObject({
      action: "insert",
      doc: { projectId: null, kind: "note", status: null },
    });
  });

  it("parses comment insert, update, and delete payloads", () => {
    for (const action of ["insert", "update", "delete"] as const) {
      expect(parseDocCommentChange({ action, comment: commentRow })).toEqual({
        action,
        comment: {
          id: commentRow.id,
          noteId: commentRow.note_id,
          authorName: commentRow.author_name,
          body: commentRow.body,
          sectionId: null,
          sectionTitle: null,
          resolvedAt: null,
          createdAt: commentRow.created_at,
        },
      });
    }
  });

  it("returns null for malformed doc or comment payloads", () => {
    expect(parseDocChange(null)).toBeNull();
    expect(parseDocChange({ action: "moved", doc: docRow })).toBeNull();
    expect(parseDocChange({ action: "insert", doc: { ...docRow, kind: "unknown" } })).toBeNull();
    expect(parseDocCommentChange({ action: "insert", comment: { id: "c1" } })).toBeNull();
  });
});
