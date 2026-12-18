-- Docs realtime: broadcasts changes on public.notes and public.note_comments
-- to the signed-in owner's private channel `docs:<user_id>` so CLI, MCP, web,
-- and shared-link client comment writes reflect immediately in the web app.

CREATE OR REPLACE FUNCTION public.publish_doc_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_row public.notes%ROWTYPE;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_row := OLD;
  ELSE
    v_row := NEW;
  END IF;

  PERFORM realtime.send(
    jsonb_build_object(
      'action', lower(TG_OP),
      'doc', jsonb_build_object(
        'id', v_row.id,
        'project_id', v_row.project_id,
        'title', v_row.title,
        'kind', v_row.kind,
        'status', v_row.status,
        'updated_at', v_row.updated_at
      )
    ),
    'docs:doc',
    'docs:' || v_row.user_id::text,
    true
  );

  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_doc_comment_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_row public.note_comments%ROWTYPE;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_row := OLD;
  ELSE
    v_row := NEW;
  END IF;

  PERFORM realtime.send(
    jsonb_build_object(
      'action', lower(TG_OP),
      'comment', jsonb_build_object(
        'id', v_row.id,
        'note_id', v_row.note_id,
        'author_name', v_row.author_name,
        'body', left(v_row.body, 500),
        'resolved_at', v_row.resolved_at,
        'created_at', v_row.created_at
      )
    ),
    'docs:comment',
    'docs:' || v_row.user_id::text,
    true
  );

  RETURN NULL;
END;
$$;

-- Trigger functions are not RPCs: nobody needs direct EXECUTE.
REVOKE ALL ON FUNCTION public.publish_doc_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.publish_doc_comment_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS notes_realtime ON public.notes;
CREATE TRIGGER notes_realtime
  AFTER INSERT OR UPDATE OR DELETE ON public.notes
  FOR EACH ROW EXECUTE FUNCTION public.publish_doc_change();

DROP TRIGGER IF EXISTS note_comments_realtime ON public.note_comments;
CREATE TRIGGER note_comments_realtime
  AFTER INSERT OR UPDATE OR DELETE ON public.note_comments
  FOR EACH ROW EXECUTE FUNCTION public.publish_doc_comment_change();

-- Private broadcast channels are authorized by a SELECT policy on realtime.messages.
DROP POLICY IF EXISTS docs_messages_subscribe_own ON realtime.messages;
CREATE POLICY docs_messages_subscribe_own
  ON realtime.messages FOR SELECT
  TO authenticated
  USING (realtime.topic() = 'docs:' || (SELECT auth.uid())::text);
