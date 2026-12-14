-- Permanently remove Journal, Webhook Inspector, and Uptime Monitor tables,
-- RPCs, and private ownership helper functions/schema.

DROP TABLE IF EXISTS public.journal_entries;

DROP TABLE IF EXISTS public.webhook_events;
DROP TABLE IF EXISTS public.webhook_rate_limits;
DROP TABLE IF EXISTS public.webhook_endpoints;

DROP FUNCTION IF EXISTS public.uptime_latency_buckets(UUID, TEXT);
DROP FUNCTION IF EXISTS public.uptime_daily_uptime(UUID);
DROP FUNCTION IF EXISTS public.uptime_sparklines(UUID[]);

DROP TABLE IF EXISTS public.uptime_checks;
DROP TABLE IF EXISTS public.uptime_incidents;
DROP TABLE IF EXISTS public.uptime_notification_settings;
DROP TABLE IF EXISTS public.uptime_monitors;

DROP FUNCTION IF EXISTS private.owns_webhook_endpoint(UUID);
DROP FUNCTION IF EXISTS private.owns_uptime_monitor(UUID);
DROP SCHEMA IF EXISTS private;
