import type { WeekLogDay } from "../types";
import type { JournalProject } from "../types";
import { dayHeading } from "../utils/journal-week";
import { AddEntryButton } from "./add-entry-button";
import { EntryRow } from "./entry-row";
import { MeetingLogRow } from "./meeting-log-row";
import { TicketLogRow } from "./ticket-log-row";

export function JournalDay({
  day,
  isToday,
  projectId,
  projects,
}: {
  day: WeekLogDay;
  isToday: boolean;
  projectId?: string;
  projects: JournalProject[];
}) {
  const isEmpty = day.entries.length + day.meetings.length + day.tickets.length === 0;

  return (
    <section
      aria-labelledby={`day-${day.date}`}
      className="space-y-1.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id={`day-${day.date}`}
          className="text-sm font-medium"
        >
          {dayHeading(day.date)}
          {isToday ? <span className="ml-2 text-xs text-muted-foreground">Today</span> : null}
        </h2>
        <AddEntryButton
          date={day.date}
          defaultProjectId={projectId}
          projects={projects}
        />
      </div>

      {isEmpty ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground">
          Nothing logged.
        </p>
      ) : (
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {day.meetings.map((meeting) => (
            <MeetingLogRow
              key={meeting.id}
              meeting={meeting}
            />
          ))}
          {day.tickets.map((activity) => (
            <TicketLogRow
              key={activity.ticket.id}
              activity={activity}
            />
          ))}
          {day.entries.map((entry) => (
            <EntryRow
              key={entry.id}
              entry={entry}
              projects={projects}
            />
          ))}
        </div>
      )}
    </section>
  );
}
