-- Persistent per-user real-time notifications (starting with Doc comments).
-- Only SECURITY DEFINER triggers insert notification rows; authenticated owners
-- can read, mark read/unread, and delete their own notifications, and subscribe
-- to the private broadcast channel `notifications:<user_id>`.

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('doc_comment')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  body TEXT NULL CHECK (body IS NULL OR char_length(body) <= 500),
  href TEXT NULL CHECK (href IS NULL OR (char_length(href) <= 500 AND href LIKE '/%')),
  entity_type TEXT NULL CHECK (entity_type IS NULL OR entity_type IN ('doc')),
  entity_id UUID NULL,
  actor_name TEXT NULL CHECK (actor_name IS NULL OR char_length(actor_name) <= 120),
  read_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notifications_user_id_created_at_idx
  ON public.notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS notifications_user_id_unread_idx
  ON public.notifications (user_id, created_at DESC)
  WHERE read_at IS NULL;

DROP TRIGGER IF EXISTS notifications_prevent_user_change ON public.notifications;
CREATE TRIGGER notifications_prevent_user_change
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
DROP POLICY IF EXISTS notifications_update_own ON public.notifications;
DROP POLICY IF EXISTS notifications_delete_own ON public.notifications;

CREATE POLICY notifications_select_own ON public.notifications
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY notifications_update_own ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY notifications_delete_own ON public.notifications
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;

-- Broadcast changes on public.notifications to `notifications:<user_id>`.
CREATE OR REPLACE FUNCTION public.publish_notification_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user_id UUID;
  v_notification JSONB;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_user_id := OLD.user_id;
    v_notification := to_jsonb(OLD);
  ELSE
    v_user_id := NEW.user_id;
    v_notification := to_jsonb(NEW);
  END IF;

  PERFORM realtime.send(
    jsonb_build_object(
      'action', lower(TG_OP),
      'notification', v_notification
    ),
    'notifications:item',
    'notifications:' || v_user_id::text,
    true
  );

  RETURN NULL;
END;
$$;

-- Producer trigger: create a notification whenever a new Doc comment is inserted
-- (including anonymous client comments submitted via /s/[token]).
CREATE OR REPLACE FUNCTION public.notify_on_doc_comment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_doc_title TEXT;
  v_excerpt TEXT;
  v_title TEXT;
BEGIN
  SELECT n.title
  INTO v_doc_title
  FROM public.notes n
  WHERE n.id = NEW.note_id;

  v_excerpt := left(trim(regexp_replace(NEW.body, '\s+', ' ', 'g')), 200);
  v_title := left(
    NEW.author_name || ' commented on "' || COALESCE(left(v_doc_title, 100), 'Doc') || '"',
    200
  );

  INSERT INTO public.notifications (
    user_id,
    kind,
    title,
    body,
    href,
    entity_type,
    entity_id,
    actor_name
  )
  VALUES (
    NEW.user_id,
    'doc_comment',
    v_title,
    NULLIF(v_excerpt, ''),
    '/docs?doc=' || NEW.note_id::text,
    'doc',
    NEW.note_id,
    NEW.author_name
  );

  RETURN NULL;
END;
$$;

-- Trigger functions are not RPCs: nobody needs direct EXECUTE.
REVOKE ALL ON FUNCTION public.publish_notification_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_on_doc_comment() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS notifications_realtime ON public.notifications;
CREATE TRIGGER notifications_realtime
  AFTER INSERT OR UPDATE OR DELETE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.publish_notification_change();

DROP TRIGGER IF EXISTS note_comments_notify ON public.note_comments;
CREATE TRIGGER note_comments_notify
  AFTER INSERT ON public.note_comments
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_doc_comment();

-- Private broadcast channels are authorized by a SELECT policy on realtime.messages.
DROP POLICY IF EXISTS notifications_messages_subscribe_own ON realtime.messages;
CREATE POLICY notifications_messages_subscribe_own
  ON realtime.messages FOR SELECT
  TO authenticated
  USING (realtime.topic() = 'notifications:' || (SELECT auth.uid())::text);
