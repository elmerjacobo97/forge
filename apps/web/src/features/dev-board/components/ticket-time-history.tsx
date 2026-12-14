"use client";

import { useState, useTransition } from "react";
import { Clock01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";

import { adjustTicketTimeAction } from "../actions";
import type { TimeEntry } from "../types/analytics";
import type { Ticket } from "../types/board";
import { durationMsFromParts, durationParts, formatDuration } from "../utils/timer";
import { formatEntryRange } from "../utils/ticket-time-form";

interface TicketTimeHistoryProps {
  ticket: Ticket;
  entries: TimeEntry[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onAdjusted: (ticket: Ticket) => void;
  onEntriesChanged: () => void;
  onSwitchToLog: () => void;
  legacyTotalFallback?: React.ReactNode;
}

export function TicketTimeHistory({
  ticket,
  entries,
  isLoading,
  error,
  onRetry,
  onAdjusted,
  onEntriesChanged,
  onSwitchToLog,
  legacyTotalFallback,
}: TicketTimeHistoryProps) {
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editHours, setEditHours] = useState(0);
  const [editMinutes, setEditMinutes] = useState(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isMutating, startMutating] = useTransition();

  if (isLoading) {
    return (
      <div
        className="flex flex-col gap-2 py-2"
        aria-label="Loading sessions"
      >
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-start gap-3 py-2">
        <p className="text-sm text-destructive">{error}</p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onRetry}
        >
          Retry
        </Button>
      </div>
    );
  }

  if (entries.length === 0) {
    if (ticket.totalElapsedMs > 0 && legacyTotalFallback) {
      return <>{legacyTotalFallback}</>;
    }

    return (
      <Empty className="border p-6">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <HugeiconsIcon
              icon={Clock01Icon}
              strokeWidth={2}
            />
          </EmptyMedia>
          <EmptyTitle>No sessions yet</EmptyTitle>
          <EmptyDescription>
            Log time manually or run the ticket timer to record sessions.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button
            type="button"
            size="sm"
            onClick={onSwitchToLog}
          >
            Log time
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  function startEdit(entry: TimeEntry) {
    const parts = durationParts(entry.durationMs);
    setConfirmDeleteId(null);
    setEditingEntryId(entry.id);
    setEditHours(parts.hours);
    setEditMinutes(parts.minutes);
  }

  function saveEdit(entryId: string) {
    const durationMs = durationMsFromParts(editHours, editMinutes);
    startMutating(async () => {
      const result = await adjustTicketTimeAction({
        ticketId: ticket.id,
        action: "update_entry",
        entryId,
        durationMs,
      });

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success(durationMs === 0 ? "Session removed." : "Session updated.");
      setEditingEntryId(null);
      onAdjusted(result.data);
      onEntriesChanged();
    });
  }

  function confirmDelete(entryId: string) {
    startMutating(async () => {
      const result = await adjustTicketTimeAction({
        ticketId: ticket.id,
        action: "delete_entry",
        entryId,
      });

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success("Session removed.");
      setConfirmDeleteId(null);
      onAdjusted(result.data);
      onEntriesChanged();
    });
  }

  return (
    <ScrollArea className="max-h-72 pr-3">
      <ul className="flex flex-col gap-2">
        {entries.map((entry) => {
          const isEditing = editingEntryId === entry.id;
          const isConfirmingDelete = confirmDeleteId === entry.id;

          return (
            <li
              key={entry.id}
              className="flex flex-col gap-2 rounded-md border bg-card p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs text-muted-foreground">
                    {formatEntryRange(entry)}
                  </p>
                </div>
                <Badge
                  variant="secondary"
                  className="shrink-0 font-mono"
                >
                  {formatDuration(entry.durationMs)}
                </Badge>
              </div>

              {isEditing ? (
                <div className="flex flex-wrap items-end gap-2 pt-1">
                  <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                    <span>Hours</span>
                    <Input
                      aria-label="Edit hours"
                      type="number"
                      min={0}
                      inputMode="numeric"
                      className="h-8 w-16"
                      value={editHours}
                      disabled={isMutating}
                      onChange={(event) => setEditHours(Number(event.target.value))}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                    <span>Minutes</span>
                    <Input
                      aria-label="Edit minutes"
                      type="number"
                      min={0}
                      inputMode="numeric"
                      className="h-8 w-16"
                      value={editMinutes}
                      disabled={isMutating}
                      onChange={(event) => setEditMinutes(Number(event.target.value))}
                    />
                  </label>
                  <div className="ml-auto flex items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-8 px-2 text-xs"
                      disabled={isMutating}
                      onClick={() => setEditingEntryId(null)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 px-2.5 text-xs"
                      disabled={isMutating}
                      onClick={() => saveEdit(entry.id)}
                    >
                      {isMutating ? "Saving…" : "Save"}
                    </Button>
                  </div>
                </div>
              ) : isConfirmingDelete ? (
                <div className="flex items-center justify-end gap-1 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    className="h-7 px-2 text-xs"
                    disabled={isMutating}
                    onClick={() => confirmDelete(entry.id)}
                  >
                    Confirm remove
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    disabled={isMutating}
                    onClick={() => setConfirmDeleteId(null)}
                  >
                    Keep
                  </Button>
                </div>
              ) : (
                <div className="flex items-center justify-end gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    disabled={isMutating}
                    onClick={() => startEdit(entry)}
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                    disabled={isMutating}
                    onClick={() => {
                      setEditingEntryId(null);
                      setConfirmDeleteId(entry.id);
                    }}
                  >
                    Remove
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </ScrollArea>
  );
}
