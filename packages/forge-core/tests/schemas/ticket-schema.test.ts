import { describe, expect, it } from "vitest";
import {
  parseColumnId,
  parseDurationMs,
  parsePriority,
  parseTicketCommentInput,
  parseTicketCreateInput,
  parseTicketMoveInput,
  parseTicketReportInput,
  parseTicketTimeAdjustInput,
  parseTicketUpdateInput,
} from "../../src/ticket-schema.js";

describe("parseTicketCreateInput", () => {
  it("accepts a valid ticket payload", () => {
    const result = parseTicketCreateInput({
      projectId: "proj1",
      title: "Ship CLI tickets",
      description: "CRUD + move",
      priority: "med",
      column: "backlog",
    });

    expect(result).toEqual({
      projectId: "proj1",
      title: "Ship CLI tickets",
      description: "CRUD + move",
      priority: "med",
      column: "backlog",
    });
  });

  it("accepts empty description and trims title and projectId", () => {
    const result = parseTicketCreateInput({
      projectId: "  proj1  ",
      title: "  Fix bug  ",
      description: "",
      priority: "high",
      column: "todo",
    });

    expect(result).toEqual({
      projectId: "proj1",
      title: "Fix bug",
      description: "",
      priority: "high",
      column: "todo",
    });
  });

  it("trims and validates the optional responsible name", () => {
    expect(
      parseTicketCreateInput({
        projectId: "p1",
        title: "Ship",
        description: "",
        priority: "med",
        column: "backlog",
        responsibleName: "  Ada Lovelace  ",
      }),
    ).toMatchObject({ responsibleName: "Ada Lovelace" });
    expect(
      parseTicketCreateInput({
        projectId: "p1",
        title: "Ship",
        description: "",
        priority: "med",
        column: "backlog",
        responsibleName: "x".repeat(121),
      }),
    ).toHaveProperty("error");
  });

  it("rejects empty title, unknown priority, and invalid column", () => {
    const result = parseTicketCreateInput({
      projectId: "proj1",
      title: "   ",
      description: "ok",
      priority: "urgent",
      column: "archive",
    });

    expect(result).toHaveProperty("error");
    if (!("error" in result)) throw new Error("expected validation error");
    expect(result.error).toContain("Title is required.");
    expect(result.error).toContain("Priority must be one of:");
    expect(result.error).toContain("Column must be one of:");
  });

  it("rejects title longer than 120 and description longer than 2000", () => {
    const result = parseTicketCreateInput({
      projectId: "proj1",
      title: "x".repeat(121),
      description: "y".repeat(2001),
      priority: "low",
      column: "done",
    });

    expect(result).toHaveProperty("error");
    if (!("error" in result)) throw new Error("expected validation error");
    expect(result.error).toContain("Title must be at most 120 characters.");
    expect(result.error).toContain("Description must be at most 2000 characters.");
  });

  it("requires project id and title with clear messages", () => {
    const result = parseTicketCreateInput({});

    expect(result).toHaveProperty("error");
    if (!("error" in result)) throw new Error("expected validation error");
    expect(result.error).toContain("Project id is required (--project-id).");
    expect(result.error).toContain("Title is required (--title).");
  });

  it("rejects empty project id", () => {
    const result = parseTicketCreateInput({
      projectId: "   ",
      title: "Ship",
      description: "",
      priority: "med",
      column: "backlog",
    });

    expect(result).toHaveProperty("error");
    if (!("error" in result)) throw new Error("expected validation error");
    expect(result.error).toContain("Project id is required (--project-id).");
  });
});

describe("ticket planning fields", () => {
  it("accepts complexity and ordered offset timestamps, including equal instants", () => {
    expect(
      parseTicketCreateInput({
        projectId: "p1",
        title: "Plan release",
        description: "",
        priority: "med",
        column: "todo",
        startDate: "2026-09-28T21:29:00-06:00",
        dueDate: "2026-09-29T03:29:00Z",
        complexity: "high",
      }),
    ).toMatchObject({
      startDate: "2026-09-28T21:29:00-06:00",
      dueDate: "2026-09-29T03:29:00Z",
      complexity: "high",
    });
  });

  it("rejects invalid complexity, offsetless or impossible dates, and reversed ranges", () => {
    const base = {
      projectId: "p1",
      title: "Plan release",
      description: "",
      priority: "med",
      column: "todo",
    };

    for (const payload of [
      { ...base, complexity: "urgent" },
      { ...base, startDate: "2026-09-28T21:29:00" },
      { ...base, startDate: "2026-02-30T21:29:00Z" },
      {
        ...base,
        startDate: "2026-09-29T05:30:00Z",
        dueDate: "2026-09-29T03:29:00Z",
      },
    ]) {
      expect(parseTicketCreateInput(payload)).toHaveProperty("error");
    }
  });
});

describe("parseTicketUpdateInput", () => {
  it("accepts a partial update", () => {
    const result = parseTicketUpdateInput({ title: "Updated title" });
    expect(result).toEqual({ title: "Updated title" });
  });

  it("rejects an empty update", () => {
    const result = parseTicketUpdateInput({});
    expect(result).toHaveProperty("error");
    if (!("error" in result)) throw new Error("expected validation error");
    expect(result.error).toContain("Provide at least one field to update");
  });

  it("supports setting or clearing responsibility and rejects conflicting flags", () => {
    expect(parseTicketUpdateInput({ responsibleName: " Ada " })).toEqual({
      responsibleName: "Ada",
    });
    expect(parseTicketUpdateInput({ clearResponsible: true })).toEqual({
      clearResponsible: true,
    });
    expect(
      parseTicketUpdateInput({ responsibleName: "Ada", clearResponsible: true }),
    ).toHaveProperty("error");
  });

  it("rejects invalid priority in a partial update", () => {
    const result = parseTicketUpdateInput({ priority: "critical" });
    expect(result).toHaveProperty("error");
    if (!("error" in result)) throw new Error("expected validation error");
    expect(result.error).toContain("Priority must be one of:");
  });

  it("accepts partial planning updates and explicit clear actions", () => {
    expect(
      parseTicketUpdateInput({
        startDate: "2026-09-28T21:29:00-06:00",
        clearDueDate: true,
        clearComplexity: true,
      }),
    ).toEqual({
      startDate: "2026-09-28T21:29:00-06:00",
      clearDueDate: true,
      clearComplexity: true,
    });
  });

  it("rejects reversed planning updates and set/clear conflicts", () => {
    expect(
      parseTicketUpdateInput({
        startDate: "2026-09-29T05:30:00Z",
        dueDate: "2026-09-29T03:29:00Z",
      }),
    ).toHaveProperty("error");
    expect(
      parseTicketUpdateInput({ startDate: "2026-09-28T21:29:00-06:00", clearStartDate: true }),
    ).toHaveProperty("error");
  });
});

describe("parseTicketMoveInput", () => {
  it("accepts a valid move", () => {
    expect(parseTicketMoveInput({ id: "ticket1", column: "in_progress" })).toEqual({
      id: "ticket1",
      column: "in_progress",
    });
    expect(parseTicketMoveInput({ id: "ticket1", column: "validation" })).toEqual({
      id: "ticket1",
      column: "validation",
    });
  });

  it("rejects empty id and invalid column", () => {
    const result = parseTicketMoveInput({ id: "  ", column: "nope" });
    expect(result).toHaveProperty("error");
    if (!("error" in result)) throw new Error("expected validation error");
    expect(result.error).toContain("Ticket id is required.");
    expect(result.error).toContain("Column must be one of:");
  });
});

describe("ticket handoff fields", () => {
  it("accepts branch and prUrl in update and move", () => {
    expect(
      parseTicketUpdateInput({
        branch: "spec-17-agent-ticket-loop",
        prUrl: "https://github.com/acme/forge/pull/17",
      }),
    ).toEqual({
      branch: "spec-17-agent-ticket-loop",
      prUrl: "https://github.com/acme/forge/pull/17",
    });

    expect(
      parseTicketMoveInput({
        id: "ticket1",
        column: "review",
        branch: "spec-17-agent-ticket-loop",
        prUrl: "http://example.com/pr/1",
      }),
    ).toEqual({
      id: "ticket1",
      column: "review",
      branch: "spec-17-agent-ticket-loop",
      prUrl: "http://example.com/pr/1",
    });
  });

  it("accepts the clear flags on their own", () => {
    expect(parseTicketUpdateInput({ clearBranch: true, clearPrUrl: true })).toEqual({
      clearBranch: true,
      clearPrUrl: true,
    });

    expect(
      parseTicketMoveInput({
        id: "ticket1",
        column: "review",
        clearBranch: true,
      }),
    ).toEqual({ id: "ticket1", column: "review", clearBranch: true });
  });

  it("trims branch and prUrl values", () => {
    expect(
      parseTicketUpdateInput({
        branch: "  dev/handoff  ",
        prUrl: "  https://example.com/pr/2  ",
      }),
    ).toEqual({
      branch: "dev/handoff",
      prUrl: "https://example.com/pr/2",
    });
  });

  it("rejects empty and oversized branch values", () => {
    const empty = parseTicketUpdateInput({ branch: "   " });
    expect(empty).toHaveProperty("error");
    if (!("error" in empty)) throw new Error("expected validation error");
    expect(empty.error).toContain("Branch must be at least 1 character.");

    const long = parseTicketMoveInput({
      id: "ticket1",
      column: "review",
      branch: "x".repeat(201),
    });
    expect(long).toHaveProperty("error");
    if (!("error" in long)) throw new Error("expected validation error");
    expect(long.error).toContain("Branch must be at most 200 characters.");
  });

  it("rejects non-http prUrl and prUrl over 2048 characters", () => {
    const invalid = parseTicketUpdateInput({ prUrl: "ftp://example.com/pr/1" });
    expect(invalid).toHaveProperty("error");
    if (!("error" in invalid)) throw new Error("expected validation error");
    expect(invalid.error).toContain("PR URL must start with http:// or https://.");

    const long = parseTicketUpdateInput({
      prUrl: `https://example.com/${"x".repeat(2049)}`,
    });
    expect(long).toHaveProperty("error");
    if (!("error" in long)) throw new Error("expected validation error");
    expect(long.error).toContain("PR URL must be at most 2048 characters.");
  });

  it("keeps rejecting an empty update", () => {
    const result = parseTicketUpdateInput({});
    expect(result).toHaveProperty("error");
    if (!("error" in result)) throw new Error("expected validation error");
    expect(result.error).toContain("Provide at least one field to update");
  });
});

describe("parseTicketCommentInput", () => {
  it("accepts a body and defaults author to user", () => {
    expect(parseTicketCommentInput({ body: "Ready for review" })).toEqual({
      body: "Ready for review",
      author: "user",
    });
  });

  it("accepts an explicit agent author and trims the body", () => {
    expect(parseTicketCommentInput({ body: "  Handoff complete  ", author: "agent" })).toEqual({
      body: "Handoff complete",
      author: "agent",
    });
  });

  it("rejects a missing body, invalid author, and body over 5000", () => {
    const missing = parseTicketCommentInput({});
    expect(missing).toHaveProperty("error");
    if (!("error" in missing)) throw new Error("expected validation error");
    expect(missing.error).toContain("Comment body is required (--body).");

    const author = parseTicketCommentInput({ body: "hi", author: "bot" });
    expect(author).toHaveProperty("error");
    if (!("error" in author)) throw new Error("expected validation error");
    expect(author.error).toContain("Author must be one of:");

    const long = parseTicketCommentInput({ body: "x".repeat(5001) });
    expect(long).toHaveProperty("error");
    if (!("error" in long)) throw new Error("expected validation error");
    expect(long.error).toContain("Comment body must be at most 5000 characters.");
  });
});

describe("parseTicketReportInput", () => {
  it("defaults to a 7-day rolling window", () => {
    expect(parseTicketReportInput({})).toEqual({ days: 7 });
  });

  it("coerces days and passes through window options", () => {
    expect(
      parseTicketReportInput({
        days: "14",
        since: "2026-09-01T00:00:00Z",
        until: "2026-09-08T00:00:00Z",
        projectId: "proj1",
        columns: ["review", "done"],
      }),
    ).toEqual({
      days: 14,
      since: "2026-09-01T00:00:00Z",
      until: "2026-09-08T00:00:00Z",
      projectId: "proj1",
      columns: ["review", "done"],
    });
  });

  it("rejects invalid days, dates, and unknown columns", () => {
    for (const days of ["0", "91", "abc", "1.5"]) {
      const result = parseTicketReportInput({ days });
      expect(result).toHaveProperty("error");
      if (!("error" in result)) throw new Error("expected validation error");
      expect(result.error).toContain("Days");
    }

    const date = parseTicketReportInput({ days: "7", since: "not-a-date" });
    expect(date).toHaveProperty("error");
    if (!("error" in date)) throw new Error("expected validation error");
    expect(date.error).toContain("Date must be a valid ISO 8601 timestamp.");

    const column = parseTicketReportInput({ days: "7", columns: ["blocked"] });
    expect(column).toHaveProperty("error");
    if (!("error" in column)) throw new Error("expected validation error");
    expect(column.error).toContain("Column must be one of:");
  });

  it("rejects --since later than --until", () => {
    const result = parseTicketReportInput({
      days: "7",
      since: "2026-09-08T00:00:00Z",
      until: "2026-09-01T00:00:00Z",
    });

    expect(result).toHaveProperty("error");
    if (!("error" in result)) throw new Error("expected validation error");
    expect(result.error).toContain("--since must be earlier than --until.");
  });

  it("rejects an empty project id", () => {
    const result = parseTicketReportInput({ days: "7", projectId: "   " });
    expect(result).toHaveProperty("error");
    if (!("error" in result)) throw new Error("expected validation error");
    expect(result.error).toContain("Project id must not be empty.");
  });
});

describe("parseColumnId / parsePriority", () => {
  it("accepts valid enums", () => {
    expect(parseColumnId("review")).toBe("review");
    expect(parsePriority("low")).toBe("low");
  });

  it("rejects invalid enums", () => {
    const column = parseColumnId("blocked");
    expect(column).toHaveProperty("error");
    if (typeof column !== "object" || !("error" in column)) {
      throw new Error("expected validation error");
    }
    expect(column.error).toContain("Column must be one of:");

    const priority = parsePriority("medium");
    expect(priority).toHaveProperty("error");
    if (typeof priority !== "object" || !("error" in priority)) {
      throw new Error("expected validation error");
    }
    expect(priority.error).toContain("Priority must be one of:");
  });
});

describe("parseDurationMs", () => {
  it("parses hours and minutes with required units", () => {
    expect(parseDurationMs("30m")).toBe(1_800_000);
    expect(parseDurationMs("90m")).toBe(5_400_000);
    expect(parseDurationMs("1h")).toBe(3_600_000);
    expect(parseDurationMs("1h30m")).toBe(5_400_000);
    expect(parseDurationMs("2h")).toBe(7_200_000);
    expect(parseDurationMs("0m")).toBe(0);
  });

  it("is case-insensitive and trims surrounding whitespace", () => {
    expect(parseDurationMs(" 1H30M ")).toBe(5_400_000);
  });

  it("rejects empty, unit-less, fractional and malformed values", () => {
    for (const value of ["", "90", "1h30", "1.5h", "-30m", "1h 30m", "1m30h", "abc"]) {
      expect(parseDurationMs(value)).toEqual({ error: "Duration must look like 1h30m or 90m." });
    }
  });
});

describe("parseTicketTimeAdjustInput", () => {
  it("accepts --set and converts the duration to milliseconds", () => {
    expect(parseTicketTimeAdjustInput({ id: "ticket1", set: "1h30m" })).toEqual({
      id: "ticket1",
      set: 5_400_000,
    });
  });

  it("accepts --set-total and converts the duration to milliseconds", () => {
    expect(parseTicketTimeAdjustInput({ id: "ticket1", setTotal: "20m" })).toEqual({
      id: "ticket1",
      setTotal: 1_200_000,
    });
  });

  it("accepts --remove-last", () => {
    expect(parseTicketTimeAdjustInput({ id: "ticket1", removeLast: true })).toEqual({
      id: "ticket1",
      removeLast: true,
    });
  });

  it("accepts --stop-at with an ISO timestamp", () => {
    expect(
      parseTicketTimeAdjustInput({ id: "ticket1", stopAt: "2026-09-12T20:00:00.000Z" }),
    ).toEqual({ id: "ticket1", stopAt: "2026-09-12T20:00:00.000Z" });
  });

  it("accepts --stop-with and rejects zero or conflicting use", () => {
    expect(parseTicketTimeAdjustInput({ id: "ticket1", stopWith: "3h" })).toEqual({
      id: "ticket1",
      stopWith: 10_800_000,
    });
    expect(parseTicketTimeAdjustInput({ id: "ticket1", stopWith: "0m" })).toHaveProperty("error");
    expect(
      parseTicketTimeAdjustInput({ id: "ticket1", stopWith: "1h", stopAt: "now" }),
    ).toHaveProperty("error");
  });

  it("normalizes --stop-at now to the current ISO timestamp", () => {
    const before = Date.now();
    const result = parseTicketTimeAdjustInput({ id: "ticket1", stopAt: "NOW" });
    if (!("stopAt" in result)) throw new Error("expected stopAt output");

    const parsedMs = Date.parse(result.stopAt);
    expect(parsedMs).toBeGreaterThanOrEqual(before);
    expect(parsedMs).toBeLessThanOrEqual(Date.now());
  });

  it("requires exactly one action flag", () => {
    for (const payload of [
      { id: "ticket1" },
      { id: "ticket1", set: "1h", removeLast: true },
      { id: "ticket1", setTotal: "20m", removeLast: true },
      { id: "ticket1", set: "1h", setTotal: "20m" },
      { id: "ticket1", removeLast: true, stopAt: "now" },
      { id: "ticket1", set: "1h", stopAt: "now" },
      { id: "ticket1", setTotal: "20m", stopAt: "now" },
      { id: "ticket1", set: "1h", removeLast: true, stopAt: "now" },
    ]) {
      const result = parseTicketTimeAdjustInput(payload);
      expect(result).toHaveProperty("error");
      if (!("error" in result)) throw new Error("expected validation error");
      expect(result.error).toContain(
        "Provide exactly one of --set, --set-total, --remove-last, --stop-at, --stop-with, --add, --update-entry or --delete-entry.",
      );
    }
  });

  it("rejects invalid durations, stop times and ids", () => {
    const duration = parseTicketTimeAdjustInput({ id: "ticket1", set: "90" });
    expect(duration).toHaveProperty("error");
    if (!("error" in duration)) throw new Error("expected validation error");
    expect(duration.error).toContain("Duration must look like 1h30m or 90m.");

    const totalDuration = parseTicketTimeAdjustInput({ id: "ticket1", setTotal: "90" });
    expect(totalDuration).toHaveProperty("error");
    if (!("error" in totalDuration)) throw new Error("expected validation error");
    expect(totalDuration.error).toContain("Duration must look like 1h30m or 90m.");

    const stopAt = parseTicketTimeAdjustInput({ id: "ticket1", stopAt: "yesterday" });
    expect(stopAt).toHaveProperty("error");
    if (!("error" in stopAt)) throw new Error("expected validation error");
    expect(stopAt.error).toContain("Stop time must be 'now' or a valid ISO 8601 timestamp.");

    const id = parseTicketTimeAdjustInput({ id: "  ", set: "1h" });
    expect(id).toHaveProperty("error");
    if (!("error" in id)) throw new Error("expected validation error");
    expect(id.error).toContain("Ticket id is required.");
  });

  it("accepts --add with duration, optional past date or ISO endedAt, and omits endedAt for today", () => {
    expect(parseTicketTimeAdjustInput({ id: "ticket1", add: "45m" })).toEqual({
      id: "ticket1",
      add: 2_700_000,
    });

    const past = parseTicketTimeAdjustInput({ id: "ticket1", add: "1h", date: "2026-01-15" });
    expect(past).toEqual({
      id: "ticket1",
      add: 3_600_000,
      endedAt: new Date(2026, 0, 15, 23, 59, 59).toISOString(),
    });

    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    expect(parseTicketTimeAdjustInput({ id: "ticket1", add: "30m", date: today })).toEqual({
      id: "ticket1",
      add: 1_800_000,
    });

    expect(
      parseTicketTimeAdjustInput({
        id: "ticket1",
        add: "2h",
        endedAt: "2026-01-15T18:00:00.000Z",
      }),
    ).toEqual({
      id: "ticket1",
      add: 7_200_000,
      endedAt: "2026-01-15T18:00:00.000Z",
    });
  });

  it("rejects zero duration, future dates, malformed dates, and misplaced date/endedAt on --add", () => {
    const zero = parseTicketTimeAdjustInput({ id: "ticket1", add: "0m" });
    expect(zero).toHaveProperty("error");
    if (!("error" in zero)) throw new Error("expected validation error");
    expect(zero.error).toContain("Duration must be greater than zero.");

    const futureDate = parseTicketTimeAdjustInput({
      id: "ticket1",
      add: "30m",
      date: "2099-12-31",
    });
    expect(futureDate).toHaveProperty("error");
    if (!("error" in futureDate)) throw new Error("expected validation error");
    expect(futureDate.error).toContain("Date cannot be in the future.");

    const futureIso = parseTicketTimeAdjustInput({
      id: "ticket1",
      add: "30m",
      endedAt: "2099-12-31T23:59:59.000Z",
    });
    expect(futureIso).toHaveProperty("error");
    if (!("error" in futureIso)) throw new Error("expected validation error");
    expect(futureIso.error).toContain("End time cannot be in the future.");

    expect(
      parseTicketTimeAdjustInput({ id: "ticket1", add: "30m", date: "2026-02-30" }),
    ).toHaveProperty("error");
    expect(
      parseTicketTimeAdjustInput({
        id: "ticket1",
        add: "30m",
        date: "2026-01-15",
        endedAt: "2026-01-15T18:00:00.000Z",
      }),
    ).toHaveProperty("error");
    expect(
      parseTicketTimeAdjustInput({ id: "ticket1", set: "30m", date: "2026-01-15" }),
    ).toHaveProperty("error");
  });

  it("accepts updateEntry (including 0m) and deleteEntry, and rejects conflicts or empty ids", () => {
    expect(
      parseTicketTimeAdjustInput({
        id: "ticket1",
        updateEntry: { entryId: "entry-1", duration: "1h15m" },
      }),
    ).toEqual({
      id: "ticket1",
      updateEntry: { entryId: "entry-1", durationMs: 4_500_000 },
    });

    expect(
      parseTicketTimeAdjustInput({
        id: "ticket1",
        updateEntry: { entryId: "entry-1", duration: "0m" },
      }),
    ).toEqual({
      id: "ticket1",
      updateEntry: { entryId: "entry-1", durationMs: 0 },
    });

    expect(parseTicketTimeAdjustInput({ id: "ticket1", deleteEntry: "  entry-2  " })).toEqual({
      id: "ticket1",
      deleteEntry: "entry-2",
    });

    expect(
      parseTicketTimeAdjustInput({
        id: "ticket1",
        updateEntry: { entryId: "   ", duration: "30m" },
      }),
    ).toHaveProperty("error");
    expect(parseTicketTimeAdjustInput({ id: "ticket1", deleteEntry: "   " })).toHaveProperty(
      "error",
    );
    expect(
      parseTicketTimeAdjustInput({ id: "ticket1", add: "30m", deleteEntry: "entry-1" }),
    ).toHaveProperty("error");
  });
});
