import { describe, expect, it } from "vitest";
import {
  parseJournalEntryCreateInput,
  parseJournalEntryUpdateInput,
  parseWeekLogInput,
} from "../../src/journal-schema.js";

const projectId = "d7f1ce67-cf72-4f8e-8545-f0d2fb4ec501";

describe("parseJournalEntryCreateInput", () => {
  it("accepts a valid entry and trims the body", () => {
    expect(
      parseJournalEntryCreateInput({
        kind: "task",
        body: "  Fixed login  ",
        entryDate: "2026-11-10",
        projectId,
      }),
    ).toEqual({ kind: "task", body: "Fixed login", entryDate: "2026-11-10", projectId });
  });

  it("rejects an empty or too long body", () => {
    expect(parseJournalEntryCreateInput({ kind: "task", body: "   " })).toHaveProperty("error");
    expect(parseJournalEntryCreateInput({ kind: "task", body: "a".repeat(2001) })).toHaveProperty(
      "error",
    );
  });

  it("rejects an unknown kind", () => {
    expect(parseJournalEntryCreateInput({ kind: "call", body: "x" })).toHaveProperty("error");
  });

  it("rejects a project id that is not a UUID and an invalid date", () => {
    expect(
      parseJournalEntryCreateInput({ kind: "other", body: "x", projectId: "nope" }),
    ).toHaveProperty("error");
    expect(
      parseJournalEntryCreateInput({ kind: "other", body: "x", entryDate: "2026-02-31" }),
    ).toHaveProperty("error");
  });

  it("allows a null project id to unlink", () => {
    expect(parseJournalEntryCreateInput({ kind: "other", body: "x", projectId: null })).toEqual({
      kind: "other",
      body: "x",
      projectId: null,
    });
  });
});

describe("parseJournalEntryUpdateInput", () => {
  it("requires at least one field", () => {
    expect(parseJournalEntryUpdateInput({})).toEqual({
      error: "Provide at least one field to update.",
    });
  });

  it("accepts a partial update", () => {
    expect(parseJournalEntryUpdateInput({ kind: "meeting" })).toEqual({ kind: "meeting" });
  });
});

describe("parseWeekLogInput", () => {
  it("accepts a Monday", () => {
    expect(parseWeekLogInput({ weekStart: "2026-11-09" })).toEqual({ weekStart: "2026-11-09" });
  });

  it("rejects a day that is not Monday", () => {
    expect(parseWeekLogInput({ weekStart: "2026-11-10" })).toEqual({
      error: "Week start must be a Monday.",
    });
  });

  it("rejects an invalid IANA time zone", () => {
    expect(parseWeekLogInput({ weekStart: "2026-11-09", timeZone: "Mars/Olympus" })).toEqual({
      error: "Time zone must be a valid IANA name.",
    });
  });

  it("accepts a valid IANA time zone", () => {
    expect(parseWeekLogInput({ weekStart: "2026-11-09", timeZone: "America/Lima" })).toEqual({
      weekStart: "2026-11-09",
      timeZone: "America/Lima",
    });
  });
});
