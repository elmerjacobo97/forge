import { describe, expect, it } from "vitest";
import { parseWorkLogCreateInput, parseWorkLogUpdateInput } from "../../src/work-log-schema.js";

const projectId = "92acfbba-6bc4-456a-96eb-965ce5b090fd";

describe("parseWorkLogCreateInput", () => {
  it("applies default kind and empty participants", () => {
    expect(parseWorkLogCreateInput({ summary: "  Weekly sync  " })).toEqual({
      summary: "Weekly sync",
      kind: "other",
      participants: [],
    });
  });

  it("normalizes participants and accepts optional fields", () => {
    const occurredAt = new Date(Date.now() - 60_000).toISOString();
    expect(
      parseWorkLogCreateInput({
        summary: "Architecture review",
        kind: "review",
        projectId,
        durationMinutes: 45,
        participants: [" Alice ", "alice", "", "Bob"],
        notes: "Reviewed migration plan.",
        occurredAt,
      }),
    ).toEqual({
      summary: "Architecture review",
      kind: "review",
      projectId,
      durationMinutes: 45,
      participants: ["alice", "bob"],
      notes: "Reviewed migration plan.",
      occurredAt,
    });
  });

  it("rejects invalid summary, durationMinutes out of 1..1440, and future occurredAt", () => {
    expect(parseWorkLogCreateInput({ summary: " x " })).toEqual({
      error: "Summary must be at least 2 characters.",
    });
    expect(parseWorkLogCreateInput({ summary: "Valid", durationMinutes: 0 })).toEqual({
      error: "Duration must be between 1 and 1440 minutes.",
    });
    expect(parseWorkLogCreateInput({ summary: "Valid", durationMinutes: 1441 })).toEqual({
      error: "Duration must be between 1 and 1440 minutes.",
    });
    expect(parseWorkLogCreateInput({ summary: "Valid", durationMinutes: 12.5 })).toEqual({
      error: "Duration must be a whole number of minutes.",
    });

    const futureIso = new Date(Date.now() + 5 * 60_000).toISOString();
    expect(parseWorkLogCreateInput({ summary: "Valid", occurredAt: futureIso })).toEqual({
      error: "Occurred time cannot be in the future.",
    });
  });
});

describe("parseWorkLogUpdateInput", () => {
  it("accepts nullable fields and normalizes add/remove participants", () => {
    expect(
      parseWorkLogUpdateInput({
        projectId: null,
        durationMinutes: null,
        addParticipants: [" Carlos ", "carlos"],
        removeParticipants: [" Alice "],
      }),
    ).toEqual({
      projectId: null,
      durationMinutes: null,
      addParticipants: ["carlos"],
      removeParticipants: ["alice"],
    });
  });

  it("rejects empty updates and conflicting participants fields", () => {
    expect(parseWorkLogUpdateInput({})).toEqual({
      error: "Provide at least one field to update.",
    });
    expect(
      parseWorkLogUpdateInput({
        participants: ["alice"],
        addParticipants: ["bob"],
      }),
    ).toEqual({
      error: "Cannot combine participants with addParticipants or removeParticipants.",
    });
    expect(
      parseWorkLogUpdateInput({
        participants: ["alice"],
        removeParticipants: ["bob"],
      }),
    ).toEqual({
      error: "Cannot combine participants with addParticipants or removeParticipants.",
    });
  });

  it("rejects future occurredAt on update", () => {
    const futureIso = new Date(Date.now() + 5 * 60_000).toISOString();
    expect(parseWorkLogUpdateInput({ occurredAt: futureIso })).toEqual({
      error: "Occurred time cannot be in the future.",
    });
  });
});
