import type { InsForgeClient } from "@insforge/sdk";
import { createActivityService } from "./activity-service.js";
import { createDevBoardService } from "./dev-board-service.js";
import { asRecord, asRows, stringField, throwIfError } from "./insforge-data.js";
import { addDays, localDate } from "./journal-dates.js";
import { createProjectsService } from "./projects-service.js";
import { groupActivity } from "./report-helpers.js";
import { JOURNAL_KINDS } from "./types.js";
import type {
  ActivityTicket,
  JournalEntry,
  JournalEntryCreateInput,
  JournalEntryUpdateInput,
  JournalKind,
  Ticket,
  WeekLog,
  WeekLogDay,
  WeekLogInput,
  WeekLogMeeting,
} from "./types.js";

const TABLE = "journal_entries";
const COLUMNS = "id,entry_date,kind,body,project_id,created_at,updated_at";
const MEETING_COLUMNS = "id,title,meeting_at,project_id";
const WEEK_DAYS = 7;

function kindField(value: unknown): JournalKind {
  if (typeof value !== "string" || !(JOURNAL_KINDS as readonly string[]).includes(value)) {
    throw new Error(`Invalid journal entry row: kind must be one of ${JOURNAL_KINDS.join(", ")}.`);
  }
  return value as JournalKind;
}

function projectIdField(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    throw new Error("Invalid journal entry row: project_id must be a string or null.");
  }
  return value;
}

export function mapRowToJournalEntry(value: unknown): JournalEntry {
  const row = asRecord(value, "journal entry row");
  return {
    id: stringField(row, "id", "journal entry row"),
    entryDate: stringField(row, "entry_date", "journal entry row"),
    kind: kindField(row.kind),
    body: stringField(row, "body", "journal entry row"),
    projectId: projectIdField(row.project_id),
    createdAt: stringField(row, "created_at", "journal entry row"),
    updatedAt: stringField(row, "updated_at", "journal entry row"),
  };
}

function sortByCreatedAt(entries: JournalEntry[]): JournalEntry[] {
  return entries.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Keep only the activity that happened on `date`; null when nothing is left. */
function ticketOnDate(
  entry: ActivityTicket,
  date: string,
  timeZone: string,
): ActivityTicket | null {
  const events = entry.events.filter((event) => localDate(event.occurredAt, timeZone) === date);
  const comments = entry.comments.filter(
    (comment) => localDate(comment.createdAt, timeZone) === date,
  );
  if (events.length === 0 && comments.length === 0) return null;
  return { ...entry, events, comments };
}

export type JournalServiceDeps = {
  client: InsForgeClient;
  /** IANA zone that decides which calendar day an instant falls on. */
  timeZone: string;
};

export function createJournalService({ client, timeZone: defaultTimeZone }: JournalServiceDeps) {
  const activity = createActivityService({ client });
  const board = createDevBoardService({ client });
  const projects = createProjectsService({ client });

  async function get(id: string): Promise<JournalEntry> {
    const response = await client.database.from(TABLE).select(COLUMNS).eq("id", id).maybeSingle();
    throwIfError(response.error, "Failed to get journal entry.");
    const data: unknown = response.data;
    if (data === null) throw new Error("Journal entry not found.");
    return mapRowToJournalEntry(data);
  }

  async function listEntries(
    weekStart: string,
    weekEnd: string,
    projectId?: string,
  ): Promise<JournalEntry[]> {
    let query = client.database
      .from(TABLE)
      .select(COLUMNS)
      .gte("entry_date", weekStart)
      .lte("entry_date", weekEnd);
    if (projectId) query = query.eq("project_id", projectId);
    const response = await query.order("created_at", { ascending: true });
    throwIfError(response.error, "Failed to list journal entries.");
    const data: unknown = response.data;
    return asRows(data, "journal entry list").map(mapRowToJournalEntry);
  }

  async function listMeetings(
    from: string,
    to: string,
    projectId?: string,
  ): Promise<Array<WeekLogMeeting & { projectId: string | null }>> {
    let query = client.database
      .from("meetings")
      .select(MEETING_COLUMNS)
      .gte("meeting_at", from)
      .lte("meeting_at", to);
    if (projectId) query = query.eq("project_id", projectId);
    const response = await query.order("meeting_at", { ascending: true });
    throwIfError(response.error, "Failed to list meetings.");
    const data: unknown = response.data;
    return asRows(data, "meeting list").map((value) => {
      const row = asRecord(value, "meeting row");
      return {
        id: stringField(row, "id", "meeting row"),
        title: stringField(row, "title", "meeting row"),
        meetingAt: stringField(row, "meeting_at", "meeting row"),
        projectId: projectIdField(row.project_id),
        project: null,
      };
    });
  }

  async function assertProjectExists(projectId: string | null | undefined): Promise<void> {
    if (projectId) await projects.get(projectId);
  }

  return {
    get,

    async create(input: JournalEntryCreateInput): Promise<JournalEntry> {
      await assertProjectExists(input.projectId);
      const response = await client.database
        .from(TABLE)
        .insert([
          {
            entry_date: input.entryDate ?? localDate(new Date(), defaultTimeZone),
            kind: input.kind,
            body: input.body,
            project_id: input.projectId ?? null,
          },
        ])
        .select(COLUMNS)
        .single();
      throwIfError(response.error, "Failed to create journal entry.");
      const data: unknown = response.data;
      return mapRowToJournalEntry(data);
    },

    async update(id: string, input: JournalEntryUpdateInput): Promise<JournalEntry> {
      const changes: Record<string, unknown> = {};
      if (input.entryDate !== undefined) changes.entry_date = input.entryDate;
      if (input.kind !== undefined) changes.kind = input.kind;
      if (input.body !== undefined) changes.body = input.body;
      if (input.projectId !== undefined) changes.project_id = input.projectId;
      if (Object.keys(changes).length === 0) {
        throw new Error("Nothing to update. Provide at least one field.");
      }

      await get(id);
      await assertProjectExists(input.projectId);
      const response = await client.database
        .from(TABLE)
        .update(changes)
        .eq("id", id)
        .select(COLUMNS)
        .single();
      throwIfError(response.error, "Failed to update journal entry.");
      const data: unknown = response.data;
      return mapRowToJournalEntry(data);
    },

    async delete(id: string): Promise<void> {
      await get(id);
      const response = await client.database.from(TABLE).delete().eq("id", id);
      throwIfError(response.error, "Failed to delete journal entry.");
    },

    async weekLog(input: WeekLogInput): Promise<WeekLog> {
      const timeZone = input.timeZone ?? defaultTimeZone;
      const weekStart = input.weekStart;
      const weekEnd = addDays(weekStart, WEEK_DAYS - 1);
      // Pad the UTC window by a day each side so any zone offset still lands in range;
      // exact day assignment happens below with localDate.
      const from = `${addDays(weekStart, -1)}T00:00:00.000Z`;
      const to = `${addDays(weekEnd, 2)}T00:00:00.000Z`;

      const projectList = input.projectId
        ? [await projects.get(input.projectId)]
        : await projects.list();
      const projectRefs = new Map(projectList.map((project) => [project.id, project]));

      const tickets: Ticket[] = [];
      for (const project of projectList) tickets.push(...(await board.list(project.id)));

      const [entries, meetings, events, comments] = await Promise.all([
        listEntries(weekStart, weekEnd, input.projectId),
        listMeetings(from, to, input.projectId),
        activity.listEvents(from, to),
        activity.listCommentsInRange(from, to),
      ]);
      const activeTickets = groupActivity({ tickets, projects: projectList, events, comments });

      const days: WeekLogDay[] = Array.from({ length: WEEK_DAYS }, (_, index) => {
        const date = addDays(weekStart, index);
        return {
          date,
          entries: sortByCreatedAt(entries.filter((entry) => entry.entryDate === date)),
          meetings: meetings
            .filter((meeting) => localDate(meeting.meetingAt, timeZone) === date)
            .map(({ projectId, ...meeting }) => {
              const project = projectId ? projectRefs.get(projectId) : undefined;
              return {
                ...meeting,
                project: project ? { id: project.id, name: project.name } : null,
              };
            }),
          tickets: activeTickets.flatMap((entry) => {
            const onDate = ticketOnDate(entry, date, timeZone);
            return onDate ? [onDate] : [];
          }),
        };
      });

      return { weekStart, weekEnd, days };
    },
  };
}

export type JournalService = ReturnType<typeof createJournalService>;
