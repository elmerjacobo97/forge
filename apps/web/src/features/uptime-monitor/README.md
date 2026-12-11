# Uptime Monitor

HTTP monitors with scheduled checks, latency/uptime charts, and down/recovery
alerts via Telegram and Slack. Specs: `09-uptime-monitor.md`,
`10-latency-uptime-charts.md`, `11-uptime-slack-notifications.md`.

## Cron setup

The check run (`app/api/uptime/run`) is triggered by a Supabase `pg_cron` job
that calls the route through `pg_net`, not by Vercel Cron or an external
service (see SPEC 09, Decisiones). Run this once per environment after
deploying the app.

### 1. Enable the extensions and store the cron secret

In the Supabase dashboard, enable `pg_cron` and `pg_net` under **Database →
Extensions** (or run `create extension if not exists pg_cron;` and
`create extension if not exists pg_net;`).

Generate a random token, put it in the hosting env as `CRON_TOKEN`
(server-only, never `NEXT_PUBLIC_*`), and store the same value in Vault:

```bash
CRON_TOKEN="$(openssl rand -hex 32)"
```

```sql
select vault.create_secret('<CRON_TOKEN>', 'forge_cron_token', 'Uptime cron bearer token');
```

### 2. Create the schedule

Replace `APP_URL` with the deployed app's public origin
(`NEXT_PUBLIC_APP_URL`). The body can be empty; authorization uses the Vault
secret.

```sql
select cron.schedule(
  'forge-uptime-checks',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://APP_URL/api/uptime/run',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' ||
        (select decrypted_secret from vault.decrypted_secrets where name = 'forge_cron_token')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);
```

`* * * * *` fires every minute; `run-checks.ts` filters to the monitors whose
own `interval_minutes` is actually due, so a 1-minute monitor is checked every
tick and a 30-minute monitor only on its own cadence.

Also purge old cron history so it does not grow forever:

```sql
select cron.schedule(
  'forge-cron-cleanup',
  '17 3 * * *',
  $$ delete from cron.job_run_details where end_time < now() - interval '7 days'; $$
);
```

### 3. Verify

```sql
select jobid, jobname, schedule from cron.job;
select status, return_message, start_time
from cron.job_run_details order by start_time desc limit 10;
select status_code, error_msg, content, created
from net._http_response order by created desc limit 10;
```

A healthy run returns `200 { "checked": n }`. `401` means `CRON_TOKEN` is
missing or doesn't match between the env var and the Vault secret.

## Notifications

Alerts fire only on status transitions (`up` → `down`, `down` → `up`), not on
every failed check or the first result. Delivery is per user and global across
monitors. Channels are independent: a Slack failure is logged and does not
block Telegram or the cron.

Configure each channel from the Uptime Monitor page (separate dialogs).

### Telegram

1. Create a bot with [@BotFather](https://core.telegram.org/bots#botfather).
2. Open **Telegram notifications**, paste the bot token and chat ID, save.
3. Send a test message from the dialog to confirm delivery.

### Slack

1. Create an [Incoming Webhook](https://api.slack.com/messaging/webhooks) for
   the target channel.
2. Open **Slack notifications**, paste the HTTPS URL
   (`hooks.slack.com` only), enable the toggle, and save.
3. Send a test message from the dialog (uses the saved webhook only).

The webhook is never shown again after save. You can replace it with a new URL
or clear it (clearing also disables Slack). Enabling Slack requires a saved
webhook or a valid URL in the same save.

### Implementation notes

| Piece                          | Role                                            |
| ------------------------------ | ----------------------------------------------- |
| `server/telegram.ts`           | Telegram Bot API client + message formatting    |
| `server/slack.ts`              | Incoming Webhook client + Block Kit payloads    |
| `server/notifications.ts`      | Multi-channel dispatcher for `UptimeAlertEvent` |
| `server/run-checks.ts`         | Builds one event per transition and dispatches  |
| `uptime_notification_settings` | Per-user Telegram + Slack credentials (RLS)     |

Secrets stay server-side: client queries expose Telegram fields needed to edit,
but only `slackConfigured` / `slackEnabled` for Slack — never `slack_webhook_url`.
