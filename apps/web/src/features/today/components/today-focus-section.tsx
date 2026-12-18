import Link from "next/link";

import { LinkButton } from "@/components/link-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { COLUMN_LABELS } from "@/features/dev-board/types/board";
import type { ReviewInboxColumn, ReviewInboxItem } from "@/features/dev-board/types/review-inbox";
import { formatMsShort } from "@/features/work-log/utils/weekly-markdown";
import { cn } from "@/lib/utils";
import type { TodayFocusTicket } from "../types";

const REVIEW_COLUMN_BADGE: Record<ReviewInboxColumn, string> = {
  validation:
    "border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  review: "border border-primary/30 bg-primary/10 text-primary",
};

const MAX_INBOX_PREVIEW = 5;

function isSafeHttpUrl(url: string | null): url is string {
  return typeof url === "string" && /^https?:\/\//i.test(url);
}

interface TodayFocusSectionProps {
  inProgressTickets: TodayFocusTicket[];
  reviewInbox: ReviewInboxItem[];
}

export function TodayFocusSection({
  inProgressTickets,
  reviewInbox,
}: TodayFocusSectionProps) {
  const previewInbox = reviewInbox.slice(0, MAX_INBOX_PREVIEW);
  const remainingInbox = reviewInbox.length - previewInbox.length;

  return (
    <section
      aria-labelledby="today-focus-heading"
      className="space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="today-focus-heading"
          className="text-sm font-semibold uppercase tracking-wide text-muted-foreground"
        >
          In focus now
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2">
              <CardTitle className="text-base">In Progress</CardTitle>
              <Badge variant="secondary">{inProgressTickets.length}</Badge>
            </div>
            <LinkButton
              href="/dev-board"
              size="sm"
              variant="ghost"
            >
              Dev Board
            </LinkButton>
          </CardHeader>
          <CardContent>
            {inProgressTickets.length === 0 ? (
              <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-border px-4 py-5">
                <p className="text-sm font-medium">No tickets in progress</p>
                <p className="text-xs text-muted-foreground">
                  Move a ticket to In Progress on your Dev Board to track it here.
                </p>
                <LinkButton
                  href="/dev-board"
                  size="sm"
                  variant="outline"
                >
                  Open Dev Board
                </LinkButton>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {inProgressTickets.map((ticket) => {
                  const elapsed = formatMsShort(ticket.totalElapsedMs) ?? "0m";
                  return (
                    <li
                      key={ticket.id}
                      className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/dev-board/${ticket.projectId}`}
                            className="truncate text-sm font-medium hover:underline"
                          >
                            {ticket.title}
                          </Link>
                          <Badge
                            variant="outline"
                            className="text-xs"
                          >
                            {ticket.projectName}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 font-medium",
                              ticket.isPaused
                                ? "text-muted-foreground"
                                : "text-emerald-600 dark:text-emerald-400",
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className={cn(
                                "size-1.5 rounded-full",
                                ticket.isPaused ? "bg-muted-foreground" : "bg-emerald-500",
                              )}
                            />
                            {ticket.isPaused ? "Paused" : "Running"}
                          </span>
                          <span>·</span>
                          <span>{elapsed}</span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {isSafeHttpUrl(ticket.prUrl) ? (
                          <a
                            href={ticket.prUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-7 items-center rounded-md border border-border px-2 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                          >
                            PR
                          </a>
                        ) : null}
                        <LinkButton
                          href={`/dev-board/${ticket.projectId}`}
                          size="sm"
                          variant="ghost"
                        >
                          Board
                        </LinkButton>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2">
              <CardTitle className="text-base">Review Inbox</CardTitle>
              <Badge variant="secondary">{reviewInbox.length}</Badge>
            </div>
            <LinkButton
              href="/dev-board/inbox"
              size="sm"
              variant="ghost"
            >
              Open Inbox
            </LinkButton>
          </CardHeader>
          <CardContent>
            {reviewInbox.length === 0 ? (
              <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-border px-4 py-5">
                <p className="text-sm font-medium">Review Inbox is empty</p>
                <p className="text-xs text-muted-foreground">
                  Tickets waiting in Validation or Review will appear here.
                </p>
                <LinkButton
                  href="/dev-board"
                  size="sm"
                  variant="outline"
                >
                  Open Dev Board
                </LinkButton>
              </div>
            ) : (
              <div className="space-y-3">
                <ul className="divide-y divide-border">
                  {previewInbox.map((item) => (
                    <li
                      key={item.ticketId}
                      className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant="outline"
                            className={cn("text-xs", REVIEW_COLUMN_BADGE[item.column])}
                          >
                            {COLUMN_LABELS[item.column]}
                          </Badge>
                          <Link
                            href={`/dev-board/${item.projectId}`}
                            className="truncate text-sm font-medium hover:underline"
                          >
                            {item.title}
                          </Link>
                        </div>
                        <p className="text-xs text-muted-foreground">{item.projectName}</p>
                      </div>

                      {isSafeHttpUrl(item.prUrl) ? (
                        <a
                          href={item.prUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-7 shrink-0 items-center rounded-md border border-border px-2 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                        >
                          PR
                        </a>
                      ) : null}
                    </li>
                  ))}
                </ul>

                {remainingInbox > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    +{remainingInbox} more in{" "}
                    <Link
                      href="/dev-board/inbox"
                      className="font-medium text-foreground hover:underline"
                    >
                      Review Inbox
                    </Link>
                  </p>
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
