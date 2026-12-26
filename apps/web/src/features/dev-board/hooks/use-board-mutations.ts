import { useTransition, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";

import {
  createTicketAction,
  deleteTicketAction,
  moveTicketAction,
  updateTicketAction,
} from "../actions";
import type { TicketFormValues } from "../schemas/ticket";
import type { ColumnId, Ticket } from "../types/board";
import { removeTicket, restoreTicket, upsertTicket, type ColumnRecord } from "../utils/board-state";
import { staleSessionMsForMove } from "../utils/stale-session";
import { planTicketMove, type TicketMovePlan } from "../utils/tickets";

export type MovePrompt = { ticket: Ticket; sessionMs: number };

interface UseBoardMutationsOptions {
  projectId: string;
  columns: ColumnRecord;
  setColumns: Dispatch<SetStateAction<ColumnRecord>>;
  onStaleMove: (prompt: MovePrompt) => void;
  refreshBoard?: () => Promise<void>;
}

export function useBoardMutations({
  projectId,
  columns,
  setColumns,
  onStaleMove,
  refreshBoard,
}: UseBoardMutationsOptions) {
  const [, startMutating] = useTransition();

  function persistTicket(
    ticket: Ticket,
    previous: ColumnRecord,
    onSaved?: (saved: Ticket) => void,
  ) {
    startMutating(async () => {
      try {
        const result = await updateTicketAction(ticket);
        if (!result.ok) {
          setColumns((current) => restoreTicket(current, previous, ticket.id));
          toast.error(result.message);
          return;
        }

        setColumns((current) => upsertTicket(current, result.data));
        onSaved?.(result.data);
      } catch (error) {
        setColumns((current) => restoreTicket(current, previous, ticket.id));
        toast.error(error instanceof Error ? error.message : "Failed to update ticket.");
      }
    });
  }

  function handleUpdate(ticket: Ticket) {
    const previous = columns;
    setColumns((current) => upsertTicket(current, ticket));
    persistTicket(ticket, previous);
  }

  function handleDelete(ticket: Ticket) {
    const previous = columns;
    setColumns((current) => removeTicket(current, ticket));

    startMutating(async () => {
      try {
        const result = await deleteTicketAction(ticket.id);
        if (!result.ok) {
          setColumns((current) => restoreTicket(current, previous, ticket.id));
          toast.error(result.message);
          return;
        }

        toast.success("Ticket deleted.");
      } catch (error) {
        setColumns((current) => restoreTicket(current, previous, ticket.id));
        toast.error(error instanceof Error ? error.message : "Failed to delete ticket.");
      }
    });
  }

  function handleCreate(values: TicketFormValues) {
    startMutating(async () => {
      try {
        const result = await createTicketAction({ projectId, ...values });
        if (!result.ok) {
          toast.error(result.message);
          return;
        }

        setColumns((current) => upsertTicket(current, result.data));
        toast.success("Ticket created.");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Failed to create ticket.");
      }
    });
  }

  function handleAdjusted(ticket: Ticket) {
    setColumns((current) => upsertTicket(current, ticket));
  }

  function commitMove(plan: TicketMovePlan, staleSessionMs: number | null) {
    const previous = columns;
    setColumns((current) => upsertTicket(current, plan.ticket));

    startMutating(async () => {
      try {
        const result = await moveTicketAction({
          ticketId: plan.ticket.id,
          column: plan.ticket.column,
          ...(plan.slot
            ? {
                aboveTicketId: plan.slot.aboveTicketId,
                belowTicketId: plan.slot.belowTicketId,
              }
            : {}),
        });
        if (!result.ok) {
          setColumns((current) => restoreTicket(current, previous, plan.ticket.id));
          toast.error(result.message);
          return;
        }

        setColumns((current) => upsertTicket(current, result.data));
        if (plan.needsRebalance || result.data.position !== plan.ticket.position) {
          void refreshBoard?.();
        }
        if (staleSessionMs !== null) {
          onStaleMove({ ticket: result.data, sessionMs: staleSessionMs });
        }
      } catch (error) {
        setColumns((current) => restoreTicket(current, previous, plan.ticket.id));
        toast.error(error instanceof Error ? error.message : "Failed to move ticket.");
      }
    });
  }

  function moveToColumn(tickets: Ticket[], id: string, target: ColumnId) {
    const ticket = tickets.find((item) => item.id === id);
    if (!ticket) return;

    commitMove(
      planTicketMove(ticket, target, tickets, null),
      staleSessionMsForMove(ticket, target),
    );
  }

  return {
    handleUpdate,
    handleDelete,
    handleCreate,
    handleAdjusted,
    commitMove,
    moveToColumn,
  };
}
