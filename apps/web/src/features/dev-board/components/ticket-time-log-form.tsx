"use client";

import { useState, useTransition } from "react";
import { Calendar03Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { DialogFooter } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { adjustTicketTimeAction } from "../actions";
import { manualTimeFormSchema } from "../schemas/ticket";
import type { Ticket } from "../types/board";
import { durationMsFromParts, durationParts } from "../utils/timer";
import {
  formatLocalDateKey,
  MANUAL_TIME_PRESETS,
  manualTotalPreview,
  parseLocalDateKey,
  resolveManualEndedAt,
} from "../utils/ticket-time-form";

interface TicketTimeLogFormProps {
  ticket: Ticket;
  onAdjusted: (ticket: Ticket) => void;
  onLogged: () => void;
  onClose: () => void;
}

function formatDateTriggerLabel(dateKey: string | undefined): string {
  if (!dateKey) return "Today";
  return parseLocalDateKey(dateKey).toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function TicketTimeLogForm({
  ticket,
  onAdjusted,
  onLogged,
  onClose,
}: TicketTimeLogFormProps) {
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(0);
  const [dateKey, setDateKey] = useState<string | undefined>(undefined);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();

  const durationMs = durationMsFromParts(hours, minutes);
  const selectedDate = dateKey ? parseLocalDateKey(dateKey) : new Date();
  const todayKey = formatLocalDateKey(new Date());

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = manualTimeFormSchema.safeParse({
      hours,
      minutes,
      date: dateKey,
    });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? "Duration must be greater than zero.");
      return;
    }

    setValidationError(null);
    const requestedMs = durationMsFromParts(parsed.data.hours, parsed.data.minutes);
    const endedAt = resolveManualEndedAt(parsed.data.date);

    startSaving(async () => {
      const result = await adjustTicketTimeAction({
        ticketId: ticket.id,
        action: "add_entry",
        durationMs: requestedMs,
        ...(endedAt ? { endedAt } : {}),
      });

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success("Time logged.");
      onAdjusted(result.data);
      onLogged();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <form
        id="ticket-time-log-form"
        className="flex flex-col gap-4"
        onSubmit={handleSubmit}
      >
        <FieldGroup>
          <div className="grid grid-cols-2 gap-3">
            <Field data-invalid={validationError !== null}>
              <FieldLabel htmlFor="log-hours">Hours</FieldLabel>
              <Input
                id="log-hours"
                name="hours"
                type="number"
                min={0}
                inputMode="numeric"
                value={hours}
                disabled={isSaving}
                onChange={(event) => {
                  setHours(Number(event.target.value));
                  setValidationError(null);
                }}
              />
            </Field>

            <Field data-invalid={validationError !== null}>
              <FieldLabel htmlFor="log-minutes">Minutes</FieldLabel>
              <Input
                id="log-minutes"
                name="minutes"
                type="number"
                min={0}
                inputMode="numeric"
                value={minutes}
                disabled={isSaving}
                onChange={(event) => {
                  setMinutes(Number(event.target.value));
                  setValidationError(null);
                }}
              />
            </Field>
          </div>

          <div className="flex flex-wrap gap-2">
            {MANUAL_TIME_PRESETS.map((preset) => (
              <Button
                key={preset.label}
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs"
                disabled={isSaving}
                onClick={() => {
                  const parts = durationParts(preset.ms);
                  setHours(parts.hours);
                  setMinutes(parts.minutes);
                  setValidationError(null);
                }}
              >
                {preset.label}
              </Button>
            ))}
          </div>

          <Field>
            <FieldLabel>Date</FieldLabel>
            <div className="flex items-center gap-2">
              <Popover
                open={calendarOpen}
                onOpenChange={setCalendarOpen}
              >
                <PopoverTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isSaving}
                      className="justify-start text-left font-normal"
                    />
                  }
                >
                  <HugeiconsIcon
                    icon={Calendar03Icon}
                    strokeWidth={2}
                    className="size-3.5"
                  />
                  {formatDateTriggerLabel(dateKey)}
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="w-auto p-0"
                >
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    defaultMonth={selectedDate}
                    disabled={(date) => formatLocalDateKey(date) > todayKey}
                    onSelect={(date) => {
                      if (!date) return;
                      const pickedKey = formatLocalDateKey(date);
                      setDateKey(pickedKey === todayKey ? undefined : pickedKey);
                      setValidationError(null);
                      setCalendarOpen(false);
                    }}
                  />
                </PopoverContent>
              </Popover>
              {dateKey ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isSaving}
                  onClick={() => {
                    setDateKey(undefined);
                    setValidationError(null);
                  }}
                >
                  Reset to today
                </Button>
              ) : null}
            </div>
          </Field>

          {validationError ? <FieldError>{validationError}</FieldError> : null}

          <FieldDescription>{manualTotalPreview(ticket.totalElapsedMs, durationMs)}</FieldDescription>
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
          form="ticket-time-log-form"
          disabled={isSaving}
        >
          {isSaving ? "Saving…" : "Log time"}
        </Button>
      </DialogFooter>
    </div>
  );
}
