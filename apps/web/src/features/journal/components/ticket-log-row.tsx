import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Task01Icon } from "@hugeicons/core-free-icons";

import { Badge } from "@/components/ui/badge";
import { COLUMN_LABELS } from "@/features/dev-board/types/board";
import type { ActivityTicket } from "@forge/core";
import { ticketActivitySummary } from "../utils/ticket-activity";

export function TicketLogRow({ activity }: { activity: ActivityTicket }) {
  const { ticket, project, events, comments } = activity;

  return (
    <Link
      href={`/dev-board/${ticket.projectId}?ticket=${ticket.id}`}
      className="group flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-accent/40"
    >
      <HugeiconsIcon
        icon={Task01Icon}
        strokeWidth={1.8}
        className="size-3.5 shrink-0 text-muted-foreground"
      />
      <span className="min-w-0 flex-1 truncate leading-snug group-hover:underline">
        {ticket.title}
      </span>
      <span className="hidden text-xs text-muted-foreground sm:inline">
        {ticketActivitySummary(events.length, comments.length)}
      </span>
      <Badge
        variant="secondary"
        className="text-xs rounded-md"
      >
        {COLUMN_LABELS[ticket.column]}
      </Badge>
      {project ? (
        <Badge
          variant="outline"
          className="max-w-40 truncate text-xs rounded-md"
        >
          {project.name}
        </Badge>
      ) : null}
    </Link>
  );
}
