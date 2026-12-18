-- Work Log realtime: broadcasts inserts, updates, and deletes on public.work_logs
-- to the signed-in owner's private channel `work-log:<user_id>` so CLI, MCP, and
-- web writes appear immediately in the web app.

CREATE OR REPLACE FUNCTION public.publish_work_log_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user_id UUID;
  v_work_log JSONB;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_user_id := OLD.user_id;
    v_work_log := to_jsonb(OLD);
  ELSE
    v_user_id := NEW.user_id;
    v_work_log := to_jsonb(NEW);
  END IF;

  PERFORM realtime.send(
    jsonb_build_object(
      'action', lower(TG_OP),
      'work_log', v_work_log
    ),
    'work-log:entry',
    'work-log:' || v_user_id::text,
    true
  );

  RETURN NULL;
END;
$$;

-- Trigger functions are not RPCs: nobody needs direct EXECUTE.
REVOKE ALL ON FUNCTION public.publish_work_log_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS work_logs_realtime ON public.work_logs;
CREATE TRIGGER work_logs_realtime
  AFTER INSERT OR UPDATE OR DELETE ON public.work_logs
  FOR EACH ROW EXECUTE FUNCTION public.publish_work_log_change();

-- Private broadcast channels are authorized by a SELECT policy on realtime.messages.
DROP POLICY IF EXISTS work_logs_messages_subscribe_own ON realtime.messages;
CREATE POLICY work_logs_messages_subscribe_own
  ON realtime.messages FOR SELECT
  TO authenticated
  USING (realtime.topic() = 'work-log:' || (SELECT auth.uid())::text);
