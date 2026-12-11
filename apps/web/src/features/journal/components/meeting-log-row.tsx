import Link from "next/link";
import { format } from "date-fns";
import { HugeiconsIcon } from "@hugeicons/react";
import { Calendar03Icon } from "@hugeicons/core-free-icons";

import { Badge } from "@/components/ui/badge";
import type { WeekLogMeeting } from "../types";

export function MeetingLogRow({ meeting }: { meeting: WeekLogMeeting }) {
  return (
    <Link
      href={`/meetings/${meeting.id}`}
      className="group flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-accent/40"
    >
      <HugeiconsIcon
        icon={Calendar03Icon}
        strokeWidth={1.8}
        className="size-3.5 shrink-0 text-muted-foreground"
      />
      <span className="min-w-0 flex-1 truncate leading-snug group-hover:underline">
        {meeting.title}
      </span>
      {meeting.project ? (
        <Badge
          variant="outline"
          className="max-w-40 truncate text-xs rounded-md"
        >
          {meeting.project.name}
        </Badge>
      ) : null}
      <time
        dateTime={meeting.meetingAt}
        className="text-xs tabular-nums text-muted-foreground"
      >
        {format(new Date(meeting.meetingAt), "h:mm a")}
      </time>
    </Link>
  );
}
