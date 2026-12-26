import "server-only";

import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { TicketInput, TicketMoveInput, TicketTimeAdjustInput } from "../schemas/ticket";
import type { TimeEntry } from "../types/analytics";
import {
  type ColumnId,
  type ColumnPage,
  type Ticket,
  type TicketComment,
  type TicketComplexity,
  COLUMNS,
  TICKETS_PAGE_SIZE,
} from "../types/board";
import { TICKET_COLUMNS, ticketRowSchema, toTicket } from "../utils/ticket-row";

const ticketCommentRowSchema = z.object({
  id: z.string(),
  ticket_id: z.string(),
  body: z.string(),
  author: z.enum(["user", "agent"]),
  created_at: z.string(),
});

const timeEntryRowSchema = z.object({
  id: z.string(),
  ticket_id: z.string(),
  started_at: z.string(),
  ended_at: z.string(),
  duration_ms: z.coerce.number(),
});

export interface TicketPage {
  tickets: Ticket[];
  nextCursor: string | null;
  total: number;
}

const COMMENT_COLUMNS = "id,ticket_id,body,author,created_at";

const TIME_ENTRY_COLUMNS = "id,ticket_id,started_at,ended_at,duration_ms";

type TicketPlanningRpcParams = {
  p_start_date?: string;
  p_due_date?: string;
  p_complexity?: TicketComplexity;
  p_clear_start_date?: boolean;
  p_clear_due_date?: boolean;
  p_clear_complexity?: boolean;
};

type CreateTicketRpcParams = TicketPlanningRpcParams & {
  p_project_id: string;
  p_title: string;
  p_description: string;
  p_column_id: "backlog";
  p_priority: Ticket["priority"];
  p_responsible_name: string;
};

function toTicketComment(value: unknown): TicketComment {
  const row = ticketCommentRowSchema.parse(value);
  return {
    id: row.id,
    ticketId: row.ticket_id,
    author: row.author,
    body: row.body,
    createdAt: row.created_at,
  };
}

function toTimeEntry(value: unknown): TimeEntry {
  const row = timeEntryRowSchema.parse(value);
  return {
    id: row.id,
    ticketId: row.ticket_id,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    durationMs: row.duration_ms,
  };
}

function rpcTicket(value: unknown): Ticket {
  if (Array.isArray(value)) return toTicket(value[0]);
  return toTicket(value);
}

function failure(error: { message?: string } | null, fallback: string): Error {
  return new Error(error?.message || fallback);
}

type SupabaseClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

async function readTicket(supabase: SupabaseClient, ticketId: string): Promise<Ticket | null> {
  const { data, error } = await supabase
    .from("dev_board_tickets")
    .select(TICKET_COLUMNS)
    .eq("id", ticketId)
    .maybeSingle();
  if (error) throw failure(error, "Ticket not found.");
  if (!data) return null;
  return toTicket(data);
}

async function getTicket(supabase: SupabaseClient, ticketId: string): Promise<Ticket> {
  const ticket = await readTicket(supabase, ticketId);
  if (!ticket) throw new Error("Ticket not found.");
  return ticket;
}

async function commentCounts(
  supabase: SupabaseClient,
  ticketIds: string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (ticketIds.length === 0) return counts;

  const { data, error } = await supabase
    .from("dev_board_ticket_comments")
    .select("ticket_id")
    .in("ticket_id", ticketIds);
  if (error) throw failure(error, "Failed to load ticket comments.");

  const rows = z.object({ ticket_id: z.string() }).array().parse(data);
  for (const row of rows) {
    counts.set(row.ticket_id, (counts.get(row.ticket_id) ?? 0) + 1);
  }
  return counts;
}

function handoff(ticket: Pick<Ticket, "branch" | "prUrl">): { p_branch: string; p_pr_url: string } {
  return {
    p_branch: ticket.branch ?? "",
    p_pr_url: ticket.prUrl ?? "",
  };
}

function assertPlanningDateOrder(startDate: string | null, dueDate: string | null): void {
  if (startDate && dueDate && Date.parse(startDate) > Date.parse(dueDate)) {
    throw new Error("Start Date must be on or before Due Date.");
  }
}

function planningUpdateParams(ticket: TicketInput, previous: Ticket): TicketPlanningRpcParams {
  const params: TicketPlanningRpcParams = {};
  if (ticket.startDate !== undefined && ticket.startDate !== previous.startDate) {
    if (ticket.startDate === null) params.p_clear_start_date = true;
    else params.p_start_date = ticket.startDate;
  }
  if (ticket.dueDate !== undefined && ticket.dueDate !== previous.dueDate) {
    if (ticket.dueDate === null) params.p_clear_due_date = true;
    else params.p_due_date = ticket.dueDate;
  }
  if (ticket.complexity !== undefined && ticket.complexity !== previous.complexity) {
    if (ticket.complexity === null) params.p_clear_complexity = true;
    else params.p_complexity = ticket.complexity;
  }
  return params;
}

export const devBoardService = {
  async getTicket(ticketId: string): Promise<Ticket | null> {
    const supabase = await createSupabaseServerClient();
    return readTicket(supabase, ticketId);
  },

  async fetchTicketPage(
    projectId: string,
    column: ColumnId,
    cursor: string | null,
  ): Promise<TicketPage> {
    const supabase = await createSupabaseServerClient();
    const offset = cursor ? Number(cursor) : 0;
    const { data, error, count } = await supabase
      .from("dev_board_tickets")
      .select(TICKET_COLUMNS, { count: "exact" })
      .eq("project_id", projectId)
      .eq("column_id", column)
      .order("position", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + TICKETS_PAGE_SIZE - 1);
    if (error) throw failure(error, "Failed to load tickets.");
    const tickets = ticketRowSchema.array().parse(data).map(toTicket);
    const counts = await commentCounts(
      supabase,
      tickets.map((ticket) => ticket.id),
    );
    const nextOffset = offset + tickets.length;
    return {
      tickets: tickets.map((ticket) => ({
        ...ticket,
        commentCount: counts.get(ticket.id) ?? 0,
      })),
      nextCursor: tickets.length === TICKETS_PAGE_SIZE ? String(nextOffset) : null,
      total: count ?? tickets.length,
    };
  },

  async fetchBoardPages(projectId: string): Promise<ColumnPage[]> {
    return Promise.all(
      COLUMNS.map(async (column) => ({
        column,
        ...(await devBoardService.fetchTicketPage(projectId, column, null)),
      })),
    );
  },

  async createTicket(input: {
    projectId: string;
    title: string;
    description: string;
    priority: Ticket["priority"];
    responsibleName?: string | null;
    startDate?: string | null;
    dueDate?: string | null;
    complexity?: TicketComplexity | null;
  }): Promise<Ticket> {
    assertPlanningDateOrder(input.startDate ?? null, input.dueDate ?? null);
    const supabase = await createSupabaseServerClient();
    const params: CreateTicketRpcParams = {
      p_project_id: input.projectId,
      p_title: input.title,
      p_description: input.description,
      p_column_id: "backlog",
      p_priority: input.priority,
      p_responsible_name: input.responsibleName ?? "",
    };
    if (input.startDate) params.p_start_date = input.startDate;
    if (input.dueDate) params.p_due_date = input.dueDate;
    if (input.complexity) params.p_complexity = input.complexity;

    const { data, error } = await supabase.rpc("create_dev_board_ticket", params);
    if (error) throw failure(error, "Failed to create ticket.");
    return rpcTicket(data);
  },

  async updateTicket(ticket: TicketInput): Promise<Ticket> {
    const supabase = await createSupabaseServerClient();
    const previous = await getTicket(supabase, ticket.id);
    assertPlanningDateOrder(
      ticket.startDate === undefined ? previous.startDate : ticket.startDate,
      ticket.dueDate === undefined ? previous.dueDate : ticket.dueDate,
    );
    if (previous.column !== ticket.column) {
      const { data, error } = await supabase.rpc("move_dev_board_ticket", {
        p_ticket_id: ticket.id,
        p_column_id: ticket.column,
        ...handoff(ticket),
      });
      if (error) throw failure(error, "Failed to move ticket.");
      return rpcTicket(data);
    }
    if (
      previous.timerStartedAt !== ticket.timerStartedAt ||
      previous.isPaused !== ticket.isPaused
    ) {
      const { data, error } = await supabase.rpc("set_dev_board_ticket_timer", {
        p_ticket_id: ticket.id,
        p_action: ticket.isPaused ? "pause" : "resume",
      });
      if (error) throw failure(error, "Failed to update timer.");
      return rpcTicket(data);
    }
    const { data, error } = await supabase.rpc("update_dev_board_ticket", {
      p_ticket_id: ticket.id,
      p_title: ticket.title,
      p_description: ticket.description,
      p_priority: ticket.priority,
      ...handoff(ticket),
      p_responsible_name: ticket.responsibleName ?? "",
      ...planningUpdateParams(ticket, previous),
    });
    if (error) throw failure(error, "Failed to update ticket.");
    return rpcTicket(data);
  },

  async moveTicket(input: TicketMoveInput): Promise<Ticket> {
    const supabase = await createSupabaseServerClient();
    const params: Record<string, unknown> = {
      p_ticket_id: input.ticketId,
      p_column_id: input.column,
    };
    if (input.aboveTicketId !== undefined) params.p_above_ticket_id = input.aboveTicketId;
    if (input.belowTicketId !== undefined) params.p_below_ticket_id = input.belowTicketId;

    const { data, error } = await supabase.rpc("move_dev_board_ticket", params);
    if (error) throw failure(error, "Failed to move ticket.");
    return rpcTicket(data);
  },

  async adjustTicketTime(input: TicketTimeAdjustInput): Promise<Ticket> {
    const supabase = await createSupabaseServerClient();
    const params: Record<string, unknown> = {
      p_ticket_id: input.ticketId,
      p_action: input.action,
      p_ended_at:
        input.action === "stop_at"
          ? input.endedAt
          : input.action === "add_entry"
            ? (input.endedAt ?? null)
            : null,
      p_duration_ms:
        input.action === "set_last_duration" ||
        input.action === "set_total" ||
        input.action === "stop_with_duration" ||
        input.action === "add_entry" ||
        input.action === "update_entry"
          ? input.durationMs
          : null,
    };
    if (input.action === "update_entry" || input.action === "delete_entry") {
      params.p_entry_id = input.entryId;
    }
    const { data, error } = await supabase.rpc("adjust_dev_board_ticket_time", params);
    if (error) throw failure(error, "Failed to adjust ticket time.");
    return rpcTicket(data);
  },

  async listTimeEntries(ticketId: string): Promise<TimeEntry[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("dev_board_time_entries")
      .select(TIME_ENTRY_COLUMNS)
      .eq("ticket_id", ticketId)
      .order("started_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(200);
    if (error) throw failure(error, "Failed to load ticket time entries.");
    return timeEntryRowSchema.array().parse(data).map(toTimeEntry);
  },

  async lastTimeEntry(ticketId: string): Promise<TimeEntry | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("dev_board_time_entries")
      .select(TIME_ENTRY_COLUMNS)
      .eq("ticket_id", ticketId)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw failure(error, "Failed to load ticket time entries.");
    return data ? toTimeEntry(data) : null;
  },

  async listComments(ticketId: string): Promise<TicketComment[]> {
    const supabase = await createSupabaseServerClient();
    await getTicket(supabase, ticketId);
    const { data, error } = await supabase
      .from("dev_board_ticket_comments")
      .select(COMMENT_COLUMNS)
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true });
    if (error) throw failure(error, "Failed to load ticket comments.");
    return ticketCommentRowSchema.array().parse(data).map(toTicketComment);
  },

  async createComment(ticketId: string, body: string): Promise<TicketComment> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("dev_board_ticket_comments")
      .insert([{ ticket_id: ticketId, body, author: "user" }])
      .select(COMMENT_COLUMNS)
      .single();
    if (error) throw failure(error, "Failed to create ticket comment.");
    return toTicketComment(data);
  },

  async deleteTicket(ticketId: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("delete_dev_board_ticket", {
      p_ticket_id: ticketId,
    });
    if (error) throw failure(error, "Failed to delete ticket.");
  },
};
