-- Permanently remove Ideas, Meetings, and Project Map (Flows) tables and helpers.
-- Dev Board ticket responsibility (responsible_name / normalize_responsible_name)
-- and Journal entries (journal_entries) are preserved.

DROP TABLE IF EXISTS public.ideas;
DROP TABLE IF EXISTS public.meetings;
DROP FUNCTION IF EXISTS public.validate_meeting_references();
DROP TABLE IF EXISTS public.project_flows;
DROP TABLE IF EXISTS public.project_modules;
