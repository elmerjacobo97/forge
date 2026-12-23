"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getTicketAction, updateTicketAction } from "../actions";
import type { TicketFormValues } from "../schemas/ticket";
import { COLUMN_LABELS, type Ticket } from "../types/board";
import type { ReviewInboxColumn, ReviewInboxItem } from "../types/review-inbox";
import { TicketDetailDialog } from "./ticket-detail-dialog";
import { TicketForm } from "./ticket-form";
import { LinkButton } from "@/components/link-button";

const COLUMN_BADGE: Record<ReviewInboxColumn, string> = {
  validation:
    "border border-amber-500/30 bg-amber-500/10 px-1.5 text-amber-700 dark:text-amber-300",
  review: "border border-primary/30 bg-primary/10 px-1.5 text-primary",
};

export function ReviewInbox({ items }: { items: ReviewInboxItem[] }) {
  const [edits, setEdits] = useState<Record<string, Pick<ReviewInboxItem, "title" | "prUrl">>>({});
  const rows = items.map((item) => ({ ...item, ...edits[item.ticketId] }));
  const [selected, setSelected] = useState<ReviewInboxItem | null>(null);
  const [editTicket, setEditTicket] = useState<Ticket | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [, startMutating] = useTransition();

  function openTicket(item: ReviewInboxItem) {
    startMutating(async () => {
      const result = await getTicketAction(item.ticketId);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      setSelected(item);
      setEditTicket(result.data);
      setDetailOpen(true);
    });
  }

  function openEditor() {
    setDetailOpen(false);
    setFormOpen(true);
  }

  function handleSubmit(values: TicketFormValues) {
    if (!editTicket) return;
    const current = editTicket;

    startMutating(async () => {
      const result = await updateTicketAction({ ...current, ...values });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      setEdits((current) => ({
        ...current,
        [result.data.id]: { title: result.data.title, prUrl: result.data.prUrl },
      }));
      toast.success("Ticket updated.");
    });
  }

  return (
    <div className="flex h-full flex-col gap-4">
      <div>
        <LinkButton
          href="/dev-board"
          size="sm"
          variant="outline"
          className="mb-3"
        >
          <HugeiconsIcon
            icon={ArrowLeft01Icon}
            strokeWidth={2}
            className="size-3.5"
          />
          Projects
        </LinkButton>
        <h1 className="font-pixel text-xl tracking-tight">Inbox</h1>
        <p className="text-xs text-muted-foreground">Tickets waiting in validation or review.</p>
      </div>

      {items.length === 0 ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyTitle>Nothing waiting in validation or review.</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <Table className="table-fixed">
          <TableHeader>
            <TableRow>
              <TableHead className="hidden w-[14%] sm:table-cell">Project</TableHead>
              <TableHead className="sm:w-[22%]">Title</TableHead>
              <TableHead className="w-28">Column</TableHead>
              <TableHead className="hidden w-16 sm:table-cell">PR</TableHead>
              <TableHead className="hidden sm:table-cell">Comment</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((item) => (
              <TableRow key={item.ticketId}>
                <TableCell className="hidden max-w-0 align-top sm:table-cell">
                  <Link
                    href={`/dev-board/${item.projectId}`}
                    className="block truncate hover:underline"
                  >
                    {item.projectName}
                  </Link>
                </TableCell>
                <TableCell className="align-top whitespace-normal sm:max-w-0">
                  <button
                    type="button"
                    className="block max-w-full text-left font-medium wrap-anywhere hover:underline sm:truncate"
                    onClick={() => openTicket(item)}
                  >
                    {item.title}
                  </button>
                  <p className="text-xs text-muted-foreground sm:hidden">
                    {`in ${item.projectName}`}
                  </p>
                </TableCell>
                <TableCell className="align-top">
                  <Badge className={COLUMN_BADGE[item.column]}>{COLUMN_LABELS[item.column]}</Badge>
                </TableCell>
                <TableCell className="hidden align-top sm:table-cell">
                  {item.prUrl ? (
                    <a
                      href={item.prUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Badge
                        variant="outline"
                        className="border px-1.5"
                      >
                        PR
                      </Badge>
                    </a>
                  ) : null}
                </TableCell>
                <TableCell className="hidden max-w-0 align-top whitespace-normal sm:table-cell">
                  {item.comment ? (
                    <div className="flex min-w-0 flex-col gap-1">
                      <Badge
                        variant={item.comment.author === "agent" ? "secondary" : "outline"}
                        className="h-4 w-fit border px-1.5 normal-case tracking-normal"
                      >
                        {item.comment.author === "agent" ? "agent" : "you"}
                      </Badge>
                      <p className="line-clamp-2 text-xs leading-snug text-muted-foreground">
                        {item.comment.excerpt}
                      </p>
                    </div>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <TicketDetailDialog
        ticket={editTicket}
        projectName={selected?.projectName ?? ""}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onEdit={openEditor}
      />
      <TicketForm
        key={editTicket?.id ?? "new"}
        open={formOpen}
        onOpenChange={setFormOpen}
        editTicket={editTicket}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
