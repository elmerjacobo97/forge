-- Posts: private per-user calendar of TikTok posts. Only "idea" and "scheduled" are stored;
-- TikTok publishes scheduled posts by itself, so "published" is derived from the date.

CREATE TABLE IF NOT EXISTS public.posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 240),
  account TEXT NOT NULL CHECK (char_length(trim(account)) BETWEEN 1 AND 80),
  is_scheduled BOOLEAN NOT NULL DEFAULT false,
  scheduled_on DATE NULL,
  scheduled_time TIME NULL,
  format TEXT NULL CHECK (format IN ('carousel', 'video', 'both')),
  post_title TEXT NULL CHECK (char_length(post_title) <= 500),
  caption TEXT NULL CHECK (char_length(caption) <= 5000),
  pinned_comment TEXT NULL CHECK (char_length(pinned_comment) <= 1000),
  asset_path TEXT NULL CHECK (char_length(asset_path) <= 1000),
  music TEXT NULL CHECK (char_length(music) <= 240),
  keyword TEXT NULL CHECK (char_length(keyword) <= 240),
  context TEXT NULL CHECK (char_length(context) <= 240),
  source_url TEXT NULL CHECK (char_length(source_url) <= 2000),
  pillar TEXT NULL CHECK (char_length(pillar) <= 80),
  category TEXT NULL CHECK (char_length(category) <= 80),
  goal TEXT NULL CHECK (char_length(goal) <= 80),
  blog_status TEXT NOT NULL DEFAULT 'none' CHECK (blog_status IN ('none', 'pending', 'published')),
  notes TEXT NULL CHECK (char_length(notes) <= 50000),
  views INTEGER NULL CHECK (views >= 0),
  likes INTEGER NULL CHECK (likes >= 0),
  comments INTEGER NULL CHECK (comments >= 0),
  shares INTEGER NULL CHECK (shares >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT posts_scheduled_needs_date CHECK (NOT is_scheduled OR scheduled_on IS NOT NULL),
  CONSTRAINT posts_time_needs_date CHECK (scheduled_time IS NULL OR scheduled_on IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS posts_user_id_scheduled_on_idx
  ON public.posts (user_id, scheduled_on DESC);

-- PostgREST exposes this as the read-only field `status`, so web, CLI, and MCP share one rule.
-- Dates are local to the owner. A post without a time counts as published when its day ends.
CREATE OR REPLACE FUNCTION public.status(post public.posts)
RETURNS TEXT
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN NOT post.is_scheduled THEN 'idea'
    WHEN (post.scheduled_on + COALESCE(post.scheduled_time, TIME '24:00'))
      AT TIME ZONE 'America/Lima' <= now() THEN 'published'
    ELSE 'scheduled'
  END;
$$;

REVOKE ALL ON FUNCTION public.status(public.posts) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.status(public.posts) TO authenticated;

DROP TRIGGER IF EXISTS posts_updated_at ON public.posts;
CREATE TRIGGER posts_updated_at
  BEFORE UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION system.update_updated_at();

DROP TRIGGER IF EXISTS posts_prevent_user_change ON public.posts;
CREATE TRIGGER posts_prevent_user_change
  BEFORE UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS posts_select_own ON public.posts;
DROP POLICY IF EXISTS posts_insert_own ON public.posts;
DROP POLICY IF EXISTS posts_update_own ON public.posts;
DROP POLICY IF EXISTS posts_delete_own ON public.posts;

CREATE POLICY posts_select_own ON public.posts
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY posts_insert_own ON public.posts
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY posts_update_own ON public.posts
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY posts_delete_own ON public.posts
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

REVOKE ALL ON public.posts FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.posts TO authenticated;

-- Realtime: tells the owner's private channel `posts:<user_id>` which post changed.
CREATE OR REPLACE FUNCTION public.publish_post_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_post public.posts;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_post := OLD;
  ELSE
    v_post := NEW;
  END IF;

  PERFORM realtime.send(
    jsonb_build_object('action', lower(TG_OP), 'id', v_post.id),
    'posts:change',
    'posts:' || v_post.user_id::text,
    true
  );

  RETURN NULL;
END;
$$;

-- Trigger functions are not RPCs: nobody needs direct EXECUTE.
REVOKE ALL ON FUNCTION public.publish_post_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS posts_realtime ON public.posts;
CREATE TRIGGER posts_realtime
  AFTER INSERT OR UPDATE OR DELETE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.publish_post_change();

DROP POLICY IF EXISTS posts_messages_subscribe_own ON realtime.messages;
CREATE POLICY posts_messages_subscribe_own
  ON realtime.messages FOR SELECT
  TO authenticated
  USING (realtime.topic() = 'posts:' || (SELECT auth.uid())::text);
