"use client";

import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";

import { boardCollisionDetection } from "@/lib/board-collision";
import { BOARD_VIEWPORT_CLASS } from "@/lib/board-layout";
import { cn } from "@/lib/utils";
import { useBoardRealtime } from "../hooks/use-board-realtime";
import { useBoardDrag } from "../hooks/use-board-drag";
import { useBoardMutations, type MovePrompt } from "../hooks/use-board-mutations";
import { useBoardRemote } from "../hooks/use-board-remote";
import { useStaleTicketAlerts } from "../hooks/use-stale-ticket-alerts";
import type { TicketFormValues } from "../schemas/ticket";
import { type ColumnPage, type Ticket, COLUMNS } from "../types/board";
import type { Project } from "../types/project";
import {
  applyRealtimeTicket,
  columnTickets,
  incrementCommentCount,
  toColumnRecord,
  type ColumnRecord,
} from "../utils/board-state";
import type { CommentChange, TicketChange } from "../utils/board-realtime";
import { ColumnView } from "./column-view";
import { ProjectBoardHeader } from "./project-board-header";
import { StaleMovePrompt } from "./stale-move-prompt";
import { TicketActionsProvider, type TicketActions } from "./ticket-actions-provider";
import { TicketCommentsDialog } from "./ticket-comments-dialog";
import { TicketDetailDialog } from "./ticket-detail-dialog";
import { TicketDragOverlay } from "./ticket-drag-overlay";
import { TicketForm } from "./ticket-form";
import { TicketTimeDialog } from "./ticket-time-dialog";

interface ProjectBoardProps {
  project: Project;
  userId: string;
  initialColumns: ColumnPage[];
  initialTicket: Ticket | null;
}

export function ProjectBoard({
  project,
  userId,
  initialColumns,
  initialTicket,
}: ProjectBoardProps) {
  const [columns, setColumns] = useState<ColumnRecord>(() => toColumnRecord(initialColumns));
  const { loadingColumns, isRefreshing, loadMore, refreshBoard } = useBoardRemote(
    project.id,
    columns,
    setColumns,
  );
  const tickets = useMemo(() => columnTickets(columns), [columns]);
  useStaleTicketAlerts(tickets);

  // The URL decides, because Next reuses the cached page when the same link is opened again.
  const linkedTicketId = useSearchParams().get("ticket");
  const linkedTicket = initialTicket?.id === linkedTicketId ? initialTicket : null;
  const [prevLinkedTicketId, setPrevLinkedTicketId] = useState(linkedTicket?.id);
  const [detailTicket, setDetailTicket] = useState<Ticket | null>(linkedTicket);
  const [isDetailOpen, setIsDetailOpen] = useState(linkedTicket !== null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTicket, setEditTicket] = useState<Ticket | null>(null);
  const [commentsTicket, setCommentsTicket] = useState<Ticket | null>(null);
  const [timeTicket, setTimeTicket] = useState<Ticket | null>(null);
  const [movePrompt, setMovePrompt] = useState<MovePrompt | null>(null);

  if (linkedTicket?.id !== prevLinkedTicketId) {
    setPrevLinkedTicketId(linkedTicket?.id);
    if (linkedTicket) openTicketDetail(linkedTicket);
  }

  const { handleUpdate, handleDelete, handleCreate, handleAdjusted, commitMove, moveToColumn } =
    useBoardMutations({
      projectId: project.id,
      columns,
      setColumns,
      onStaleMove: setMovePrompt,
      refreshBoard,
    });
  const {
    visibleTickets,
    activeTicket,
    overColumn,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
    handleDragCancel,
  } = useBoardDrag({ tickets, commitMove });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const handleRealtimeTicket = useCallback(
    (change: TicketChange) => {
      if (change.ticket.projectId !== project.id) return;
      setColumns((current) => applyRealtimeTicket(current, change));
    },
    [project.id],
  );

  const handleRealtimeComment = useCallback((change: CommentChange) => {
    setColumns((current) => incrementCommentCount(current, change.ticketId));
  }, []);

  useBoardRealtime(userId, {
    onTicketChange: handleRealtimeTicket,
    onCommentChange: handleRealtimeComment,
  });

  function handleSubmit(values: TicketFormValues) {
    if (editTicket) {
      handleUpdate({ ...editTicket, ...values });
      return;
    }

    handleCreate(values);
  }

  function openNewTicket() {
    setEditTicket(null);
    setDialogOpen(true);
  }

  function openTicketDetail(ticket: Ticket) {
    setDetailTicket(ticket);
    setIsDetailOpen(true);
  }

  function closeTicketDetail() {
    setIsDetailOpen(false);
    if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
  }

  function openEditTicket(ticket: Ticket) {
    setEditTicket(ticket);
    setDialogOpen(true);
  }

  function handleCommentCreated(ticketId: string) {
    setCommentsTicket((current) =>
      current && current.id === ticketId
        ? { ...current, commentCount: (current.commentCount ?? 0) + 1 }
        : current,
    );
  }

  const ticketActions: TicketActions = {
    onOpen: openTicketDetail,
    onEdit: openEditTicket,
    onComments: setCommentsTicket,
    onAdjust: setTimeTicket,
    onUpdate: handleUpdate,
    onDelete: handleDelete,
    onMoveToColumn: (id, target) => moveToColumn(tickets, id, target),
  };

  const currentDetailTicket =
    tickets.find((ticket) => ticket.id === detailTicket?.id) ?? detailTicket;
  const ticketCount = COLUMNS.reduce((total, column) => total + columns[column].total, 0);

  return (
    <div className={cn("flex min-h-0 flex-col gap-3", BOARD_VIEWPORT_CLASS)}>
      <ProjectBoardHeader
        project={project}
        ticketCount={ticketCount}
        isRefreshing={isRefreshing}
        onRefresh={() => void refreshBoard()}
        onNewTicket={openNewTicket}
      />

      <DndContext
        id="project-board-dnd"
        sensors={sensors}
        collisionDetection={boardCollisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <TicketActionsProvider actions={ticketActions}>
          <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto">
            {COLUMNS.map((columnId) => (
              <ColumnView
                key={columnId}
                columnId={columnId}
                tickets={visibleTickets}
                isHighlighted={overColumn === columnId}
                onAddTicket={openNewTicket}
                totalTickets={columns[columnId].total}
                hasNextPage={columns[columnId].nextCursor !== null}
                isFetchingNextPage={Boolean(loadingColumns[columnId])}
                onLoadMore={() => void loadMore(columnId)}
              />
            ))}
          </div>
        </TicketActionsProvider>

        <DragOverlay dropAnimation={null}>
          {activeTicket ? <TicketDragOverlay ticket={activeTicket} /> : null}
        </DragOverlay>
      </DndContext>

      <TicketDetailDialog
        ticket={currentDetailTicket}
        projectName={project.name}
        open={isDetailOpen}
        onOpenChange={(open) => {
          if (!open) closeTicketDetail();
        }}
        onEdit={() => {
          closeTicketDetail();
          if (currentDetailTicket) openEditTicket(currentDetailTicket);
        }}
      />

      <TicketForm
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editTicket={editTicket}
        onSubmit={handleSubmit}
      />

      <TicketCommentsDialog
        ticket={commentsTicket}
        open={commentsTicket !== null}
        onOpenChange={(open) => {
          if (!open) setCommentsTicket(null);
        }}
        onCommentCreated={handleCommentCreated}
      />

      <TicketTimeDialog
        ticket={timeTicket}
        open={timeTicket !== null}
        onOpenChange={(open) => {
          if (!open) setTimeTicket(null);
        }}
        onAdjusted={handleAdjusted}
      />

      <StaleMovePrompt
        ticket={movePrompt?.ticket ?? null}
        sessionMs={movePrompt?.sessionMs ?? 0}
        open={movePrompt !== null}
        onOpenChange={(open) => {
          if (!open) setMovePrompt(null);
        }}
        onAdjust={(ticket) => {
          setMovePrompt(null);
          setTimeTicket(ticket);
        }}
      />
    </div>
  );
}
