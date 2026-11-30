import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  activityReportInput,
  addTicketCommentInput,
  createJournalEntryInput,
  createNoteInput,
  createProjectInput,
  createResourceInput,
  createTicketInput,
  getProjectInput,
  getTicketInput,
  journalEntryIdInput,
  listNotesInput,
  listResourcesInput,
  listTicketsInput,
  moveTicketInput,
  nextTicketInput,
  noteIdInput,
  resourceIdInput,
  ticketIdInput,
  updateJournalEntryInput,
  updateNoteInput,
  updateResourceInput,
  updateTicketInput,
  upsertProjectFlowInput,
  upsertProjectModuleInput,
  weekLogInput,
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

describe("project map inputs", () => {
  const step = { kind: "action", label: "Submit" };
  const flow = {
    projectId: "p1",
    moduleSlug: "dev-board",
    slug: "create",
    title: "Create",
    steps: [step],
  };

  it("defaults dependsOn, summary, commit and step inferred", () => {
    const parsedModule = z.object(upsertProjectModuleInput).parse({
      projectId: "p1",
      slug: "dev-board",
      name: "Dev Board",
    });
    expect(parsedModule).toMatchObject({ description: "", dependsOn: [] });

    const parsedFlow = z.object(upsertProjectFlowInput).parse(flow);
    expect(parsedFlow).toMatchObject({ summary: "", commit: null });
    expect(parsedFlow.steps[0]?.inferred).toBe(false);
  });

  it("rejects a bad slug, 0 or 21 steps and an unknown kind", () => {
    const schema = z.object(upsertProjectFlowInput);
    expect(schema.safeParse({ ...flow, slug: "Create Flow" }).success).toBe(false);
    expect(schema.safeParse({ ...flow, steps: [] }).success).toBe(false);
    expect(schema.safeParse({ ...flow, steps: Array(21).fill(step) }).success).toBe(false);
    expect(schema.safeParse({ ...flow, steps: [{ ...step, kind: "cron" }] }).success).toBe(false);
  });
});

describe("journal inputs", () => {
  const projectId = "92acfbba-6bc4-456a-96eb-965ce5b090fd";

  it("accepts a valid create and rejects bad kind, body and project id", () => {
    const schema = z.object(createJournalEntryInput);
    expect(schema.safeParse({ kind: "meeting", body: "Met the client" }).success).toBe(true);
    expect(
      schema.safeParse({ kind: "task", body: "Fix", entryDate: "2026-11-10", projectId }).success,
    ).toBe(true);
    expect(schema.safeParse({ kind: "call", body: "x" }).success).toBe(false);
    expect(schema.safeParse({ kind: "task", body: "" }).success).toBe(false);
    expect(schema.safeParse({ kind: "task", body: "a".repeat(2001) }).success).toBe(false);
    expect(schema.safeParse({ kind: "task", body: "x", projectId: "nope" }).success).toBe(false);
  });

  it("requires entryId for delete", () => {
    expect(z.object(journalEntryIdInput).safeParse({}).success).toBe(false);
    expect(z.object(journalEntryIdInput).safeParse({ entryId: "e1" }).success).toBe(true);
  });

  it("rejects an update without fields and accepts a null project id", () => {
    expect(updateJournalEntryInput.safeParse({ entryId: "e1" }).success).toBe(false);
    expect(updateJournalEntryInput.safeParse({ entryId: "e1", projectId: null }).success).toBe(
      true,
    );
    expect(updateJournalEntryInput.safeParse({ entryId: "e1", extra: 1 }).success).toBe(false);
  });

  it("requires a Monday and a valid time zone for the week log", () => {
    const schema = z.object(weekLogInput);
    expect(schema.safeParse({ weekStart: "2026-11-09" }).success).toBe(true);
    expect(schema.safeParse({ weekStart: "2026-11-10" }).success).toBe(false);
    expect(schema.safeParse({ weekStart: "2026-11-09", timeZone: "Mars/Base" }).success).toBe(
      false,
    );
    expect(schema.safeParse({ weekStart: "2026-11-09", projectId: "nope" }).success).toBe(false);
  });
});
