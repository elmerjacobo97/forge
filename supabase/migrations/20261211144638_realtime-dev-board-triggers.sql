-- Dev Board realtime, restored on Supabase.
--
-- The realtime-dev-board migration is recorded as applied, but its triggers and
-- its realtime.messages policy are missing on the Forge project. This migration
-- recreates them idempotently so CLI, MCP and web writes all broadcast to the
-- signed-in owner's private channel `dev-board:<user_id>`.

CREATE OR REPLACE FUNCTION public.publish_dev_board_ticket_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user_id UUID;
  v_ticket JSONB;
  v_from_column TEXT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_user_id := OLD.user_id;
    v_ticket := to_jsonb(OLD);
  ELSE
    v_user_id := NEW.user_id;
    v_ticket := to_jsonb(NEW);
  END IF;

  v_from_column := CASE
    WHEN TG_OP = 'UPDATE' AND OLD.column_id IS DISTINCT FROM NEW.column_id THEN OLD.column_id
    ELSE NULL
  END;

  PERFORM realtime.send(
    jsonb_build_object(
      'action', lower(TG_OP),
      'from_column', v_from_column,
      'ticket', v_ticket
    ),
    'dev-board:ticket',
    'dev-board:' || v_user_id::text,
    true
  );

  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_dev_board_comment_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  PERFORM realtime.send(
    jsonb_build_object(
      'action', 'insert',
      'comment', to_jsonb(NEW)
    ),
    'dev-board:comment',
    'dev-board:' || NEW.user_id::text,
    true
  );

  RETURN NULL;
END;
$$;

-- Trigger functions are not RPCs: nobody needs direct EXECUTE.
REVOKE ALL ON FUNCTION public.publish_dev_board_ticket_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.publish_dev_board_comment_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS dev_board_tickets_realtime ON public.dev_board_tickets;
CREATE TRIGGER dev_board_tickets_realtime
  AFTER INSERT OR UPDATE OR DELETE ON public.dev_board_tickets
  FOR EACH ROW EXECUTE FUNCTION public.publish_dev_board_ticket_change();

DROP TRIGGER IF EXISTS dev_board_ticket_comments_realtime ON public.dev_board_ticket_comments;
CREATE TRIGGER dev_board_ticket_comments_realtime
  AFTER INSERT ON public.dev_board_ticket_comments
  FOR EACH ROW EXECUTE FUNCTION public.publish_dev_board_comment_change();

-- Private broadcast channels are authorized by a SELECT policy on realtime.messages.
DROP POLICY IF EXISTS dev_board_messages_subscribe_own ON realtime.messages;
CREATE POLICY dev_board_messages_subscribe_own
  ON realtime.messages FOR SELECT
  TO authenticated
  USING (realtime.topic() = 'dev-board:' || (SELECT auth.uid())::text);
