-- Guarded: fresh databases never had the legacy snippets table.
ALTER TABLE IF EXISTS public.snippets
  ADD COLUMN tool TEXT NULL,
  ADD COLUMN custom_tool TEXT NULL,
  ADD COLUMN version TEXT NULL,
  ADD COLUMN context TEXT NULL;
