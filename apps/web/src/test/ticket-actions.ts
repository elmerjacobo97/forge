import type { TicketActions } from "@/features/dev-board/components/ticket-actions-provider";

const noop = () => {};

export const noopTicketActions: TicketActions = {
  onOpen: noop,
  onEdit: noop,
  onComments: noop,
  onAdjust: noop,
  onUpdate: noop,
  onDelete: noop,
  onMoveToColumn: noop,
};
