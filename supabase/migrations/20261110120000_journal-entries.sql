-- Weekly journal: one-line daily entries with a kind and an optional project link.

CREATE TABLE IF NOT EXISTS public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id UUID NULL REFERENCES public.dev_board_projects(id) ON DELETE SET NULL,
  entry_date DATE NOT NULL DEFAULT current_date,
  kind TEXT NOT NULL DEFAULT 'other' CHECK (kind IN ('meeting', 'task', 'other')),
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS journal_entries_user_id_entry_date_idx
  ON public.journal_entries (user_id, entry_date DESC);

CREATE INDEX IF NOT EXISTS journal_entries_user_id_project_id_idx
  ON public.journal_entries (user_id, project_id);

DROP TRIGGER IF EXISTS journal_entries_updated_at ON public.journal_entries;
CREATE TRIGGER journal_entries_updated_at
  BEFORE UPDATE ON public.journal_entries
  FOR EACH ROW EXECUTE FUNCTION system.update_updated_at();

DROP TRIGGER IF EXISTS journal_entries_prevent_user_change ON public.journal_entries;
CREATE TRIGGER journal_entries_prevent_user_change
  BEFORE UPDATE ON public.journal_entries
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS journal_entries_select_own ON public.journal_entries;
DROP POLICY IF EXISTS journal_entries_insert_own ON public.journal_entries;
DROP POLICY IF EXISTS journal_entries_update_own ON public.journal_entries;
DROP POLICY IF EXISTS journal_entries_delete_own ON public.journal_entries;

CREATE POLICY journal_entries_select_own ON public.journal_entries
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY journal_entries_insert_own ON public.journal_entries
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY journal_entries_update_own ON public.journal_entries
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY journal_entries_delete_own ON public.journal_entries
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journal_entries TO authenticated;
