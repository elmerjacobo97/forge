-- Hardening after the InsForge -> Supabase move.
-- Supabase grants anon full table access and EXECUTE on every new public
-- function by default. Forge only serves signed-in users, so anonymous access
-- is removed and future objects keep the same posture.

-- Tables: no anon access; explicit service_role grants (2026 Data API default change).
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO service_role;

-- Functions: EXECUTE is opt-in. Trigger functions get no grants.
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- RPCs called by web, CLI and MCP with the signed-in user's token.
GRANT EXECUTE ON FUNCTION public.create_dev_board_ticket(
  uuid, text, text, text, text, text, timestamptz, timestamptz, text
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_dev_board_ticket(
  uuid, text, text, text, text, text, text, timestamptz, timestamptz, text,
  boolean, boolean, boolean
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.move_dev_board_ticket(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_dev_board_ticket_timer(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_dev_board_ticket(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_empty_dev_board_project(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_dev_board_ticket_time(
  uuid, text, timestamptz, bigint
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.uptime_latency_buckets(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.uptime_daily_uptime(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.uptime_sparklines(uuid[]) TO authenticated;

-- Ownership helpers are evaluated inside RLS policies, so authenticated needs
-- EXECUTE. They return only the caller's own rows (auth.uid() check inside).
GRANT EXECUTE ON FUNCTION public.owns_uptime_monitor(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.owns_webhook_endpoint(uuid) TO authenticated;

-- Pin search_path on the two functions flagged by the security advisor.
ALTER FUNCTION system.update_updated_at() SET search_path = '';
ALTER FUNCTION public.prevent_user_id_change() SET search_path = '';

-- Cover the four foreign keys reported by the performance advisor.
CREATE INDEX IF NOT EXISTS dev_board_tickets_project_id_idx
  ON public.dev_board_tickets (project_id);
CREATE INDEX IF NOT EXISTS dev_board_ticket_comments_user_id_idx
  ON public.dev_board_ticket_comments (user_id);
CREATE INDEX IF NOT EXISTS notes_project_id_idx ON public.notes (project_id);
CREATE INDEX IF NOT EXISTS journal_entries_project_id_idx ON public.journal_entries (project_id);

-- Rate limiting is server-only; explicit deny documents the intent for the RLS lint.
DROP POLICY IF EXISTS webhook_rate_limits_no_client_access ON public.webhook_rate_limits;
CREATE POLICY webhook_rate_limits_no_client_access ON public.webhook_rate_limits
  FOR ALL TO authenticated USING (false) WITH CHECK (false);
