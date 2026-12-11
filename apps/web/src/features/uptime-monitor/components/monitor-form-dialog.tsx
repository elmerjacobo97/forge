"use client";

import { useState, useTransition } from "react";
import { useForm } from "@tanstack/react-form";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  UPTIME_DEFAULT_EXPECTED_STATUS,
  UPTIME_DEFAULT_FAILURE_THRESHOLD,
  UPTIME_DEFAULT_INTERVAL_MINUTES,
  UPTIME_FAILURE_THRESHOLD_MAX,
  UPTIME_FAILURE_THRESHOLD_MIN,
  UPTIME_INTERVALS_MINUTES,
} from "../constants";
import { createUptimeMonitorAction, updateUptimeMonitorAction } from "../actions";
import {
  createUptimeMonitorSchema,
  type CreateUptimeMonitorInput,
} from "../schemas/uptime-monitor-schema";
import type { UptimeMonitor } from "../types";
import { MonitorHeadersEditor } from "./monitor-headers-editor";

type MonitorFormDialogProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  monitor?: UptimeMonitor | null;
  disabled?: boolean;
};

function defaultsFor(monitor?: UptimeMonitor | null): CreateUptimeMonitorInput {
  if (!monitor) {
    return {
      name: "",
      url: "",
      method: "GET",
      expectedStatus: UPTIME_DEFAULT_EXPECTED_STATUS,
      intervalMinutes: UPTIME_DEFAULT_INTERVAL_MINUTES,
      failureThreshold: UPTIME_DEFAULT_FAILURE_THRESHOLD,
      requestHeaders: [],
    };
  }
  return {
    name: monitor.name,
    url: monitor.url,
    method: monitor.method,
    expectedStatus: monitor.expectedStatus,
    intervalMinutes: monitor.intervalMinutes,
    failureThreshold: monitor.failureThreshold,
    requestHeaders: monitor.requestHeaders.map((header) => ({ name: header.name, value: null })),
  };
}

export function MonitorFormDialog({
  isOpen,
  onOpenChange,
  monitor = null,
  disabled = false,
}: MonitorFormDialogProps) {
  const [isPending, startSaving] = useTransition();
  const [mutationError, setMutationError] = useState<string | null>(null);
  const isEditing = monitor !== null;

  const form = useForm({
    defaultValues: defaultsFor(monitor),
    validators: {
      onSubmit: createUptimeMonitorSchema,
    },
    onSubmit: async ({ value }) => {
      setMutationError(null);

      startSaving(async () => {
        const result = isEditing
          ? await updateUptimeMonitorAction(monitor.id, value)
          : await createUptimeMonitorAction(value);

        if (!result.ok) {
          setMutationError(result.message);
          return;
        }

        toast.success(
          isEditing
            ? `Monitor "${result.data.name}" updated.`
            : `Monitor "${result.data.name}" created.`,
        );
        onOpenChange(false);
        form.reset();
      });
    },
  });

  return (
    <Dialog
      disablePointerDismissal
      open={isOpen}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[90vh] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit monitor" : "Create monitor"}</DialogTitle>
          <DialogDescription>
            Check a URL you own on a schedule and get alerted on Telegram when it goes down.
          </DialogDescription>
        </DialogHeader>

        <form
          className="min-h-0 flex flex-col gap-4 overflow-hidden"
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <FieldGroup className="min-h-0 flex-1 overflow-y-auto p-1">
            <form.Field name="name">
              {(field) => {
                const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor={field.name}>Name</FieldLabel>
                    <Input
                      id={field.name}
                      name={field.name}
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(event) => field.handleChange(event.target.value)}
                      placeholder="Marketing site"
                      maxLength={80}
                      disabled={disabled || isPending}
                      aria-invalid={isInvalid}
                    />
                    {isInvalid && <FieldError errors={field.state.meta.errors} />}
                  </Field>
                );
              }}
            </form.Field>

            <form.Field name="url">
              {(field) => {
                const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor={field.name}>URL</FieldLabel>
                    <Input
                      id={field.name}
                      name={field.name}
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(event) => field.handleChange(event.target.value)}
                      placeholder="https://example.com/health"
                      disabled={disabled || isPending}
                      aria-invalid={isInvalid}
                    />
                    {isInvalid && <FieldError errors={field.state.meta.errors} />}
                  </Field>
                );
              }}
            </form.Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <form.Field name="method">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor={field.name}>Method</FieldLabel>
                      <Select
                        value={field.state.value}
                        items={[
                          { value: "GET", label: "GET" },
                          { value: "HEAD", label: "HEAD" },
                        ]}
                        onValueChange={(value) => field.handleChange(value as "GET" | "HEAD")}
                      >
                        <SelectTrigger
                          id={field.name}
                          disabled={disabled || isPending}
                          aria-invalid={isInvalid}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="GET">GET</SelectItem>
                          <SelectItem value="HEAD">HEAD</SelectItem>
                        </SelectContent>
                      </Select>
                      {isInvalid && <FieldError errors={field.state.meta.errors} />}
                    </Field>
                  );
                }}
              </form.Field>

              <form.Field name="expectedStatus">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor={field.name}>Expected status</FieldLabel>
                      <Input
                        id={field.name}
                        name={field.name}
                        type="number"
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(event) => field.handleChange(Number(event.target.value))}
                        disabled={disabled || isPending}
                        aria-invalid={isInvalid}
                      />
                      {isInvalid && <FieldError errors={field.state.meta.errors} />}
                    </Field>
                  );
                }}
              </form.Field>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <form.Field name="intervalMinutes">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor={field.name}>Check interval</FieldLabel>
                      <Select
                        value={String(field.state.value)}
                        items={UPTIME_INTERVALS_MINUTES.map((minutes) => ({
                          value: String(minutes),
                          label: `Every ${minutes} min`,
                        }))}
                        onValueChange={(value) =>
                          field.handleChange(
                            Number(value) as (typeof UPTIME_INTERVALS_MINUTES)[number],
                          )
                        }
                      >
                        <SelectTrigger
                          id={field.name}
                          disabled={disabled || isPending}
                          aria-invalid={isInvalid}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {UPTIME_INTERVALS_MINUTES.map((minutes) => (
                            <SelectItem
                              key={minutes}
                              value={String(minutes)}
                            >
                              Every {minutes} min
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {isInvalid && <FieldError errors={field.state.meta.errors} />}
                    </Field>
                  );
                }}
              </form.Field>

              <form.Field name="failureThreshold">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor={field.name}>Failure threshold</FieldLabel>
                      <Input
                        id={field.name}
                        name={field.name}
                        type="number"
                        min={UPTIME_FAILURE_THRESHOLD_MIN}
                        max={UPTIME_FAILURE_THRESHOLD_MAX}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(event) => field.handleChange(Number(event.target.value))}
                        disabled={disabled || isPending}
                        aria-invalid={isInvalid}
                      />
                      {isInvalid && <FieldError errors={field.state.meta.errors} />}
                    </Field>
                  );
                }}
              </form.Field>
            </div>

            <form.Field name="requestHeaders">
              {(field) => (
                <MonitorHeadersEditor
                  value={field.state.value}
                  persistedHeaders={monitor?.requestHeaders ?? []}
                  onChange={field.handleChange}
                  disabled={disabled || isPending}
                />
              )}
            </form.Field>
          </FieldGroup>

          {mutationError ? (
            <Alert variant="destructive">
              <AlertDescription>{mutationError}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={disabled || isPending}
            >
              {isPending ? "Saving…" : isEditing ? "Save changes" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
