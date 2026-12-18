-- Docs & Specs: extend public.notes with kind, status, and share link metadata,
-- add public.note_comments with owner RLS, and expose SECURITY DEFINER RPCs
-- for read-only public review and client commenting via /s/[token].

-- 1. Evolución de public.notes (sin pérdida de datos existentes)
ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'note'
    CHECK (kind IN ('note', 'spec', 'meeting', 'decision')),
  ADD COLUMN IF NOT EXISTS status TEXT NULL
    CHECK (status IS NULL OR status IN ('draft', 'in_review', 'approved')),
  ADD COLUMN IF NOT EXISTS share_token TEXT NULL
    CHECK (share_token IS NULL OR char_length(share_token) BETWEEN 32 AND 64),
  ADD COLUMN IF NOT EXISTS shared_at TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS notes_user_id_kind_idx
  ON public.notes (user_id, kind, updated_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS notes_share_token_unique_idx
  ON public.notes (share_token)
  WHERE share_token IS NOT NULL;

-- 2. Comentarios de revisión sobre documentos
CREATE TABLE IF NOT EXISTS public.note_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL CHECK (char_length(trim(author_name)) BETWEEN 2 AND 80),
  body TEXT NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 4000),
  resolved_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS note_comments_note_id_created_at_idx
  ON public.note_comments (note_id, created_at ASC);

CREATE INDEX IF NOT EXISTS note_comments_user_id_idx
  ON public.note_comments (user_id);

DROP TRIGGER IF EXISTS note_comments_prevent_user_change ON public.note_comments;
CREATE TRIGGER note_comments_prevent_user_change
  BEFORE UPDATE ON public.note_comments
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

ALTER TABLE public.note_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS note_comments_select_own ON public.note_comments;
DROP POLICY IF EXISTS note_comments_insert_own ON public.note_comments;
DROP POLICY IF EXISTS note_comments_update_own ON public.note_comments;
DROP POLICY IF EXISTS note_comments_delete_own ON public.note_comments;

CREATE POLICY note_comments_select_own ON public.note_comments
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY note_comments_insert_own ON public.note_comments
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.notes n
      WHERE n.id = note_id
        AND n.user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY note_comments_update_own ON public.note_comments
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY note_comments_delete_own ON public.note_comments
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.note_comments TO authenticated;

-- 3. RPCs públicos SECURITY DEFINER para /s/[token]
CREATE OR REPLACE FUNCTION public.get_shared_doc(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_doc RECORD;
  v_comments JSONB;
BEGIN
  IF p_token IS NULL OR char_length(trim(p_token)) < 32 THEN
    RETURN NULL;
  END IF;

  SELECT
    n.id,
    n.title,
    n.content,
    n.kind,
    n.status,
    n.tags,
    p.name AS project_name,
    n.updated_at
  INTO v_doc
  FROM public.notes n
  LEFT JOIN public.dev_board_projects p ON p.id = n.project_id
  WHERE n.share_token = p_token
    AND n.shared_at IS NOT NULL
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', c.id,
        'authorName', c.author_name,
        'body', c.body,
        'resolvedAt', c.resolved_at,
        'createdAt', c.created_at
      )
      ORDER BY c.created_at ASC
    ),
    '[]'::jsonb
  )
  INTO v_comments
  FROM public.note_comments c
  WHERE c.note_id = v_doc.id;

  RETURN jsonb_build_object(
    'id', v_doc.id,
    'title', v_doc.title,
    'content', v_doc.content,
    'kind', v_doc.kind,
    'status', v_doc.status,
    'tags', to_jsonb(v_doc.tags),
    'projectName', v_doc.project_name,
    'updatedAt', v_doc.updated_at,
    'comments', v_comments
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_shared_doc(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_doc(TEXT) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.add_shared_doc_comment(
  p_token TEXT,
  p_author_name TEXT,
  p_body TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_note RECORD;
  v_author TEXT;
  v_body TEXT;
  v_comment RECORD;
BEGIN
  IF p_token IS NULL OR char_length(trim(p_token)) < 32 THEN
    RAISE EXCEPTION 'Shared document not found.';
  END IF;

  SELECT n.id, n.user_id
  INTO v_note
  FROM public.notes n
  WHERE n.share_token = p_token
    AND n.shared_at IS NOT NULL
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shared document not found.';
  END IF;

  v_author := trim(COALESCE(p_author_name, ''));
  v_body := trim(COALESCE(p_body, ''));

  IF char_length(v_author) < 2 OR char_length(v_author) > 80 THEN
    RAISE EXCEPTION 'Author name must be between 2 and 80 characters.';
  END IF;

  IF char_length(v_body) < 1 OR char_length(v_body) > 4000 THEN
    RAISE EXCEPTION 'Comment body must be between 1 and 4000 characters.';
  END IF;

  INSERT INTO public.note_comments (note_id, user_id, author_name, body)
  VALUES (v_note.id, v_note.user_id, v_author, v_body)
  RETURNING id, note_id, author_name, body, resolved_at, created_at
  INTO v_comment;

  RETURN jsonb_build_object(
    'id', v_comment.id,
    'noteId', v_comment.note_id,
    'authorName', v_comment.author_name,
    'body', v_comment.body,
    'resolvedAt', v_comment.resolved_at,
    'createdAt', v_comment.created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.add_shared_doc_comment(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.add_shared_doc_comment(TEXT, TEXT, TEXT) TO anon, authenticated;
