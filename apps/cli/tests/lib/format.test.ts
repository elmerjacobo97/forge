import { describe, expect, it, vi } from "vitest";
import {
  formatCommentJson,
  formatCommentListJson,
  formatCommentListText,
  formatCommentText,
  formatDeletedJson,
  formatIdeaJson,
  formatIdeaListJson,
  formatIdeaListText,
  formatIdeaText,
  formatJournalEntryJson,
  formatJournalEntryText,
  formatNoteJson,
  formatNoteListJson,
  formatNoteListText,
  formatNoteText,
  formatNextContextJson,
  formatNextContextText,
  formatProjectJson,
  formatProjectListJson,
  formatProjectListText,
  formatProjectText,
  formatResourceJson,
  formatResourceListJson,
  formatResourceListText,
  formatResourceText,
  formatTicketJson,
  formatTicketListJson,
  formatTicketListText,
  formatTicketText,
  formatWeekLogJson,
  formatWeekLogText,
  writeDeletedOutput,
  writeErrorOutput,
} from "../../src/format.js";
import type {
  Idea,
  JournalEntry,
  Note,
  NextTicketContext,
  Project,
  Resource,
  Ticket,
  TicketComment,
  WeekLog,
} from "@forge/core";

const sampleTicket: Ticket = {
  id: "t1",
  projectId: "p1",
  title: "Ship CLI tickets",
  description: "CRUD + move",
  column: "todo",
  position: 1000,
  priority: "high",
  createdAt: "2026-07-18T12:00:00.000Z",
  timerStartedAt: null,
  totalElapsedMs: 65_000,
  isPaused: false,
  lastMovedAt: "2026-07-18T13:00:00.000Z",
  branch: "spec-17-agent-ticket-loop",
  prUrl: "https://github.com/acme/forge/pull/17",
  responsibleName: "Ada Lovelace",
  complexity: "high",
  startDate: "2026-09-28T21:29:00.000Z",
  dueDate: "2026-10-02T23:00:00.000Z",
};

const sampleComment: TicketComment = {
  id: "c1",
  ticketId: "t1",
  author: "agent",
  body: "Implemented the loop and moved to review.",
  createdAt: "2026-07-20T10:00:00.000Z",
};

const sampleNextContext: NextTicketContext = {
  ticket: sampleTicket,
  project: { id: "p1", name: "Forge" },
  comments: [sampleComment],
  inProgress: [
    {
      ticket: { ...sampleTicket, id: "t2", column: "in_progress" },
      project: { id: "p1", name: "Forge" },
    },
  ],
};

const sampleProject: Project = {
  id: "p1",
  name: "Forge",
  description: "Dev tools",
  createdAt: "2026-07-19T08:00:00.000Z",
};

const sampleResource: Resource = {
  id: "r1",
  title: "React docs",
  url: "https://react.dev",
  category: "docs",
  description: "Official React documentation",
  tags: ["react", "docs"],
  createdAt: "2026-01-01T00:00:00.000Z",
};

const sampleIdea: Idea = {
  id: "i1",
  title: "Coffee meetup app",
  content: "Join strangers for coffee at local cafés.",
  status: "exploring",
  category: "mobile",
  tags: ["social", "local"],
  links: ["https://example.com/inspiration"],
  createdAt: "2026-09-01T00:00:00.000Z",
};

const sampleNote: Note = {
  id: "n1",
  title: "Expo SDK 52 router",
  content: "Use expo-router v4 layout.",
  tags: ["expo", "rn-0.76"],
  projectId: "p1",
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-02T00:00:00.000Z",
};

describe("formatTicketText", () => {
  it("renders id, projectId, title, column, priority, and timer summary", () => {
    const text = formatTicketText(sampleTicket);
    expect(text).toContain("id:          t1");
    expect(text).toContain("projectId:   p1");
    expect(text).toContain("title:       Ship CLI tickets");
    expect(text).toContain("column:      todo");
    expect(text).toContain("priority:    high");
    expect(text).toContain("responsible: Ada Lovelace");
    expect(text).toContain("complexity:  high");
    expect(text).toContain("startDate:   2026-09-28T21:29:00.000Z");
    expect(text).toContain("dueDate:     2026-10-02T23:00:00.000Z");
    expect(text).toContain("timer:       stopped (logged 1:05)");
  });

  it("shows running and paused timer states", () => {
    expect(
      formatTicketText({
        ...sampleTicket,
        timerStartedAt: "2026-07-18T14:00:00.000Z",
        totalElapsedMs: 3_600_000,
      }),
    ).toContain("timer:       running (logged 1:00:00)");

    expect(
      formatTicketText({
        ...sampleTicket,
        isPaused: true,
        totalElapsedMs: 0,
      }),
    ).toContain("timer:       paused (logged 0:00)");
  });

  it("shows (none) for empty description and unset planning fields", () => {
    const text = formatTicketText({
      ...sampleTicket,
      description: "",
      complexity: null,
      startDate: null,
      dueDate: null,
    });
    expect(text).toContain("description: (none)");
    expect(text).toContain("complexity:  (none)");
    expect(text).toContain("startDate:   (none)");
    expect(text).toContain("dueDate:     (none)");
  });

  it("renders branch and prUrl, with (none) when empty", () => {
    expect(formatTicketText(sampleTicket)).toContain("branch:      spec-17-agent-ticket-loop");
    expect(formatTicketText(sampleTicket)).toContain(
      "prUrl:       https://github.com/acme/forge/pull/17",
    );

    const cleared = formatTicketText({
      ...sampleTicket,
      branch: null,
      prUrl: null,
    });
    expect(cleared).toContain("branch:      (none)");
    expect(cleared).toContain("prUrl:       (none)");
  });
});

describe("formatTicketListText", () => {
  it("handles an empty list", () => {
    expect(formatTicketListText([])).toBe("No tickets.");
  });
});

describe("ticket JSON formatters", () => {
  it("emits parseable ticket JSON", () => {
    const parsed = JSON.parse(formatTicketJson(sampleTicket)) as Ticket;
    expect(parsed).toEqual(sampleTicket);
  });

  it("emits a parseable ticket array (list --json)", () => {
    const parsed = JSON.parse(formatTicketListJson([sampleTicket])) as Ticket[];
    expect(parsed).toEqual([sampleTicket]);
  });
});

describe("comment formatters", () => {
  it("renders a readable comment block", () => {
    const text = formatCommentText(sampleComment);
    expect(text).toContain("id:        c1");
    expect(text).toContain("author:    agent");
    expect(text).toContain("body:      Implemented the loop and moved to review.");
    expect(text).toContain("createdAt: 2026-07-20T10:00:00.000Z");
  });

  it("handles an empty comment list", () => {
    expect(formatCommentListText([])).toBe("No comments.");
  });

  it("joins comments with a blank line", () => {
    const other: TicketComment = { ...sampleComment, id: "c2", author: "user" };
    const text = formatCommentListText([sampleComment, other]);
    expect(text).toContain("id:        c1");
    expect(text).toContain("id:        c2");
    expect(text).toContain("\n\n");
  });

  it("emits parseable comment JSON", () => {
    const parsed = JSON.parse(formatCommentJson(sampleComment)) as TicketComment;
    expect(parsed).toEqual(sampleComment);

    const list = JSON.parse(formatCommentListJson([sampleComment])) as TicketComment[];
    expect(list).toEqual([sampleComment]);
  });
});

describe("formatNextContextText", () => {
  it("renders the pending ticket, project, comments, and in-progress warning", () => {
    const text = formatNextContextText(sampleNextContext);
    expect(text).toContain("ticket:      t1");
    expect(text).toContain("title:       Ship CLI tickets");
    expect(text).toContain("project:     Forge (p1)");
    expect(text).toContain("priority:    high");
    expect(text).toContain("responsible: Ada Lovelace");
    expect(text).toContain("complexity:  high");
    expect(text).toContain("startDate:   2026-09-28T21:29:00.000Z");
    expect(text).toContain("dueDate:     2026-10-02T23:00:00.000Z");
    expect(text).toContain("comments:    1");
    expect(text).toContain("inProgress:  1 ticket(s) in progress (not eligible)");
    expect(text).toContain("Implemented the loop and moved to review.");
  });

  it("handles no pending tickets and still warns about in-progress work", () => {
    const text = formatNextContextText({
      ...sampleNextContext,
      ticket: null,
      project: null,
      comments: [],
    });
    expect(text).toContain("No pending tickets.");
    expect(text).toContain("In progress: 1 ticket(s) in progress (not eligible).");
  });

  it("omits the comments section when there are none", () => {
    const text = formatNextContextText({
      ...sampleNextContext,
      comments: [],
    });
    expect(text).not.toContain("Comments:");
  });
});

describe("formatNextContextJson", () => {
  it("emits parseable next context JSON", () => {
    const parsed = JSON.parse(formatNextContextJson(sampleNextContext)) as NextTicketContext;
    expect(parsed).toEqual(sampleNextContext);
  });
});

describe("delete and error outputs", () => {
  it("emits the machine-readable delete shape", () => {
    const parsed = JSON.parse(formatDeletedJson("t1")) as {
      deleted: boolean;
      id: string;
    };
    expect(parsed).toEqual({ deleted: true, id: "t1" });
  });

  it("writes plain text deletes without --json", () => {
    const spy = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    writeDeletedOutput("ticket", "t1", false);
    expect(spy).toHaveBeenCalledWith("Deleted ticket t1\n");
    spy.mockRestore();
  });

  it("writes the machine-readable delete shape with --json", () => {
    const spy = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    writeDeletedOutput("ticket", "t1", true);
    expect(spy).toHaveBeenCalledWith(`${JSON.stringify({ deleted: true, id: "t1" }, null, 2)}\n`);
    spy.mockRestore();
  });

  it("writes plain text errors without --json", () => {
    const spy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    writeErrorOutput("Something failed.", false);
    expect(spy).toHaveBeenCalledWith("Something failed.\n");
    spy.mockRestore();
  });

  it("writes the machine-readable error shape with --json", () => {
    const spy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    writeErrorOutput("Something failed.", true);
    expect(spy).toHaveBeenCalledWith('{"error":{"message":"Something failed."}}\n');
    spy.mockRestore();
  });
});

describe("formatProjectText", () => {
  it("renders id, name, description, and createdAt", () => {
    const text = formatProjectText(sampleProject);
    expect(text).toContain("id:          p1");
    expect(text).toContain("name:        Forge");
    expect(text).toContain("description: Dev tools");
    expect(text).toContain("createdAt:   2026-07-19T08:00:00.000Z");
  });

  it("shows (none) for empty description", () => {
    expect(formatProjectText({ ...sampleProject, description: "" })).toContain(
      "description: (none)",
    );
  });

  it("shortens long descriptions in text output", () => {
    const long = "x".repeat(100);
    const text = formatProjectText({ ...sampleProject, description: long });
    expect(text).toContain("description: ");
    expect(text).toContain("…");
    expect(text).not.toContain(long);
  });
});

describe("formatProjectListText", () => {
  it("handles an empty list", () => {
    expect(formatProjectListText([])).toBe("No projects.");
  });
});

describe("project JSON formatters", () => {
  it("emits parseable project JSON", () => {
    const parsed = JSON.parse(formatProjectJson(sampleProject)) as Project;
    expect(parsed).toEqual(sampleProject);
  });

  it("emits a parseable project array (list --json)", () => {
    const parsed = JSON.parse(formatProjectListJson([sampleProject])) as Project[];
    expect(parsed).toEqual([sampleProject]);
  });
});

describe("formatResourceText", () => {
  it("renders a readable resource block", () => {
    const text = formatResourceText(sampleResource);
    expect(text).toContain("id:          r1");
    expect(text).toContain("title:       React docs");
    expect(text).toContain("url:         https://react.dev");
    expect(text).toContain("forge:       https://forge.elmerjacobo.dev/resources?q=React%20docs");
    expect(text).toContain("category:    docs");
    expect(text).toContain("tags:        react, docs");
  });
});

describe("formatResourceListText", () => {
  it("handles an empty list", () => {
    expect(formatResourceListText([])).toBe("No resources.");
  });
});

describe("resource JSON formatters", () => {
  it("emits parseable resource JSON", () => {
    const parsed = JSON.parse(formatResourceJson(sampleResource)) as Resource;
    expect(parsed).toEqual({ ...sampleResource, forgeUrl: expect.any(String) });
  });

  it("emits a parseable resource array", () => {
    const parsed = JSON.parse(formatResourceListJson([sampleResource])) as Resource[];
    expect(parsed).toEqual([{ ...sampleResource, forgeUrl: expect.any(String) }]);
  });
});

describe("formatIdeaText", () => {
  it("renders a readable idea block", () => {
    const text = formatIdeaText(sampleIdea);
    expect(text).toContain("id:          i1");
    expect(text).toContain("title:       Coffee meetup app");
    expect(text).toContain("status:      exploring");
    expect(text).toContain("category:    mobile");
    expect(text).toContain("tags:        social, local");
    expect(text).toContain("links:       https://example.com/inspiration");
  });

  it("shows (none) for empty tags and links", () => {
    const text = formatIdeaText({ ...sampleIdea, tags: [], links: [] });
    expect(text).toContain("tags:        (none)");
    expect(text).toContain("links:       (none)");
  });
});

describe("formatIdeaListText", () => {
  it("handles an empty list", () => {
    expect(formatIdeaListText([])).toBe("No ideas.");
  });
});

describe("idea JSON formatters", () => {
  it("emits parseable idea JSON", () => {
    const parsed = JSON.parse(formatIdeaJson(sampleIdea)) as Idea;
    expect(parsed).toEqual(sampleIdea);
  });

  it("emits a parseable idea array", () => {
    const parsed = JSON.parse(formatIdeaListJson([sampleIdea])) as Idea[];
    expect(parsed).toEqual([sampleIdea]);
  });
});

describe("formatNoteText", () => {
  it("renders a readable note block with content last", () => {
    const text = formatNoteText(sampleNote);
    expect(text).toContain("id:          n1");
    expect(text).toContain("title:       Expo SDK 52 router");
    expect(text).toContain("projectId:   p1");
    expect(text).toContain("tags:        expo, rn-0.76");
    expect(text.endsWith("content:\nUse expo-router v4 layout.")).toBe(true);
  });

  it("shows (none) for a global note without tags", () => {
    const text = formatNoteText({ ...sampleNote, tags: [], projectId: null });
    expect(text).toContain("projectId:   (none)");
    expect(text).toContain("tags:        (none)");
  });
});

describe("formatNoteListText", () => {
  it("handles an empty list", () => {
    expect(formatNoteListText([])).toBe("No notes.");
  });
});

describe("note JSON formatters", () => {
  it("emits parseable note JSON", () => {
    expect(JSON.parse(formatNoteJson(sampleNote)) as Note).toEqual(sampleNote);
  });

  it("emits a parseable note array", () => {
    expect(JSON.parse(formatNoteListJson([sampleNote])) as Note[]).toEqual([sampleNote]);
  });
});

const sampleEntry: JournalEntry = {
  id: "j1",
  entryDate: "2026-11-10",
  kind: "meeting",
  body: "Sync with the client",
  projectId: null,
  createdAt: "2026-11-10T12:00:00.000Z",
  updatedAt: "2026-11-10T12:00:00.000Z",
};

describe("formatJournalEntryText", () => {
  it("renders the entry fields with the body last", () => {
    const text = formatJournalEntryText(sampleEntry);
    expect(text).toContain("id:          j1");
    expect(text).toContain("date:        2026-11-10");
    expect(text).toContain("kind:        meeting");
    expect(text).toContain("projectId:   (none)");
    expect(text.endsWith("body:        Sync with the client")).toBe(true);
  });

  it("serializes the entry as JSON", () => {
    expect(JSON.parse(formatJournalEntryJson(sampleEntry))).toEqual(sampleEntry);
  });
});

describe("formatWeekLogText", () => {
  const emptyDays = ["2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-15"].map(
    (date) => ({ date, entries: [], meetings: [], tickets: [] }),
  );
  const log: WeekLog = {
    weekStart: "2026-11-09",
    weekEnd: "2026-11-15",
    days: [
      {
        date: "2026-11-09",
        entries: [],
        meetings: [
          {
            id: "m1",
            title: "Kickoff",
            meetingAt: "2026-11-09T15:00:00.000Z",
            project: { id: "p1", name: "Forge" },
          },
        ],
        tickets: [
          {
            ticket: { ...sampleTicket, title: "Ship journal", column: "in_progress" },
            project: { id: "p1", name: "Forge" },
            events: [
              {
                id: "e1",
                ticketId: sampleTicket.id,
                eventType: "moved",
                fromColumn: "todo",
                toColumn: "in_progress",
                occurredAt: "2026-11-09T16:00:00.000Z",
              },
            ],
            comments: [],
          },
        ],
      },
      { date: "2026-11-10", entries: [sampleEntry], meetings: [], tickets: [] },
      ...emptyDays,
    ],
  };

  it("lists the seven days with entries, meetings and ticket activity", () => {
    const text = formatWeekLogText(log);
    expect(text.startsWith("Week 2026-11-09 to 2026-11-15")).toBe(true);
    expect(text).toContain("Mon 2026-11-09");
    expect(text).toContain("Sun 2026-11-15");
    expect(text).toContain("  meeting: Kickoff (Forge)");
    expect(text).toContain("  ticket: Ship journal [in_progress] (Forge) — 1 move");
    expect(text).toContain("  [meeting] Sync with the client  (id: j1)");
    expect(text.match(/\(nothing\)/g)).toHaveLength(5);
  });

  it("keeps the same structure in JSON", () => {
    expect(JSON.parse(formatWeekLogJson(log))).toEqual(log);
  });
});
