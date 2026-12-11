-- Move RLS ownership helpers out of the exposed API schema.
-- They are only called from policies, so authenticated keeps EXECUTE but loses
-- the /rest/v1/rpc endpoint. Definitions are unchanged.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.owns_uptime_monitor(p_monitor_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.uptime_monitors
    WHERE id = p_monitor_id
      AND user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION private.owns_webhook_endpoint(p_endpoint_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.webhook_endpoints
    WHERE id = p_endpoint_id
      AND user_id = (SELECT auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION private.owns_uptime_monitor(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.owns_webhook_endpoint(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.owns_uptime_monitor(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION private.owns_webhook_endpoint(UUID) TO authenticated;

ALTER POLICY uptime_checks_select_own ON public.uptime_checks
  USING (private.owns_uptime_monitor(monitor_id));
ALTER POLICY uptime_incidents_select_own ON public.uptime_incidents
  USING (private.owns_uptime_monitor(monitor_id));
ALTER POLICY webhook_events_select_own ON public.webhook_events
  USING (private.owns_webhook_endpoint(endpoint_id));
ALTER POLICY webhook_events_insert_own ON public.webhook_events
  WITH CHECK (private.owns_webhook_endpoint(endpoint_id));
ALTER POLICY webhook_events_delete_own ON public.webhook_events
  USING (private.owns_webhook_endpoint(endpoint_id));

DROP FUNCTION public.owns_uptime_monitor(UUID);
DROP FUNCTION public.owns_webhook_endpoint(UUID);
