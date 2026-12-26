"use client";

import { createContext, use, type ReactNode } from "react";

import type { ColumnId, Ticket } from "../types/board";

export interface TicketActions {
  onOpen: (ticket: Ticket) => void;
  onEdit: (ticket: Ticket) => void;
  onComments: (ticket: Ticket) => void;
  onAdjust: (ticket: Ticket) => void;
  onUpdate: (ticket: Ticket) => void;
  onDelete: (ticket: Ticket) => void;
  onMoveToColumn: (id: string, column: ColumnId) => void;
}

const TicketActionsContext = createContext<TicketActions | null>(null);

/** Gives the cards of a board their actions, so the columns do not pass them along. */
export function TicketActionsProvider({
  children,
  actions,
}: {
  children: ReactNode;
  actions: TicketActions;
}) {
  return <TicketActionsContext value={actions}>{children}</TicketActionsContext>;
}

export function useTicketActions(): TicketActions {
  const actions = use(TicketActionsContext);
  if (!actions) throw new Error("useTicketActions must be used inside TicketActionsProvider");
  return actions;
}
