"use client";

import { useTransition } from "react";
import { useForm } from "@tanstack/react-form";
import { toast } from "sonner";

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
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  clearSlackWebhookAction,
  saveSlackNotificationSettingsAction,
  sendTestSlackMessageAction,
} from "../actions";
import type { SlackNotificationSettings } from "../types";

type SlackSettingsDialogProps = {
  settings: SlackNotificationSettings | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

export function SlackSettingsDialog({ settings, isOpen, onOpenChange }: SlackSettingsDialogProps) {
  return (
    <Dialog
      disablePointerDismissal
      open={isOpen}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Slack notifications</DialogTitle>
          <DialogDescription>
            Create an{" "}
            <a
              href="https://api.slack.com/messaging/webhooks"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              Incoming Webhook
            </a>{" "}
            in Slack and paste the URL to receive down/recovery alerts. The saved webhook is never
            shown again.
          </DialogDescription>
        </DialogHeader>

        <SlackSettingsForm
          key={settings?.updatedAt ?? "new"}
          slackConfigured={settings?.slackConfigured ?? false}
          slackEnabled={settings?.slackEnabled ?? false}
          onSaved={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

type SlackSettingsFormProps = {
  slackConfigured: boolean;
  slackEnabled: boolean;
  onSaved: () => void;
};

function SlackSettingsForm({ slackConfigured, slackEnabled, onSaved }: SlackSettingsFormProps) {
  const [isSaving, startSaving] = useTransition();
  const [isClearing, startClearing] = useTransition();
  const [isTesting, startTesting] = useTransition();

  const form = useForm({
    defaultValues: {
      slackWebhookUrl: "",
      slackEnabled,
    },
    onSubmit: async ({ value }) => {
      startSaving(async () => {
        const result = await saveSlackNotificationSettingsAction({
          slackWebhookUrl: value.slackWebhookUrl.trim() || undefined,
          slackEnabled: value.slackEnabled,
          clearSlackWebhook: false,
        });
        if (!result.ok) {
          toast.error(result.message);
          return;
        }

        toast.success("Slack settings saved.");
        onSaved();
      });
    },
  });

  function clearWebhook() {
    startClearing(async () => {
      const result = await clearSlackWebhookAction();
      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success("Slack webhook removed.");
      onSaved();
    });
  }

  function sendTestMessage() {
    startTesting(async () => {
      const result = await sendTestSlackMessageAction();
      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success("Test message sent.");
    });
  }

  const isBusy = isSaving || isClearing;

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Webhook status</p>
        <Badge
          className="rounded-md"
          variant={slackConfigured ? "secondary" : "outline"}
        >
          {slackConfigured ? "Configured" : "Not configured"}
        </Badge>
      </div>

      <FieldGroup>
        <form.Field name="slackWebhookUrl">
          {(webhookField) => {
            const isInvalid = webhookField.state.meta.isTouched && !webhookField.state.meta.isValid;
            return (
              <>
                <form.Field name="slackEnabled">
                  {(field) => {
                    const isSwitchInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                    const canEnable = slackConfigured || Boolean(webhookField.state.value.trim());
                    return (
                      <Field
                        orientation="horizontal"
                        data-invalid={isSwitchInvalid}
                      >
                        <FieldContent>
                          <FieldLabel htmlFor={field.name}>Enable Slack alerts</FieldLabel>
                          <FieldDescription>
                            Requires a saved webhook or a new HTTPS hooks.slack.com URL in this
                            form.
                          </FieldDescription>
                          {isSwitchInvalid && <FieldError errors={field.state.meta.errors} />}
                        </FieldContent>
                        <Switch
                          id={field.name}
                          checked={field.state.value}
                          disabled={!canEnable && !field.state.value}
                          onCheckedChange={(enabled) => {
                            if (enabled && !canEnable) return;
                            field.handleChange(enabled);
                          }}
                          aria-label="Enable Slack alerts"
                          aria-invalid={isSwitchInvalid}
                        />
                      </Field>
                    );
                  }}
                </form.Field>

                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor={webhookField.name}>
                    {slackConfigured ? "Replace webhook URL" : "Webhook URL"}
                  </FieldLabel>
                  <Input
                    id={webhookField.name}
                    name={webhookField.name}
                    type="url"
                    value={webhookField.state.value}
                    onBlur={webhookField.handleBlur}
                    onChange={(event) => webhookField.handleChange(event.target.value)}
                    placeholder={
                      slackConfigured
                        ? "Leave blank to keep the current webhook"
                        : "https://hooks.slack.com/services/..."
                    }
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={isInvalid}
                  />
                  <FieldDescription>
                    Only HTTPS URLs on hooks.slack.com are accepted. The previous value is never
                    displayed.
                  </FieldDescription>
                  {isInvalid && <FieldError errors={webhookField.state.meta.errors} />}
                </Field>
              </>
            );
          }}
        </form.Field>
      </FieldGroup>

      <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={sendTestMessage}
            disabled={isTesting}
          >
            {isTesting ? "Sending…" : "Send test message"}
          </Button>
          {slackConfigured ? (
            <Button
              type="button"
              variant="outline"
              onClick={clearWebhook}
              disabled={isBusy}
            >
              {isClearing ? "Removing…" : "Remove webhook"}
            </Button>
          ) : null}
        </div>
        <Button
          type="submit"
          disabled={isBusy}
        >
          {isSaving ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </form>
  );
}
