-- Dev Board realtime: publica cambios de tickets y comentarios al canal privado
-- por usuario `dev-board:<user_id>` y restringe la suscripción al dueño.
--
-- Supabase Realtime no expone `realtime.channels` ni permite DDL sobre el
-- esquema `realtime`; los broadcasts privados se autorizan con una política
-- SELECT sobre `realtime.messages` (realtime.topic()).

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

DROP TRIGGER IF EXISTS dev_board_tickets_realtime ON public.dev_board_tickets;
CREATE TRIGGER dev_board_tickets_realtime
  AFTER INSERT OR UPDATE OR DELETE ON public.dev_board_tickets
  FOR EACH ROW EXECUTE FUNCTION public.publish_dev_board_ticket_change();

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

DROP TRIGGER IF EXISTS dev_board_ticket_comments_realtime ON public.dev_board_ticket_comments;
CREATE TRIGGER dev_board_ticket_comments_realtime
  AFTER INSERT ON public.dev_board_ticket_comments
  FOR EACH ROW EXECUTE FUNCTION public.publish_dev_board_comment_change();

-- Trigger functions are not RPCs: nobody needs direct EXECUTE.
REVOKE ALL ON FUNCTION public.publish_dev_board_ticket_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.publish_dev_board_comment_change() FROM PUBLIC, anon, authenticated;

-- Private broadcast channels require a SELECT policy on realtime.messages.
DROP POLICY IF EXISTS dev_board_messages_subscribe_own ON realtime.messages;
CREATE POLICY dev_board_messages_subscribe_own
  ON realtime.messages FOR SELECT
  TO authenticated
  USING (realtime.topic() = 'dev-board:' || (SELECT auth.uid())::text);
