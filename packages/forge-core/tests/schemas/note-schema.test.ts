import { describe, expect, it } from "vitest";
import {
  noteCommentCreateSchema,
  parseNoteCreateInput,
  parseNoteUpdateInput,
  shareTokenSchema,
} from "../../src/note-schema.js";

const projectId = "92acfbba-6bc4-456a-96eb-965ce5b090fd";

describe("parseNoteCreateInput", () => {
  it("applies defaults for tags, kind and status on regular notes", () => {
    expect(
      parseNoteCreateInput({ title: "Expo SDK 52", content: "Use `expo-router` v4." }),
    ).toEqual({
      title: "Expo SDK 52",
      content: "Use `expo-router` v4.",
      tags: [],
      kind: "note",
      status: null,
    });
  });

  it("defaults status to draft when creating a spec without explicit status", () => {
    expect(
      parseNoteCreateInput({
        title: "Auth Architecture",
        content: "# Overview",
        kind: "spec",
      }),
    ).toEqual({
      title: "Auth Architecture",
      content: "# Overview",
      tags: [],
      kind: "spec",
      status: "draft",
    });
  });

  it("keeps explicit status on specs and null default on meeting/decision", () => {
    expect(
      parseNoteCreateInput({
        title: "Auth Architecture",
        content: "# Overview",
        kind: "spec",
        status: "in_review",
      }),
    ).toEqual({
      title: "Auth Architecture",
      content: "# Overview",
      tags: [],
      kind: "spec",
      status: "in_review",
    });

    expect(
      parseNoteCreateInput({
        title: "Auth Architecture",
        content: "# Overview",
        kind: "spec",
        status: null,
      }),
    ).toEqual({
      title: "Auth Architecture",
      content: "# Overview",
      tags: [],
      kind: "spec",
      status: null,
    });

    expect(
      parseNoteCreateInput({
        title: "ADR 001",
        content: "Use Supabase RPCs.",
        kind: "decision",
      }),
    ).toEqual({
      title: "ADR 001",
      content: "Use Supabase RPCs.",
      tags: [],
      kind: "decision",
      status: null,
    });
  });

  it("normalizes tags and accepts a project id", () => {
    expect(
      parseNoteCreateInput({
        title: "Expo SDK 52",
        content: "Body",
        tags: [" RN-0.76 ", "rn-0.76", "", "Expo"],
        projectId,
      }),
    ).toEqual({
      title: "Expo SDK 52",
      content: "Body",
      tags: ["rn-0.76", "expo"],
      projectId,
      kind: "note",
      status: null,
    });
  });

  it("rejects short title, empty content, non-uuid project id, invalid kind and invalid status", () => {
    expect(parseNoteCreateInput({ title: "x", content: "Body" })).toEqual({
      error: "Title must be at least 2 characters.",
    });
    expect(parseNoteCreateInput({ title: "Valid", content: "" })).toEqual({
      error: "Content is required.",
    });
    expect(parseNoteCreateInput({ title: "Valid", content: "Body", projectId: "nope" })).toEqual({
      error: "Project id must be a valid UUID.",
    });
    expect(parseNoteCreateInput({ title: "Valid", content: "Body", kind: "wiki" })).toEqual({
      error: expect.stringMatching(/note|spec|meeting|decision/),
    });
    expect(parseNoteCreateInput({ title: "Valid", content: "Body", status: "archived" })).toEqual({
      error: expect.stringMatching(/draft|in_review|approved/),
    });
  });
});

describe("parseNoteUpdateInput", () => {
  it("accepts null projectId to unlink and kind/status updates", () => {
    expect(parseNoteUpdateInput({ projectId: null })).toEqual({ projectId: null });
    expect(parseNoteUpdateInput({ kind: "spec", status: "approved" })).toEqual({
      kind: "spec",
      status: "approved",
    });
    expect(parseNoteUpdateInput({ status: null })).toEqual({ status: null });
  });

  it("rejects an update without fields", () => {
    expect(parseNoteUpdateInput({})).toEqual({ error: "Provide at least one field to update." });
  });
});

describe("noteCommentCreateSchema", () => {
  it("trims and accepts valid authorName and body", () => {
    expect(
      noteCommentCreateSchema.parse({ authorName: "  Ada Lovelace  ", body: "  Looks great!  " }),
    ).toEqual({ authorName: "Ada Lovelace", body: "Looks great!" });
  });

  it("rejects short authorName or empty body", () => {
    expect(noteCommentCreateSchema.safeParse({ authorName: "A", body: "Hi" }).success).toBe(false);
    expect(noteCommentCreateSchema.safeParse({ authorName: "   ", body: "Hi" }).success).toBe(
      false,
    );
    expect(noteCommentCreateSchema.safeParse({ authorName: "Ada", body: "   " }).success).toBe(
      false,
    );
  });

  it("enforces max length boundaries on authorName (80) and body (4000)", () => {
    expect(
      noteCommentCreateSchema.safeParse({ authorName: "a".repeat(80), body: "b".repeat(4000) })
        .success,
    ).toBe(true);
    expect(
      noteCommentCreateSchema.safeParse({ authorName: "a".repeat(81), body: "Valid" }).success,
    ).toBe(false);
    expect(
      noteCommentCreateSchema.safeParse({ authorName: "Ada", body: "b".repeat(4001) }).success,
    ).toBe(false);
  });
});

describe("shareTokenSchema", () => {
  it("accepts a 48-char hex token and rejects short or malformed tokens", () => {
    const valid = "a".repeat(48);
    expect(shareTokenSchema.safeParse(valid).success).toBe(true);
    expect(shareTokenSchema.safeParse("short").success).toBe(false);
    expect(shareTokenSchema.safeParse("z".repeat(48)).success).toBe(false);
  });
});
