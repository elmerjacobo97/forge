import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { COMPLEXITY_LABELS, type Ticket } from "../types/board";
import { formatLocalDateTime } from "../utils/planning-dates";
import { TicketComments } from "./ticket-comments";

function TicketPlanningItem({ ticket }: { ticket: Ticket }) {
  const startDateLabel = formatLocalDateTime(ticket.startDate);
  const dueDateLabel = formatLocalDateTime(ticket.dueDate);

  return (
    <Item
      variant="muted"
      size="sm"
    >
      <ItemContent>
        <ItemTitle>Planning</ItemTitle>
        <ItemDescription className="line-clamp-none">
          <span className="block">
            <span className="font-medium">Complexity:</span>{" "}
            {ticket.complexity ? COMPLEXITY_LABELS[ticket.complexity] : "Not set"}
          </span>
          <span className="block">
            <span className="font-medium">Start Date:</span>{" "}
            {startDateLabel && ticket.startDate ? (
              <time dateTime={ticket.startDate}>{startDateLabel}</time>
            ) : (
              "Not scheduled"
            )}
          </span>
          <span className="block">
            <span className="font-medium">Due Date:</span>{" "}
            {dueDateLabel && ticket.dueDate ? (
              <time dateTime={ticket.dueDate}>{dueDateLabel}</time>
            ) : (
              "Not scheduled"
            )}
          </span>
        </ItemDescription>
      </ItemContent>
    </Item>
  );
}

function TicketPullRequestItem({ prUrl }: { prUrl: string }) {
  return (
    <Item
      variant="outline"
      size="sm"
      render={
        <a
          href={prUrl}
          target="_blank"
          rel="noreferrer"
        />
      }
    >
      <ItemContent>
        <ItemTitle>Pull request</ItemTitle>
        <ItemDescription className="line-clamp-none text-xs break-all">{prUrl}</ItemDescription>
      </ItemContent>
    </Item>
  );
}

function TicketTextItem({ label, text }: { label: string; text: string }) {
  return (
    <Item
      variant="muted"
      size="sm"
    >
      <ItemContent>
        <ItemTitle>{label}</ItemTitle>
        <ItemDescription className="line-clamp-none break-all">{text}</ItemDescription>
      </ItemContent>
    </Item>
  );
}

export function TicketDetailBody({ ticket }: { ticket: Ticket }) {
  return (
    <div className="flex flex-col gap-4">
      <Separator />
      <p className="text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">
        {ticket.description.trim() ? ticket.description : "No description."}
      </p>
      <ItemGroup className="gap-2">
        <TicketPlanningItem ticket={ticket} />
        {ticket.responsibleName ? (
          <TicketTextItem
            label="Responsible"
            text={ticket.responsibleName}
          />
        ) : null}
        {ticket.branch?.trim() ? (
          <TicketTextItem
            label="Branch"
            text={ticket.branch}
          />
        ) : null}
        {ticket.prUrl ? <TicketPullRequestItem prUrl={ticket.prUrl} /> : null}
      </ItemGroup>
      <section
        aria-label="Comments"
        className="flex flex-col gap-2"
      >
        <h3 className="text-sm font-medium">Comments</h3>
        <TicketComments ticketId={ticket.id} />
      </section>
    </div>
  );
}
