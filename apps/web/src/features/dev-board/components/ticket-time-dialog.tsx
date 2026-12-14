"use client";

import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldDescription, FieldGroup } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { useTicketTimeForm } from "../hooks/use-ticket-time-form";
import { useTimeEntries } from "../hooks/use-time-entries";
import { isTimerColumn, type Ticket } from "../types/board";
import { computeElapsed, formatDuration, runningSegmentMs } from "../utils/timer";
import {
  timePreviewLabel,
  timePrimaryLabel,
  timeSessionLabel,
  type TicketTimeMode,
} from "../utils/ticket-time-form";
import { TicketTimeDurationFields, TicketTimePresets } from "./ticket-time-fields";
import { TicketTimeHistory } from "./ticket-time-history";
import { TicketTimeLogForm } from "./ticket-time-log-form";

interface TicketTimeDialogProps {
  ticket: Ticket | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdjusted: (ticket: Ticket) => void;
}

export function TicketTimeDialog({
  ticket,
  open,
  onOpenChange,
  onAdjusted,
}: TicketTimeDialogProps) {
  return (
    <Dialog
      disablePointerDismissal
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[90vh] max-w-md grid-cols-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-md">
        {ticket ? (
          <TicketTimeEditor
            key={`${ticket.id}-${open ? "open" : "closed"}`}
            ticket={ticket}
            open={open}
            onAdjusted={onAdjusted}
            onClose={() => onOpenChange(false)}
          />
        ) : (
          <DialogHeader className="min-w-0">
            <DialogTitle>Adjust time</DialogTitle>
            <DialogDescription />
          </DialogHeader>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface TicketTimeEditorProps {
  ticket: Ticket;
  open: boolean;
  onAdjusted: (ticket: Ticket) => void;
  onClose: () => void;
}

function TicketTimeEditor({ ticket, open, onAdjusted, onClose }: TicketTimeEditorProps) {
  const [latestTicket, setLatestTicket] = useState<Ticket | null>(null);
  const displayTicket = latestTicket?.id === ticket.id ? latestTicket : ticket;

  const startedAt = displayTicket.timerStartedAt;
  const running =
    isTimerColumn(displayTicket.column) && startedAt !== null && !displayTicket.isPaused;
  const [activeTab, setActiveTab] = useState<string>(running ? "active" : "log");

  const { entries, isLoading, error, refresh } = useTimeEntries(displayTicket.id, open);

  function handleAdjusted(updated: Ticket) {
    setLatestTicket(updated);
    onAdjusted(updated);
  }

  const totalLabel = formatDuration(computeElapsed(displayTicket));

  return (
    <>
      <DialogHeader className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 pr-6">
          <DialogTitle>Adjust time</DialogTitle>
          <Badge
            variant="secondary"
            className="font-mono"
          >
            {totalLabel}
          </Badge>
          {running ? <Badge>Running</Badge> : null}
        </div>
        <DialogDescription className="line-clamp-2">{displayTicket.title}</DialogDescription>
      </DialogHeader>

      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(String(value))}
        className="min-h-0"
      >
        <TabsList className="w-full">
          {running ? <TabsTrigger value="active">Active timer</TabsTrigger> : null}
          <TabsTrigger value="log">Log time</TabsTrigger>
          <TabsTrigger value="history">History ({entries.length})</TabsTrigger>
        </TabsList>

        {running && startedAt ? (
          <TabsContent
            value="active"
            className="mt-2 min-h-0"
          >
            <TicketTimeForm
              key={`${displayTicket.id}-running`}
              ticket={displayTicket}
              mode="running"
              startedAt={startedAt}
              initialMs={runningSegmentMs(displayTicket) ?? 0}
              onAdjusted={handleAdjusted}
              onClose={onClose}
            />
          </TabsContent>
        ) : null}

        <TabsContent
          value="log"
          className="mt-2 min-h-0"
        >
          <TicketTimeLogForm
            key={`${displayTicket.id}-log`}
            ticket={displayTicket}
            onAdjusted={handleAdjusted}
            onLogged={() => {
              refresh();
              onClose();
            }}
            onClose={onClose}
          />
        </TabsContent>

        <TabsContent
          value="history"
          className="mt-2 min-h-0"
        >
          <TicketTimeHistory
            ticket={displayTicket}
            entries={entries}
            isLoading={isLoading}
            error={error}
            onRetry={refresh}
            onAdjusted={handleAdjusted}
            onEntriesChanged={refresh}
            onSwitchToLog={() => setActiveTab("log")}
            legacyTotalFallback={
              <TicketTimeForm
                key={`${displayTicket.id}-total`}
                ticket={displayTicket}
                mode="total"
                initialMs={displayTicket.totalElapsedMs}
                onAdjusted={handleAdjusted}
                onClose={onClose}
              />
            }
          />
        </TabsContent>
      </Tabs>
    </>
  );
}

type TicketTimeFormProps = {
  ticket: Ticket;
  initialMs: number;
  onAdjusted: (ticket: Ticket) => void;
  onClose: () => void;
} & ({ mode: "running"; startedAt: string } | { mode: "total" });

function TicketTimeForm(props: TicketTimeFormProps) {
  const { ticket, initialMs, onAdjusted, onClose } = props;
  const target: TicketTimeMode = props;
  const { form, isSaving, durationMs, extendsSession } = useTicketTimeForm({
    ticket,
    initialMs,
    target,
    onAdjusted,
    onClose,
  });

  const sessionLabel = timeSessionLabel(ticket, target);
  const preview = timePreviewLabel(target, durationMs, extendsSession);
  const primaryLabel = timePrimaryLabel(target);

  return (
    <div className="flex flex-col gap-4">
      <form
        className="-m-1 min-h-0 overflow-y-auto p-1"
        id="ticket-time-form"
        action={() => form.handleSubmit()}
      >
        <FieldGroup>
          <p className="text-sm text-muted-foreground">{sessionLabel}</p>

          <TicketTimeDurationFields
            form={form}
            isSaving={isSaving}
          />

          {props.mode !== "total" && (
            <TicketTimePresets
              form={form}
              isSaving={isSaving}
            />
          )}

          {props.mode === "running" && (
            <p className="text-xs text-muted-foreground">
              A longer duration moves the session start back so it ends now.
            </p>
          )}

          <FieldDescription>{preview}</FieldDescription>
        </FieldGroup>
      </form>

      <DialogFooter>
        <Button
          type="button"
          variant="ghost"
          disabled={isSaving}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          form="ticket-time-form"
          disabled={isSaving}
        >
          {isSaving ? "Saving…" : primaryLabel}
        </Button>
      </DialogFooter>
    </div>
  );
}
