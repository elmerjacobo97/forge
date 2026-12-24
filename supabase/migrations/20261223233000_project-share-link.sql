-- One public link per project: lists only the docs already shared on their own
-- link. Additive: existing projects stay private until sharing is turned on.

ALTER TABLE public.dev_board_projects
  ADD COLUMN IF NOT EXISTS share_token TEXT NULL
    CHECK (share_token IS NULL OR char_length(share_token) BETWEEN 32 AND 64),
  ADD COLUMN IF NOT EXISTS shared_at TIMESTAMPTZ NULL;

CREATE UNIQUE INDEX IF NOT EXISTS dev_board_projects_share_token_unique_idx
  ON public.dev_board_projects (share_token)
  WHERE share_token IS NOT NULL;

-- Runs without RLS, so it returns the project name and doc metadata only.
CREATE OR REPLACE FUNCTION public.get_shared_project(p_token TEXT)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'name', p.name,
    'docs', COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'shareToken', n.share_token,
            'title', n.title,
            'kind', n.kind,
            'status', n.status,
            'updatedAt', n.updated_at
          )
          ORDER BY n.title, n.id
        )
        FROM public.notes n
        WHERE n.project_id = p.id
          AND n.user_id = p.user_id
          AND n.share_token IS NOT NULL
          AND n.shared_at IS NOT NULL
      ),
      '[]'::jsonb
    )
  )
  FROM public.dev_board_projects p
  WHERE p.share_token = p_token
    AND p.shared_at IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.get_shared_project(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_project(TEXT) TO anon, authenticated;
