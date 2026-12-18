import { WORK_LOG_KINDS, WORK_LOG_KIND_LABELS } from "../types";
import type {
  WeeklyTicketActivity,
  WorkLog,
  WorkLogKind,
  WorkLogProjectOption,
} from "../types";

export function formatMinutesShort(minutes: number): string {
  const rounded = Math.round(minutes);
  if (rounded <= 0) return "0m";
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

export function formatMsShort(ms: number): string | null {
  const minutes = Math.round(ms / 60_000);
  if (minutes <= 0) return null;
  return formatMinutesShort(minutes);
}

export function sumWeeklyTicketElapsedMs(tickets: WeeklyTicketActivity[]): number {
  return tickets.reduce(
    (sum, ticket) => sum + (ticket.weekElapsedMs > 0 ? ticket.weekElapsedMs : ticket.totalElapsedMs),
    0,
  );
}

export interface WeeklyMarkdownInput {
  weekStart: string;
  weekEnd: string;
  tickets: WeeklyTicketActivity[];
  workLogs: WorkLog[];
  projects: WorkLogProjectOption[];
}

export function buildWeeklyMarkdown(input: WeeklyMarkdownInput): string {
  const lines: string[] = [`# Weekly Summary (${input.weekStart} – ${input.weekEnd})`];

  if (input.tickets.length === 0 && input.workLogs.length === 0) {
    lines.push("", "No tickets or work logs recorded for this week.");
    return lines.join("\n");
  }

  const totalWorkLogMinutes = input.workLogs.reduce(
    (sum, log) => sum + (log.durationMinutes ?? 0),
    0,
  );
  const totalTicketMs = sumWeeklyTicketElapsedMs(input.tickets);

  const summaryParts = [
    `${input.tickets.length} ticket(s)`,
    `${input.workLogs.length} work log(s)`,
  ];
  if (totalTicketMs > 0) {
    const devTime = formatMsShort(totalTicketMs);
    if (devTime) summaryParts.push(`Dev: ${devTime}`);
  }
  if (totalWorkLogMinutes > 0) {
    summaryParts.push(`Work Log: ${formatMinutesShort(totalWorkLogMinutes)}`);
  }
  lines.push("", `**Totals:** ${summaryParts.join(" · ")}`);

  const projectNames = new Map(input.projects.map((project) => [project.id, project.name]));
  const projectIds = new Set<string>();
  for (const ticket of input.tickets) {
    projectIds.add(ticket.projectId);
    if (!projectNames.has(ticket.projectId)) {
      projectNames.set(ticket.projectId, ticket.projectName);
    }
  }
  for (const log of input.workLogs) {
    if (log.projectId) projectIds.add(log.projectId);
  }

  const sortedProjectIds = Array.from(projectIds).sort((a, b) =>
    (projectNames.get(a) ?? a).localeCompare(projectNames.get(b) ?? b),
  );

  const renderWorkLogsByKind = (logs: WorkLog[]) => {
    for (const kind of WORK_LOG_KINDS) {
      const ofKind = logs.filter((log) => log.kind === kind);
      if (ofKind.length === 0) continue;
      lines.push("", `### ${WORK_LOG_KIND_LABELS[kind as WorkLogKind]}`);
      for (const log of ofKind) {
        const duration =
          log.durationMinutes !== null ? ` (${formatMinutesShort(log.durationMinutes)})` : "";
        const participants =
          log.participants.length > 0 ? ` — ${log.participants.join(", ")}` : "";
        lines.push(`- ${log.summary}${duration}${participants}`);
      }
    }
  };

  for (const projectId of sortedProjectIds) {
    const projectName = projectNames.get(projectId) ?? "Unknown project";
    const projectTickets = input.tickets.filter((t) => t.projectId === projectId);
    const projectLogs = input.workLogs.filter((l) => l.projectId === projectId);

    lines.push("", `## ${projectName}`);

    if (projectTickets.length > 0) {
      lines.push("", "### Tickets");
      for (const ticket of projectTickets) {
        const elapsed =
          ticket.weekElapsedMs > 0
            ? formatMsShort(ticket.weekElapsedMs)
            : formatMsShort(ticket.totalElapsedMs);
        const duration = elapsed ? ` (${elapsed})` : "";
        lines.push(`- [${ticket.column}] ${ticket.title}${duration}`);
      }
    }

    if (projectLogs.length > 0) {
      renderWorkLogsByKind(projectLogs);
    }
  }

  const generalLogs = input.workLogs.filter((log) => log.projectId === null);
  if (generalLogs.length > 0) {
    lines.push("", "## General");
    renderWorkLogsByKind(generalLogs);
  }

  return lines.join("\n");
}
