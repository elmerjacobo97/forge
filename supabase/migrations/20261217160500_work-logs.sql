-- Work Log: private per-user activity log for off-ticket work (meetings, reviews, support, milestones) with optional project link.

CREATE TABLE IF NOT EXISTS public.work_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id UUID NULL REFERENCES public.dev_board_projects(id) ON DELETE SET NULL,
  summary TEXT NOT NULL CHECK (char_length(trim(summary)) BETWEEN 2 AND 240),
  kind TEXT NOT NULL DEFAULT 'other'
    CHECK (kind IN ('meeting', 'review', 'support', 'milestone', 'other')),
  duration_minutes INTEGER NULL CHECK (duration_minutes IS NULL OR (duration_minutes > 0 AND duration_minutes <= 1440)),
  participants TEXT[] NOT NULL DEFAULT '{}',
  notes TEXT NULL CHECK (notes IS NULL OR char_length(notes) <= 20000),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS work_logs_user_id_occurred_at_idx
  ON public.work_logs (user_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS work_logs_user_id_project_id_occurred_at_idx
  ON public.work_logs (user_id, project_id, occurred_at DESC);

DROP TRIGGER IF EXISTS work_logs_updated_at ON public.work_logs;
CREATE TRIGGER work_logs_updated_at
  BEFORE UPDATE ON public.work_logs
  FOR EACH ROW EXECUTE FUNCTION system.update_updated_at();

DROP TRIGGER IF EXISTS work_logs_prevent_user_change ON public.work_logs;
CREATE TRIGGER work_logs_prevent_user_change
  BEFORE UPDATE ON public.work_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

ALTER TABLE public.work_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS work_logs_select_own ON public.work_logs;
DROP POLICY IF EXISTS work_logs_insert_own ON public.work_logs;
DROP POLICY IF EXISTS work_logs_update_own ON public.work_logs;
DROP POLICY IF EXISTS work_logs_delete_own ON public.work_logs;

CREATE POLICY work_logs_select_own ON public.work_logs
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY work_logs_insert_own ON public.work_logs
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY work_logs_update_own ON public.work_logs
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY work_logs_delete_own ON public.work_logs
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.work_logs TO authenticated;
