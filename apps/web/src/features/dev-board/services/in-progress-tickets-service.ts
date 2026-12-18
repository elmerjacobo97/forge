import "server-only";

import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PRIORITIES, type Priority } from "../types/board";
import { PROJECT_STATUSES } from "../types/project";

export interface InProgressTicketItem {
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  priority: Priority;
  isPaused: boolean;
  timerStartedAt: string | null;
  totalElapsedMs: number;
  lastMovedAt: string;
  prUrl: string | null;
}

const IN_PROGRESS_TICKET_COLUMNS =
  "id,project_id,title,priority,is_paused,timer_started_at,total_elapsed_ms,last_moved_at,pr_url";
const PROJECT_COLUMNS = "id,name,status";

const inProgressTicketRowSchema = z.object({
  id: z.string(),
  project_id: z.string(),
  title: z.string(),
  priority: z.enum(PRIORITIES),
  is_paused: z.boolean(),
  timer_started_at: z.string().nullable(),
  total_elapsed_ms: z.coerce.number(),
  last_moved_at: z.string(),
  pr_url: z.string().nullable(),
});

const projectRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.enum(PROJECT_STATUSES),
});

function failure(error: { message?: string } | null, fallback: string): Error {
  return new Error(error?.message || fallback);
}

function effectiveElapsedMs(
  totalElapsedMs: number,
  isPaused: boolean,
  timerStartedAt: string | null,
  nowMs: number,
): number {
  if (isPaused || !timerStartedAt) return totalElapsedMs;
  const startedMs = Date.parse(timerStartedAt);
  if (!Number.isFinite(startedMs)) return totalElapsedMs;
  return totalElapsedMs + Math.max(0, nowMs - startedMs);
}

export async function listInProgressTickets(now = new Date()): Promise<InProgressTicketItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data: ticketData, error: ticketError } = await supabase
    .from("dev_board_tickets")
    .select(IN_PROGRESS_TICKET_COLUMNS)
    .eq("column_id", "in_progress");
  if (ticketError) throw failure(ticketError, "Failed to load in-progress tickets.");

  const tickets = inProgressTicketRowSchema.array().parse(ticketData ?? []);
  if (tickets.length === 0) return [];

  const projectIds = [...new Set(tickets.map((ticket) => ticket.project_id))];
  const { data: projectData, error: projectError } = await supabase
    .from("dev_board_projects")
    .select(PROJECT_COLUMNS)
    .in("id", projectIds);
  if (projectError) throw failure(projectError, "Failed to load projects for in-progress tickets.");

  const projects = new Map(
    projectRowSchema
      .array()
      .parse(projectData ?? [])
      .map((project) => [project.id, project]),
  );

  const nowMs = now.getTime();
  const visible: InProgressTicketItem[] = [];
  for (const ticket of tickets) {
    const project = projects.get(ticket.project_id);
    if (!project || project.status === "archived") continue;
    visible.push({
      id: ticket.id,
      projectId: ticket.project_id,
      projectName: project.name,
      title: ticket.title,
      priority: ticket.priority,
      isPaused: ticket.is_paused,
      timerStartedAt: ticket.timer_started_at,
      totalElapsedMs: effectiveElapsedMs(
        ticket.total_elapsed_ms,
        ticket.is_paused,
        ticket.timer_started_at,
        nowMs,
      ),
      lastMovedAt: ticket.last_moved_at,
      prUrl: ticket.pr_url,
    });
  }

  return visible.sort((a, b) => {
    if (a.isPaused !== b.isPaused) return a.isPaused ? 1 : -1;
    const movedDiff = b.lastMovedAt.localeCompare(a.lastMovedAt);
    if (movedDiff !== 0) return movedDiff;
    return a.id.localeCompare(b.id);
  });
}
