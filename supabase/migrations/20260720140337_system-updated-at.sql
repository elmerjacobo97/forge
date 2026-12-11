-- InsForge provided system.update_updated_at; Supabase does not.
-- Keep the historical migrations untouched by recreating it in a private schema.
CREATE SCHEMA IF NOT EXISTS system;

CREATE OR REPLACE FUNCTION system.update_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON SCHEMA system FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION system.update_updated_at() FROM PUBLIC, anon, authenticated;
