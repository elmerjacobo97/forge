import {
  PROJECT_HAS_TICKETS_MESSAGE,
  docForgeUrl,
  projectForgeUrl,
  resourceForgeUrl,
  ticketForgeUrl,
  workLogForgeUrl,
} from "@forge/core";
import { describe, expect, it } from "vitest";
import { createToolHandlers } from "../src/tools.js";
import {
  asForgeServices,
  comment,
  createMockServices,
  event,
  project,
  note,
  resource,
  ticket,
  timeEntry,
} from "./helpers/mock-services.js";

describe("createToolHandlers", () => {
  it("lists projects through the projects service", async () => {
    const services = createMockServices();
    services.projects.list.mockResolvedValue([project("p1", "Forge")]);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.listProjects()).resolves.toEqual([project("p1", "Forge")]);
    expect(services.projects.list).toHaveBeenCalledTimes(1);
  });

  it("fetches one project and propagates business errors", async () => {
    const services = createMockServices();
    services.projects.get.mockResolvedValue(project("p1"));
    const handlers = createToolHandlers(asForgeServices(services));

    await handlers.getProject({ projectId: "p1" });
    expect(services.projects.get).toHaveBeenCalledWith("p1");

    services.projects.get.mockRejectedValue(new Error("Project not found."));
    await expect(handlers.getProject({ projectId: "missing" })).rejects.toThrow(
      "Project not found.",
    );
  });

  it("lists tickets as lightweight summaries", async () => {
    const services = createMockServices();
    services.board.list.mockResolvedValue([
      ticket("t1", {
        description: "long text",
        branch: "feat/x",
        responsibleName: "Ada Lovelace",
        startDate: "2026-09-28T21:29:00.000Z",
        dueDate: "2026-10-02T23:00:00.000Z",
        complexity: "high",
      }),
    ]);
    const handlers = createToolHandlers(asForgeServices(services));

    const summaries = await handlers.listTickets({ projectId: "p1", column: "todo" });

    expect(services.board.list).toHaveBeenCalledWith("p1", "todo");
    expect(summaries).toEqual([
      {
        id: "t1",
        projectId: "p1",
        title: "t1",
        column: "todo",
        priority: "med",
        branch: "feat/x",
        prUrl: null,
        responsibleName: "Ada Lovelace",
        startDate: "2026-09-28T21:29:00.000Z",
        dueDate: "2026-10-02T23:00:00.000Z",
        complexity: "high",
        createdAt: "2026-09-01T00:00:00.000Z",
      },
    ]);
    await handlers.listTickets({ projectId: "p1" });
    expect(services.board.list).toHaveBeenLastCalledWith("p1", undefined);
  });

  it("returns the next ticket context, scoped by project when given", async () => {
    const context = { ticket: null, project: null, comments: [], inProgress: [] };
    const services = createMockServices();
    services.board.next.mockResolvedValue(context);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.nextTicket()).resolves.toEqual(context);
    expect(services.board.next).toHaveBeenCalledWith({ projectId: undefined });

    await handlers.nextTicket({ projectId: "p2" });
    expect(services.board.next).toHaveBeenLastCalledWith({ projectId: "p2" });
  });

  it("returns planning fields in the next-ticket context", async () => {
    const context = {
      ticket: ticket("t1", {
        startDate: "2026-09-28T21:29:00.000Z",
        dueDate: "2026-10-02T23:00:00.000Z",
        complexity: "high",
      }),
      project: { id: "p1", name: "Forge" },
      comments: [],
      inProgress: [],
    };
    const services = createMockServices();
    services.board.next.mockResolvedValue(context);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.nextTicket()).resolves.toEqual(context);
  });

  it("returns a ticket with its comment thread", async () => {
    const services = createMockServices();
    services.board.get.mockResolvedValue(
      ticket("t1", {
        startDate: "2026-09-28T21:29:00.000Z",
        dueDate: "2026-10-02T23:00:00.000Z",
        complexity: "medium",
      }),
    );
    services.board.listComments.mockResolvedValue([
      comment("c1", "t1", "2026-09-02T00:00:00.000Z"),
    ]);
    const handlers = createToolHandlers(asForgeServices(services));

    const result = await handlers.getTicket({ ticketId: "t1" });

    expect(result.ticket).toMatchObject({
      id: "t1",
      startDate: "2026-09-28T21:29:00.000Z",
      dueDate: "2026-10-02T23:00:00.000Z",
      complexity: "medium",
    });
    expect(result.comments).toHaveLength(1);
    expect(services.board.listComments).toHaveBeenCalledWith("t1");
  });

  it("builds the activity report from projects, tickets, events, and comments", async () => {
    const services = createMockServices();
    services.projects.list.mockResolvedValue([project("p1", "Forge"), project("p2", "Tarjetly")]);
    services.board.list.mockImplementation(async (projectId: string) => {
      if (projectId === "p1") {
        return [
          ticket("t1", { title: "Active", column: "todo" }),
          ticket("tBacklog", { column: "backlog" }),
        ];
      }
      return [ticket("t2", { projectId: "p2", title: "Done", column: "done" })];
    });
    services.activity.listEvents.mockResolvedValue([event("e1", "t1", "2026-09-10T10:00:00.000Z")]);
    services.activity.listCommentsInRange.mockResolvedValue([
      comment("c1", "t2", "2026-09-10T11:00:00.000Z"),
    ]);
    const handlers = createToolHandlers(asForgeServices(services));

    const report = await handlers.activityReport({ days: 7 });

    expect(report.days).toBe(7);
    expect(report.tickets.map((entry) => entry.ticket.id)).toEqual(["t2", "t1"]);
    expect(report.tickets[1]?.project?.name).toBe("Forge");
    expect(services.activity.listEvents).toHaveBeenCalledWith(report.from, report.to);
    expect(services.activity.listCommentsInRange).toHaveBeenCalledWith(report.from, report.to);
  });

  it("scopes the report to one project and forwards the column filter", async () => {
    const services = createMockServices();
    services.projects.get.mockResolvedValue(project("p1", "Forge"));
    services.board.list.mockResolvedValue([
      ticket("t1", { column: "todo" }),
      ticket("t2", { column: "done" }),
    ]);
    services.activity.listEvents.mockResolvedValue([]);
    services.activity.listCommentsInRange.mockResolvedValue([
      comment("c1", "t1", "2026-09-10T10:00:00.000Z"),
      comment("c2", "t2", "2026-09-10T11:00:00.000Z"),
    ]);
    const handlers = createToolHandlers(asForgeServices(services));

    const report = await handlers.activityReport({ days: 3, projectId: "p1", columns: ["done"] });

    expect(services.projects.get).toHaveBeenCalledWith("p1");
    expect(services.projects.list).not.toHaveBeenCalled();
    expect(report.tickets.map((entry) => entry.ticket.id)).toEqual(["t2"]);
  });

  it("creates a ticket after the project exists", async () => {
    const created = ticket("t1", {
      title: "Ship it",
      column: "backlog",
      responsibleName: "Ada Lovelace",
      complexity: "high",
      startDate: "2026-09-28T21:29:00-06:00",
      dueDate: "2026-10-02T17:00:00-06:00",
    });
    const services = createMockServices();
    services.projects.get.mockResolvedValue(project("p1", "Gastly"));
    services.board.create.mockResolvedValue(created);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(
      handlers.createTicket({
        projectId: "p1",
        title: "Ship it",
        description: "",
        column: "backlog",
        priority: "med",
        responsibleName: "Ada Lovelace",
        complexity: "high",
        startDate: "2026-09-28T21:29:00-06:00",
        dueDate: "2026-10-02T17:00:00-06:00",
      }),
    ).resolves.toEqual({
      ...created,
      forgeUrl: ticketForgeUrl(created),
      projectName: "Gastly",
    });
    expect(services.projects.get).toHaveBeenCalledWith("p1");
    expect(services.board.create).toHaveBeenCalledWith({
      projectId: "p1",
      title: "Ship it",
      description: "",
      column: "backlog",
      priority: "med",
      responsibleName: "Ada Lovelace",
      complexity: "high",
      startDate: "2026-09-28T21:29:00-06:00",
      dueDate: "2026-10-02T17:00:00-06:00",
    });
  });

  it("propagates Project not found and does not create", async () => {
    const services = createMockServices();
    services.projects.get.mockRejectedValue(new Error("Project not found."));
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(
      handlers.createTicket({
        projectId: "missing",
        title: "Ship it",
        description: "",
        column: "backlog",
        priority: "med",
      }),
    ).rejects.toThrow("Project not found.");
    expect(services.board.create).not.toHaveBeenCalled();
  });

  it("returns a Forge web url that opens the ticket on its board", async () => {
    const services = createMockServices();
    services.board.get.mockResolvedValue(ticket("t1", { projectId: "p1" }));
    services.board.listComments.mockResolvedValue([]);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.getTicket({ ticketId: "t1" })).resolves.toMatchObject({
      ticket: { forgeUrl: "https://forge.elmerjacobo.dev/dev-board/p1?ticket=t1" },
    });
  });

  it("moves a ticket and forwards handoff only when present", async () => {
    const moved = ticket("t1", { column: "in_progress", branch: "feat/mcp" });
    const services = createMockServices();
    services.board.move.mockResolvedValue(moved);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(
      handlers.moveTicket({ ticketId: "t1", column: "in_progress", branch: "feat/mcp" }),
    ).resolves.toEqual({ ...moved, forgeUrl: ticketForgeUrl(moved) });
    expect(services.board.move).toHaveBeenCalledWith({
      id: "t1",
      column: "in_progress",
      branch: "feat/mcp",
    });

    await handlers.moveTicket({ ticketId: "t1", column: "done" });
    expect(services.board.move).toHaveBeenLastCalledWith({ id: "t1", column: "done" });
  });

  it("updates handoff and planning fields without forwarding omitted values", async () => {
    const updated = ticket("t1", { prUrl: "https://github.com/org/repo/pull/1" });
    const services = createMockServices();
    services.board.update.mockResolvedValue(updated);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(
      handlers.updateTicket({
        ticketId: "t1",
        prUrl: "https://github.com/org/repo/pull/1",
        clearBranch: true,
        responsibleName: "Ada Lovelace",
        startDate: "2026-09-28T21:29:00-06:00",
        dueDate: "2026-10-02T17:00:00-06:00",
        complexity: "high",
      }),
    ).resolves.toEqual({ ...updated, forgeUrl: ticketForgeUrl(updated) });
    expect(services.board.update).toHaveBeenCalledWith("t1", {
      prUrl: "https://github.com/org/repo/pull/1",
      clearBranch: true,
      responsibleName: "Ada Lovelace",
      startDate: "2026-09-28T21:29:00-06:00",
      dueDate: "2026-10-02T17:00:00-06:00",
      complexity: "high",
    });

    await handlers.updateTicket({ ticketId: "t1", clearResponsible: true });
    expect(services.board.update).toHaveBeenLastCalledWith("t1", { clearResponsible: true });

    await handlers.updateTicket({
      ticketId: "t1",
      clearStartDate: true,
      clearDueDate: true,
      clearComplexity: true,
    });
    expect(services.board.update).toHaveBeenLastCalledWith("t1", {
      clearStartDate: true,
      clearDueDate: true,
      clearComplexity: true,
    });
  });

  it("adds a comment as the agent", async () => {
    const created = comment("c1", "t1", "2026-09-10T00:00:00.000Z");
    const services = createMockServices();
    services.board.addComment.mockResolvedValue(created);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.addTicketComment({ ticketId: "t1", body: "noted" })).resolves.toEqual(
      created,
    );
    expect(services.board.addComment).toHaveBeenCalledWith("t1", "noted", "agent");
  });

  it("pauses and resumes the ticket timer", async () => {
    const paused = ticket("t1", { isPaused: true });
    const resumed = ticket("t1", { isPaused: false });
    const services = createMockServices();
    services.board.pauseTimer.mockResolvedValue(paused);
    services.board.resumeTimer.mockResolvedValue(resumed);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.pauseTicket({ ticketId: "t1" })).resolves.toEqual(paused);
    await expect(handlers.resumeTicket({ ticketId: "t1" })).resolves.toEqual(resumed);
    expect(services.board.pauseTimer).toHaveBeenCalledWith("t1");
    expect(services.board.resumeTimer).toHaveBeenCalledWith("t1");
  });

  it("adjusts ticket time through the shared parser", async () => {
    const adjusted = ticket("t1", { isPaused: true });
    const services = createMockServices();
    services.board.adjustTime.mockResolvedValue(adjusted);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.adjustTicketTime({ ticketId: "t1", stopWith: "3h" })).resolves.toEqual(
      adjusted,
    );
    expect(services.board.adjustTime).toHaveBeenCalledWith({ id: "t1", stopWith: 10_800_000 });

    await expect(handlers.adjustTicketTime({ ticketId: "t1" })).rejects.toThrow(
      "Provide exactly one of",
    );
  });

  it("lists the ticket time entries through the board service", async () => {
    const services = createMockServices();
    services.board.listTimeEntries.mockResolvedValue([timeEntry("e1")]);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.listTicketTimeEntries({ ticketId: "t1" })).resolves.toEqual([
      timeEntry("e1"),
    ]);
    expect(services.board.listTimeEntries).toHaveBeenCalledWith("t1");

    services.board.listTimeEntries.mockRejectedValue(new Error("Ticket not found."));
    await expect(handlers.listTicketTimeEntries({ ticketId: "missing" })).rejects.toThrow(
      "Ticket not found.",
    );
  });

  it("logs, edits, and deletes time entries through the shared parser", async () => {
    const adjusted = ticket("t1", { totalElapsedMs: 2_700_000 });
    const services = createMockServices();
    services.board.adjustTime.mockResolvedValue(adjusted);
    const handlers = createToolHandlers(asForgeServices(services));

    await handlers.adjustTicketTime({ ticketId: "t1", add: "45m", date: "2020-01-15" });
    expect(services.board.adjustTime).toHaveBeenCalledWith({
      id: "t1",
      add: 2_700_000,
      endedAt: new Date(2020, 0, 15, 23, 59, 59).toISOString(),
    });

    await handlers.adjustTicketTime({ ticketId: "t1", add: "30m" });
    expect(services.board.adjustTime).toHaveBeenLastCalledWith({ id: "t1", add: 1_800_000 });

    await handlers.adjustTicketTime({
      ticketId: "t1",
      updateEntry: { entryId: "e1", duration: "0m" },
    });
    expect(services.board.adjustTime).toHaveBeenLastCalledWith({
      id: "t1",
      updateEntry: { entryId: "e1", durationMs: 0 },
    });

    await handlers.adjustTicketTime({ ticketId: "t1", deleteEntry: "e1" });
    expect(services.board.adjustTime).toHaveBeenLastCalledWith({ id: "t1", deleteEntry: "e1" });
  });

  it("rejects invalid time adjustments before calling the service", async () => {
    const services = createMockServices();
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.adjustTicketTime({ ticketId: "t1", add: "0m" })).rejects.toThrow(
      "greater than zero",
    );
    await expect(
      handlers.adjustTicketTime({ ticketId: "t1", add: "45m", date: "2999-01-01" }),
    ).rejects.toThrow("future");
    await expect(
      handlers.adjustTicketTime({ ticketId: "t1", add: "45m", deleteEntry: "e1" }),
    ).rejects.toThrow("Provide exactly one of");
    expect(services.board.adjustTime).not.toHaveBeenCalled();
  });
});

describe("note handlers", () => {
  it("lists notes through the service with the given filters", async () => {
    const services = createMockServices();
    services.notes.list.mockResolvedValue([note("n1")]);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(
      handlers.listNotes({ limit: 10, offset: 5, q: "expo", tag: "rn" }),
    ).resolves.toEqual([note("n1")]);
    expect(services.notes.list).toHaveBeenCalledWith({
      limit: 10,
      offset: 5,
      q: "expo",
      tag: "rn",
    });
  });

  it("gets a note and propagates not found", async () => {
    const services = createMockServices();
    services.notes.get.mockResolvedValue(note("n1"));
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.getNote({ noteId: "n1" })).resolves.toEqual({
      ...note("n1"),
      forgeUrl: docForgeUrl(note("n1")),
    });

    services.notes.get.mockRejectedValue(new Error("Note not found."));
    await expect(handlers.getNote({ noteId: "missing" })).rejects.toThrow("Note not found.");
  });

  it("creates a note with the given input", async () => {
    const services = createMockServices();
    const input = { title: "Expo SDK 52", content: "Body", tags: ["expo"], projectId: null };
    services.notes.create.mockResolvedValue(note("n1", input));
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.createNote(input)).resolves.toEqual({
      ...note("n1", input),
      forgeUrl: docForgeUrl(note("n1", input)),
    });
    expect(services.notes.create).toHaveBeenCalledWith(input);
  });

  it("updates fields directly when no incremental tags are given", async () => {
    const services = createMockServices();
    services.notes.update.mockResolvedValue(note("n1"));
    const handlers = createToolHandlers(asForgeServices(services));

    await handlers.updateNote({ noteId: "n1", title: "New", projectId: null });

    expect(services.notes.get).not.toHaveBeenCalled();
    expect(services.notes.update).toHaveBeenCalledWith("n1", { title: "New", projectId: null });
  });

  it("merges addTags and removes removeTags without duplicates", async () => {
    const services = createMockServices();
    services.notes.get.mockResolvedValue(note("n1", { tags: ["expo", "rn"] }));
    services.notes.update.mockResolvedValue(note("n1"));
    const handlers = createToolHandlers(asForgeServices(services));

    await handlers.updateNote({ noteId: "n1", addTags: ["rn", "config"], removeTags: ["expo"] });

    expect(services.notes.update).toHaveBeenCalledWith("n1", { tags: ["rn", "config"] });
  });

  it("propagates service errors from update", async () => {
    const services = createMockServices();
    services.notes.get.mockRejectedValue(new Error("Note not found."));
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.updateNote({ noteId: "missing", addTags: ["a"] })).rejects.toThrow(
      "Note not found.",
    );
    expect(services.notes.update).not.toHaveBeenCalled();
  });

  it("deletes a note and returns its id", async () => {
    const services = createMockServices();
    services.notes.delete.mockResolvedValue(undefined);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.deleteNote({ noteId: "n1" })).resolves.toEqual({ id: "n1" });
    expect(services.notes.delete).toHaveBeenCalledWith("n1");
  });
});

describe("resource handlers", () => {
  it("lists resources through the service with the given filters", async () => {
    const services = createMockServices();
    services.resources.list.mockResolvedValue([resource("r1")]);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(
      handlers.listResources({ limit: 10, offset: 5, category: "tool" }),
    ).resolves.toEqual([resource("r1")]);
    expect(services.resources.list).toHaveBeenCalledWith({
      limit: 10,
      offset: 5,
      category: "tool",
    });
  });

  it("gets a resource and propagates not found", async () => {
    const services = createMockServices();
    services.resources.get.mockResolvedValue(resource("r1"));
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.getResource({ resourceId: "r1" })).resolves.toEqual({
      ...resource("r1"),
      forgeUrl: resourceForgeUrl(resource("r1")),
    });
    expect(services.resources.get).toHaveBeenCalledWith("r1");

    services.resources.get.mockRejectedValue(new Error("Resource not found."));
    await expect(handlers.getResource({ resourceId: "missing" })).rejects.toThrow(
      "Resource not found.",
    );
  });

  it("creates a resource with the given input", async () => {
    const input = {
      title: "React docs",
      url: "https://react.dev",
      category: "docs" as const,
      description: "Official docs",
      tags: [],
    };
    const services = createMockServices();
    services.resources.create.mockResolvedValue(resource("r1", input));
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.createResource(input)).resolves.toEqual({
      ...resource("r1", input),
      forgeUrl: resourceForgeUrl(resource("r1", input)),
    });
    expect(services.resources.create).toHaveBeenCalledWith(input);
  });

  it("updates fields directly when no incremental tags are given", async () => {
    const services = createMockServices();
    services.resources.update.mockResolvedValue(resource("r1", { title: "New" }));
    const handlers = createToolHandlers(asForgeServices(services));

    await handlers.updateResource({ resourceId: "r1", title: "New", tags: ["a"] });

    expect(services.resources.get).not.toHaveBeenCalled();
    expect(services.resources.update).toHaveBeenCalledWith("r1", { title: "New", tags: ["a"] });
  });

  it("merges addTags into current tags without duplicates", async () => {
    const services = createMockServices();
    services.resources.get.mockResolvedValue(resource("r1", { tags: ["react", "docs"] }));
    services.resources.update.mockResolvedValue(resource("r1"));
    const handlers = createToolHandlers(asForgeServices(services));

    await handlers.updateResource({ resourceId: "r1", addTags: ["docs", "hooks"] });

    expect(services.resources.update).toHaveBeenCalledWith("r1", {
      tags: ["react", "docs", "hooks"],
    });
  });

  it("removes removeTags after adding addTags", async () => {
    const services = createMockServices();
    services.resources.get.mockResolvedValue(resource("r1", { tags: ["react"] }));
    services.resources.update.mockResolvedValue(resource("r1"));
    const handlers = createToolHandlers(asForgeServices(services));

    await handlers.updateResource({
      resourceId: "r1",
      addTags: ["hooks", "react"],
      removeTags: ["react"],
    });

    expect(services.resources.update).toHaveBeenCalledWith("r1", { tags: ["hooks"] });
  });

  it("propagates service errors from update", async () => {
    const services = createMockServices();
    services.resources.get.mockRejectedValue(new Error("Resource not found."));
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(
      handlers.updateResource({ resourceId: "missing", addTags: ["a"] }),
    ).rejects.toThrow("Resource not found.");
    expect(services.resources.update).not.toHaveBeenCalled();
  });

  it("deletes a resource and returns its id", async () => {
    const services = createMockServices();
    services.resources.delete.mockResolvedValue(undefined);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.deleteResource({ resourceId: "r1" })).resolves.toEqual({ id: "r1" });
    expect(services.resources.delete).toHaveBeenCalledWith("r1");
  });

  it("creates a project through the projects service", async () => {
    const services = createMockServices();
    services.projects.create.mockResolvedValue(project("p1", "Forge"));
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.createProject({ name: "Forge", description: "" })).resolves.toEqual({
      ...project("p1", "Forge"),
      forgeUrl: projectForgeUrl(project("p1", "Forge")),
    });
    expect(services.projects.create).toHaveBeenCalledWith({ name: "Forge", description: "" });
  });

  it("deletes a project and returns its id", async () => {
    const services = createMockServices();
    services.projects.delete.mockResolvedValue(undefined);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.deleteProject({ projectId: "p1" })).resolves.toEqual({ id: "p1" });
    expect(services.projects.delete).toHaveBeenCalledWith("p1");
  });

  it("propagates the error when deleting a project that still has tickets", async () => {
    const services = createMockServices();
    services.projects.delete.mockRejectedValue(new Error(PROJECT_HAS_TICKETS_MESSAGE));
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.deleteProject({ projectId: "p1" })).rejects.toThrow(
      PROJECT_HAS_TICKETS_MESSAGE,
    );
  });

  it("deletes a ticket and returns its id", async () => {
    const services = createMockServices();
    services.board.delete.mockResolvedValue(undefined);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.deleteTicket({ ticketId: "t1" })).resolves.toEqual({ id: "t1" });
    expect(services.board.delete).toHaveBeenCalledWith("t1");
  });
});

describe("work log handlers and activityReport workLogs", () => {
  it("includes enriched workLogs and summary in activityReport", async () => {
    const services = createMockServices();
    services.projects.get.mockResolvedValue(project("p1", "Forge"));
    services.board.list.mockResolvedValue([]);
    services.activity.listEvents.mockResolvedValue([]);
    services.activity.listCommentsInRange.mockResolvedValue([]);
    services.activity.listWorkLogsInRange.mockResolvedValue([
      {
        id: "wl-1",
        projectId: "p1",
        summary: "Weekly sync",
        kind: "meeting",
        durationMinutes: 45,
        participants: ["alice"],
        notes: null,
        occurredAt: "2026-09-10T15:00:00.000Z",
        createdAt: "2026-09-10T15:00:00.000Z",
        updatedAt: "2026-09-10T15:00:00.000Z",
      },
    ]);
    const handlers = createToolHandlers(asForgeServices(services));

    const report = await handlers.activityReport({ days: 7, projectId: "p1" });

    expect(services.activity.listWorkLogsInRange).toHaveBeenCalledWith(
      report.from,
      report.to,
      "p1",
    );
    expect(report.window).toEqual({ from: report.from, to: report.to, days: 7 });
    expect(report.summary).toEqual({ ticketCount: 0, workLogCount: 1, workLogMinutes: 45 });
    expect(report.workLogs).toHaveLength(1);
    expect(report.workLogs?.[0]?.project).toEqual({ id: "p1", name: "Forge" });
  });

  it("lists, creates, updates, and deletes work logs through the workLogs service", async () => {
    const services = createMockServices();
    const entry = {
      id: "wl-1",
      projectId: null,
      summary: "Design review",
      kind: "review" as const,
      durationMinutes: 30,
      participants: ["alice"],
      notes: null,
      occurredAt: "2026-09-10T15:00:00.000Z",
      createdAt: "2026-09-10T15:00:00.000Z",
      updatedAt: "2026-09-10T15:00:00.000Z",
    };
    services.workLogs.list.mockResolvedValue([entry]);
    services.workLogs.create.mockResolvedValue(entry);
    services.workLogs.update.mockResolvedValue(entry);
    services.workLogs.delete.mockResolvedValue(undefined);
    const handlers = createToolHandlers(asForgeServices(services));

    await expect(handlers.listWorkLogs({ kind: "review", participant: "alice" })).resolves.toEqual([
      entry,
    ]);
    expect(services.workLogs.list).toHaveBeenCalledWith({ kind: "review", participant: "alice" });

    const entryWithUrl = { ...entry, forgeUrl: workLogForgeUrl(entry) };

    await expect(
      handlers.createWorkLog({ summary: "Design review", kind: "review", participants: ["alice"] }),
    ).resolves.toEqual(entryWithUrl);
    expect(services.workLogs.create).toHaveBeenCalledWith({
      summary: "Design review",
      kind: "review",
      participants: ["alice"],
    });

    await expect(
      handlers.updateWorkLog({ workLogId: "wl-1", addParticipants: ["bob"] }),
    ).resolves.toEqual(entryWithUrl);
    expect(services.workLogs.update).toHaveBeenCalledWith("wl-1", { addParticipants: ["bob"] });

    await expect(handlers.deleteWorkLog({ workLogId: "wl-1" })).resolves.toEqual({ id: "wl-1" });
    expect(services.workLogs.delete).toHaveBeenCalledWith("wl-1");
  });
});
