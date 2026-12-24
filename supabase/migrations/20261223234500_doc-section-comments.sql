-- Doc comments can point to a section, and each doc can turn comments off.
-- Additive: existing comments stay general and every doc keeps comments on.

ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS comments_enabled BOOLEAN NOT NULL DEFAULT true;

-- The title is stored too: the id comes from the heading text, so it stops
-- matching when the heading is renamed.
ALTER TABLE public.note_comments
  ADD COLUMN IF NOT EXISTS section_id TEXT NULL
    CHECK (char_length(section_id) BETWEEN 1 AND 300),
  ADD COLUMN IF NOT EXISTS section_title TEXT NULL
    CHECK (char_length(section_title) BETWEEN 1 AND 300);

ALTER TABLE public.note_comments
  DROP CONSTRAINT IF EXISTS note_comments_section_check;
ALTER TABLE public.note_comments
  ADD CONSTRAINT note_comments_section_check
    CHECK ((section_id IS NULL) = (section_title IS NULL));

-- Readers get no comments at all while they are off; the owner keeps them.
CREATE OR REPLACE FUNCTION public.get_shared_doc(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_doc RECORD;
  v_comments JSONB := '[]'::jsonb;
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
    n.comments_enabled,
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

  IF v_doc.comments_enabled THEN
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', c.id,
          'authorName', c.author_name,
          'body', c.body,
          'sectionId', c.section_id,
          'sectionTitle', c.section_title,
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
  END IF;

  RETURN jsonb_build_object(
    'id', v_doc.id,
    'title', v_doc.title,
    'content', v_doc.content,
    'kind', v_doc.kind,
    'status', v_doc.status,
    'tags', to_jsonb(v_doc.tags),
    'projectName', v_doc.project_name,
    'updatedAt', v_doc.updated_at,
    'commentsEnabled', v_doc.comments_enabled,
    'comments', v_comments
  );
END;
$$;

-- New optional arguments need a new signature. The old one is dropped so calls
-- with three arguments resolve to this one instead of being ambiguous.
DROP FUNCTION IF EXISTS public.add_shared_doc_comment(TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.add_shared_doc_comment(
  p_token TEXT,
  p_author_name TEXT,
  p_body TEXT,
  p_section_id TEXT DEFAULT NULL,
  p_section_title TEXT DEFAULT NULL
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
  v_section_id TEXT;
  v_section_title TEXT;
  v_comment RECORD;
BEGIN
  IF p_token IS NULL OR char_length(trim(p_token)) < 32 THEN
    RAISE EXCEPTION 'Shared document not found.';
  END IF;

  SELECT n.id, n.user_id, n.comments_enabled
  INTO v_note
  FROM public.notes n
  WHERE n.share_token = p_token
    AND n.shared_at IS NOT NULL
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shared document not found.';
  END IF;

  IF NOT v_note.comments_enabled THEN
    RAISE EXCEPTION 'Comments are turned off for this document.';
  END IF;

  v_author := trim(COALESCE(p_author_name, ''));
  v_body := trim(COALESCE(p_body, ''));
  v_section_id := NULLIF(trim(COALESCE(p_section_id, '')), '');
  v_section_title := NULLIF(trim(COALESCE(p_section_title, '')), '');

  IF char_length(v_author) < 2 OR char_length(v_author) > 80 THEN
    RAISE EXCEPTION 'Author name must be between 2 and 80 characters.';
  END IF;

  IF char_length(v_body) < 1 OR char_length(v_body) > 4000 THEN
    RAISE EXCEPTION 'Comment body must be between 1 and 4000 characters.';
  END IF;

  IF (v_section_id IS NULL) <> (v_section_title IS NULL)
    OR char_length(v_section_id) > 300
    OR char_length(v_section_title) > 300 THEN
    RAISE EXCEPTION 'Invalid comment section.';
  END IF;

  INSERT INTO public.note_comments
    (note_id, user_id, author_name, body, section_id, section_title)
  VALUES
    (v_note.id, v_note.user_id, v_author, v_body, v_section_id, v_section_title)
  RETURNING id, note_id, author_name, body, section_id, section_title, resolved_at, created_at
  INTO v_comment;

  RETURN jsonb_build_object(
    'id', v_comment.id,
    'noteId', v_comment.note_id,
    'authorName', v_comment.author_name,
    'body', v_comment.body,
    'sectionId', v_comment.section_id,
    'sectionTitle', v_comment.section_title,
    'resolvedAt', v_comment.resolved_at,
    'createdAt', v_comment.created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.add_shared_doc_comment(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.add_shared_doc_comment(TEXT, TEXT, TEXT, TEXT, TEXT)
  TO anon, authenticated;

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
        'section_id', v_row.section_id,
        'section_title', v_row.section_title,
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
