import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  activityReportInput,
  addTicketCommentInput,
  adjustTicketTimeInput,
  createNoteInput,
  createProjectInput,
  createResourceInput,
  createTicketInput,
  createWorkLogInput,
  getProjectInput,
  getTicketInput,
  listNotesInput,
  listResourcesInput,
  listTicketTimeEntriesInput,
  listTicketsInput,
  listWorkLogsInput,
  moveTicketInput,
  nextTicketInput,
  noteIdInput,
  resourceIdInput,
  ticketIdInput,
  updateNoteInput,
  updateResourceInput,
  updateTicketInput,
  updateWorkLogInput,
  workLogIdInput,
} from "../src/tool-schemas.js";

describe("activityReportInput", () => {
  const schema = z.object(activityReportInput);

  it("defaults the window to 7 days", () => {
    const parsed = schema.safeParse({});
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.days).toBe(7);
  });

  it("accepts optional filters", () => {
    const parsed = schema.safeParse({
      days: 30,
      since: "2026-09-01T00:00:00.000Z",
      until: "2026-09-10T00:00:00.000Z",
      projectId: "p1",
      columns: ["todo", "done"],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects out-of-range days, empty project ids, and unknown columns", () => {
    expect(schema.safeParse({ days: 0 }).success).toBe(false);
    expect(schema.safeParse({ days: 91 }).success).toBe(false);
    expect(schema.safeParse({ projectId: "" }).success).toBe(false);
    expect(schema.safeParse({ columns: ["nope"] }).success).toBe(false);
    expect(schema.safeParse({ since: "not-a-date" }).success).toBe(false);
  });
});

describe("project and ticket inputs", () => {
  it("require ids on the single-resource tools", () => {
    expect(z.object(getProjectInput).safeParse({}).success).toBe(false);
    expect(z.object(getTicketInput).safeParse({ ticketId: "" }).success).toBe(false);
    expect(z.object(getTicketInput).safeParse({ ticketId: "t1" }).success).toBe(true);
  });

  it("keeps the project scope optional for next and report", () => {
    expect(z.object(nextTicketInput).safeParse({}).success).toBe(true);
  });

  it("validates pause and resume ticket ids", () => {
    expect(z.object(ticketIdInput).safeParse({}).success).toBe(false);
    expect(z.object(ticketIdInput).safeParse({ ticketId: "t1" }).success).toBe(true);
  });

  it("validates the ticket column", () => {
    expect(z.object(listTicketsInput).safeParse({ projectId: "p1" }).success).toBe(true);
    expect(
      z.object(listTicketsInput).safeParse({ projectId: "p1", column: "in_progress" }).success,
    ).toBe(true);
    expect(z.object(listTicketsInput).safeParse({ projectId: "p1", column: "nope" }).success).toBe(
      false,
    );
  });
});

describe("ticket write inputs", () => {
  it("accepts a valid create, move, update, and comment", () => {
    expect(
      createTicketInput.safeParse({
        projectId: "p1",
        title: "Ship MCP writes",
        description: "notes",
        column: "todo",
        priority: "high",
        responsibleName: "Ada Lovelace",
        complexity: "high",
        startDate: "2026-09-28T21:29:00-06:00",
        dueDate: "2026-10-02T17:00:00-06:00",
      }).success,
    ).toBe(true);
    expect(
      z.object(moveTicketInput).safeParse({
        ticketId: "t1",
        column: "in_progress",
        branch: "feat/mcp",
        prUrl: "https://github.com/org/repo/pull/1",
        clearBranch: false,
        clearPrUrl: true,
      }).success,
    ).toBe(true);
    expect(updateTicketInput.safeParse({ ticketId: "t1", clearBranch: true }).success).toBe(true);
    expect(
      updateTicketInput.safeParse({
        ticketId: "t1",
        complexity: "medium",
        startDate: "2026-09-28T21:29:00-06:00",
      }).success,
    ).toBe(true);
    expect(
      updateTicketInput.safeParse({
        ticketId: "t1",
        clearStartDate: true,
        clearDueDate: true,
        clearComplexity: true,
      }).success,
    ).toBe(true);
    expect(updateTicketInput.safeParse({ ticketId: "t1", responsibleName: " Ada " }).success).toBe(
      true,
    );
    expect(updateTicketInput.safeParse({ ticketId: "t1", clearResponsible: true }).success).toBe(
      true,
    );
    expect(
      z.object(addTicketCommentInput).safeParse({ ticketId: "t1", body: "done" }).success,
    ).toBe(true);
  });

  it("defaults create description, column, and priority", () => {
    const parsed = createTicketInput.safeParse({ projectId: "p1", title: "Ship it" });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.description).toBe("");
      expect(parsed.data.column).toBe("backlog");
      expect(parsed.data.priority).toBe("med");
      expect(parsed.data.startDate).toBeUndefined();
      expect(parsed.data.dueDate).toBeUndefined();
      expect(parsed.data.complexity).toBeUndefined();
    }
  });

  it("rejects invalid responsible names and simultaneous set/clear", () => {
    expect(
      createTicketInput.safeParse({
        projectId: "p1",
        title: "Ship it",
        responsibleName: "x".repeat(121),
      }).success,
    ).toBe(false);
    expect(
      updateTicketInput.safeParse({
        ticketId: "t1",
        responsibleName: "Ada",
        clearResponsible: true,
      }).success,
    ).toBe(false);
  });

  it("requires valid complexity and offset-aware ordered planning dates", () => {
    const base = { projectId: "p1", title: "Plan release" };
    expect(
      createTicketInput.safeParse({
        ...base,
        complexity: "high",
        startDate: "2026-09-28T21:29:00-06:00",
        dueDate: "2026-10-02T17:00:00-06:00",
      }).success,
    ).toBe(true);
    expect(createTicketInput.safeParse({ ...base, complexity: "urgent" }).success).toBe(false);
    expect(createTicketInput.safeParse({ ...base, startDate: "2026-09-28T21:29:00" }).success).toBe(
      false,
    );
    expect(
      createTicketInput.safeParse({
        ...base,
        startDate: "2026-10-02T17:00:00-06:00",
        dueDate: "2026-09-28T21:29:00-06:00",
      }).success,
    ).toBe(false);
  });

  it("rejects conflicting, unordered, and offset-free planning updates", () => {
    expect(
      updateTicketInput.safeParse({
        ticketId: "t1",
        startDate: "2026-09-28T21:29:00-06:00",
        clearStartDate: true,
      }).success,
    ).toBe(false);
    expect(
      updateTicketInput.safeParse({
        ticketId: "t1",
        startDate: "2026-10-02T17:00:00-06:00",
        dueDate: "2026-09-28T21:29:00-06:00",
      }).success,
    ).toBe(false);
    expect(
      updateTicketInput.safeParse({ ticketId: "t1", dueDate: "2026-10-02T17:00:00" }).success,
    ).toBe(false);
  });

  it("rejects invalid column, priority, prUrl, and body", () => {
    expect(
      createTicketInput.safeParse({ projectId: "p1", title: "Ship it", column: "nope" }).success,
    ).toBe(false);
    expect(
      createTicketInput.safeParse({ projectId: "p1", title: "Ship it", priority: "urgent" })
        .success,
    ).toBe(false);
    expect(
      z.object(moveTicketInput).safeParse({ ticketId: "t1", column: "todo", prUrl: "ftp://nope" })
        .success,
    ).toBe(false);
    expect(z.object(addTicketCommentInput).safeParse({ ticketId: "t1", body: "" }).success).toBe(
      false,
    );
    expect(
      z.object(addTicketCommentInput).safeParse({ ticketId: "t1", body: "x".repeat(5001) }).success,
    ).toBe(false);
  });

  it("rejects an update with no supported field and rejects title, description, and priority", () => {
    expect(updateTicketInput.safeParse({ ticketId: "t1" }).success).toBe(false);
    expect(updateTicketInput.safeParse({ ticketId: "t1", title: "Renamed" }).success).toBe(false);
    expect(updateTicketInput.safeParse({ ticketId: "t1", description: "notes" }).success).toBe(
      false,
    );
    expect(updateTicketInput.safeParse({ ticketId: "t1", priority: "high" }).success).toBe(false);
  });
});

describe("ticket time inputs", () => {
  const schema = z.object(adjustTicketTimeInput);

  it("requires a ticket id for the time entry list", () => {
    expect(z.object(listTicketTimeEntriesInput).safeParse({}).success).toBe(false);
    expect(z.object(listTicketTimeEntriesInput).safeParse({ ticketId: "t1" }).success).toBe(true);
  });

  it("accepts the legacy and the manual-entry time actions", () => {
    expect(schema.safeParse({ ticketId: "t1", set: "1h" }).success).toBe(true);
    expect(schema.safeParse({ ticketId: "t1", add: "45m" }).success).toBe(true);
    expect(schema.safeParse({ ticketId: "t1", add: "45m", date: "2020-01-15" }).success).toBe(true);
    expect(
      schema.safeParse({ ticketId: "t1", add: "45m", endedAt: "2020-01-15T23:59:59.000Z" }).success,
    ).toBe(true);
    expect(
      schema.safeParse({ ticketId: "t1", updateEntry: { entryId: "e1", duration: "0m" } }).success,
    ).toBe(true);
    expect(schema.safeParse({ ticketId: "t1", deleteEntry: "e1" }).success).toBe(true);
  });

  it("rejects malformed dates, empty durations, and incomplete entries", () => {
    expect(schema.safeParse({ ticketId: "t1", add: "" }).success).toBe(false);
    expect(schema.safeParse({ ticketId: "t1", add: "45m", date: "13/12/2026" }).success).toBe(
      false,
    );
    expect(schema.safeParse({ ticketId: "t1", add: "45m", endedAt: "yesterday" }).success).toBe(
      false,
    );
    expect(
      schema.safeParse({ ticketId: "t1", updateEntry: { entryId: "", duration: "30m" } }).success,
    ).toBe(false);
    expect(
      schema.safeParse({ ticketId: "t1", updateEntry: { entryId: "e1", duration: "" } }).success,
    ).toBe(false);
    expect(schema.safeParse({ ticketId: "t1", deleteEntry: "  " }).success).toBe(false);
  });
});

describe("resource inputs", () => {
  const validCreate = {
    title: "React docs",
    url: "https://react.dev",
    category: "docs",
    description: "Official docs",
  };

  it("accepts a valid create and defaults tags to []", () => {
    const parsed = z.object(createResourceInput).safeParse(validCreate);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.tags).toEqual([]);
  });

  it("rejects invalid create fields without calling the service", () => {
    const schema = z.object(createResourceInput);
    expect(schema.safeParse({ ...validCreate, title: "A" }).success).toBe(false);
    expect(schema.safeParse({ ...validCreate, category: "video" }).success).toBe(false);
    expect(schema.safeParse({ ...validCreate, url: "not-a-url" }).success).toBe(false);
    expect(schema.safeParse({ ...validCreate, description: "abc" }).success).toBe(false);
    expect(schema.safeParse({ ...validCreate, description: "x".repeat(201) }).success).toBe(false);
    expect(schema.safeParse({ ...validCreate, tags: ["  "] }).success).toBe(false);
  });

  it("requires resourceId for get and delete", () => {
    expect(z.object(resourceIdInput).safeParse({}).success).toBe(false);
    expect(z.object(resourceIdInput).safeParse({ resourceId: "r1" }).success).toBe(true);
  });

  it("validates list filters and rejects offset without limit", () => {
    expect(listResourcesInput.safeParse({}).success).toBe(true);
    expect(listResourcesInput.safeParse({ limit: 10, offset: 10, category: "tool" }).success).toBe(
      true,
    );
    expect(listResourcesInput.safeParse({ offset: 10 }).success).toBe(false);
    expect(listResourcesInput.safeParse({ category: "video" }).success).toBe(false);
  });

  it("requires at least one update field", () => {
    expect(updateResourceInput.safeParse({ resourceId: "r1" }).success).toBe(false);
    expect(updateResourceInput.safeParse({ resourceId: "r1", title: "New title" }).success).toBe(
      true,
    );
  });

  it("rejects tags combined with addTags or removeTags", () => {
    expect(
      updateResourceInput.safeParse({ resourceId: "r1", tags: ["a"], addTags: ["b"] }).success,
    ).toBe(false);
    expect(
      updateResourceInput.safeParse({ resourceId: "r1", tags: ["a"], removeTags: ["b"] }).success,
    ).toBe(false);
    expect(
      updateResourceInput.safeParse({ resourceId: "r1", addTags: ["b"], removeTags: ["a"] })
        .success,
    ).toBe(true);
  });
});

describe("note inputs", () => {
  const validCreate = { title: "Expo SDK 52", content: "Use expo-router v4." };
  const projectId = "92acfbba-6bc4-456a-96eb-965ce5b090fd";

  it("accepts a valid create, defaults tags to [] and normalizes tags", () => {
    const schema = z.object(createNoteInput);
    const parsed = schema.safeParse(validCreate);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.tags).toEqual([]);

    const tagged = schema.safeParse({ ...validCreate, tags: [" RN-0.76 ", "rn-0.76"], projectId });
    expect(tagged.success).toBe(true);
    if (tagged.success) expect(tagged.data.tags).toEqual(["rn-0.76"]);
  });

  it("rejects invalid create fields", () => {
    const schema = z.object(createNoteInput);
    expect(schema.safeParse({ ...validCreate, title: "A" }).success).toBe(false);
    expect(schema.safeParse({ ...validCreate, content: "" }).success).toBe(false);
    expect(schema.safeParse({ ...validCreate, projectId: "nope" }).success).toBe(false);
  });

  it("requires noteId for get and delete", () => {
    expect(z.object(noteIdInput).safeParse({}).success).toBe(false);
    expect(z.object(noteIdInput).safeParse({ noteId: "n1" }).success).toBe(true);
  });

  it("validates list filters and rejects offset without limit", () => {
    expect(listNotesInput.safeParse({}).success).toBe(true);
    expect(
      listNotesInput.safeParse({ limit: 10, offset: 10, q: "expo", tag: "rn", projectId }).success,
    ).toBe(true);
    expect(listNotesInput.safeParse({ offset: 10 }).success).toBe(false);
    expect(listNotesInput.safeParse({ projectId: "nope" }).success).toBe(false);
  });

  it("requires at least one update field and accepts null projectId", () => {
    expect(updateNoteInput.safeParse({ noteId: "n1" }).success).toBe(false);
    expect(updateNoteInput.safeParse({ noteId: "n1", projectId: null }).success).toBe(true);
  });

  it("rejects tags combined with addTags or removeTags", () => {
    expect(updateNoteInput.safeParse({ noteId: "n1", tags: ["a"], addTags: ["b"] }).success).toBe(
      false,
    );
    expect(
      updateNoteInput.safeParse({ noteId: "n1", tags: ["a"], removeTags: ["b"] }).success,
    ).toBe(false);
    expect(
      updateNoteInput.safeParse({ noteId: "n1", addTags: ["b"], removeTags: ["a"] }).success,
    ).toBe(true);
  });
});

describe("createProjectInput", () => {
  const schema = z.object(createProjectInput);

  it("defaults description to empty", () => {
    const parsed = schema.safeParse({ name: "Forge" });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.description).toBe("");
  });

  it("rejects an empty or overlong name", () => {
    expect(schema.safeParse({ name: "   " }).success).toBe(false);
    expect(schema.safeParse({ name: "x".repeat(81) }).success).toBe(false);
  });
});

describe("work log inputs", () => {
  const projectId = "92acfbba-6bc4-456a-96eb-965ce5b090fd";

  it("applies defaults and normalizes participants on create", () => {
    const parsed = z.object(createWorkLogInput).safeParse({
      summary: "Weekly sync",
      participants: [" Alice ", "alice", "", "Bob"],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.kind).toBe("other");
      expect(parsed.data.participants).toEqual(["alice", "bob"]);
    }
  });

  it("rejects out-of-range durationMinutes and future occurredAt", () => {
    const schema = z.object(createWorkLogInput);
    expect(schema.safeParse({ summary: "Sync", durationMinutes: 0 }).success).toBe(false);
    expect(schema.safeParse({ summary: "Sync", durationMinutes: 1441 }).success).toBe(false);
    expect(
      schema.safeParse({
        summary: "Sync",
        occurredAt: new Date(Date.now() + 10 * 60_000).toISOString(),
      }).success,
    ).toBe(false);
  });

  it("validates list filters and rejects offset without limit", () => {
    expect(listWorkLogsInput.safeParse({}).success).toBe(true);
    expect(
      listWorkLogsInput.safeParse({
        from: "2026-12-14T00:00:00.000Z",
        to: "2026-12-20T23:59:59.000Z",
        kind: "meeting",
        projectId,
        participant: "alice",
        q: "sync",
        limit: 10,
        offset: 0,
      }).success,
    ).toBe(true);
    expect(listWorkLogsInput.safeParse({ offset: 5 }).success).toBe(false);
  });

  it("validates updateWorkLogInput and rejects conflicting participants fields", () => {
    expect(updateWorkLogInput.safeParse({ workLogId: "wl-1" }).success).toBe(false);
    expect(updateWorkLogInput.safeParse({ workLogId: "wl-1", durationMinutes: null }).success).toBe(
      true,
    );
    expect(
      updateWorkLogInput.safeParse({
        workLogId: "wl-1",
        participants: ["alice"],
        addParticipants: ["bob"],
      }).success,
    ).toBe(false);
    expect(
      updateWorkLogInput.safeParse({
        workLogId: "wl-1",
        addParticipants: ["bob"],
        removeParticipants: ["alice"],
      }).success,
    ).toBe(true);
    expect(z.object(workLogIdInput).safeParse({ workLogId: "wl-1" }).success).toBe(true);
  });
});
