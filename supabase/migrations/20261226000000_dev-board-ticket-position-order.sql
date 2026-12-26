-- Order Dev Board tickets by manual position (highest first, newest created_at as tie-breaker).
-- Default ticket creation and cross-column moves without an explicit slot place tickets at the top.
-- Moving within a column or dropping into a specific slot updates position atomically and rebalances
-- the column when adjacent integer positions run out of space.

DROP INDEX IF EXISTS public.dev_board_tickets_project_column_position_idx;
CREATE INDEX IF NOT EXISTS dev_board_tickets_project_column_order_idx
  ON public.dev_board_tickets (user_id, project_id, column_id, position DESC, created_at DESC, id DESC);

CREATE OR REPLACE FUNCTION public.create_dev_board_ticket(
  p_project_id UUID,
  p_title TEXT,
  p_description TEXT,
  p_column_id TEXT,
  p_priority TEXT,
  p_responsible_name TEXT DEFAULT NULL,
  p_start_date TIMESTAMPTZ DEFAULT NULL,
  p_due_date TIMESTAMPTZ DEFAULT NULL,
  p_complexity TEXT DEFAULT NULL
)
RETURNS public.dev_board_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_now TIMESTAMPTZ := clock_timestamp();
  v_position BIGINT;
  v_ticket public.dev_board_tickets;
  v_timer_active BOOLEAN;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.dev_board_projects
    WHERE id = p_project_id AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Project not found';
  END IF;

  v_timer_active := p_column_id IN ('in_progress', 'validation');
  SELECT COALESCE(MAX(position) + 1024, 0) INTO v_position
  FROM public.dev_board_tickets
  WHERE user_id = v_user_id AND project_id = p_project_id AND column_id = p_column_id;

  INSERT INTO public.dev_board_tickets (
    user_id, project_id, title, description, column_id, position, priority,
    timer_started_at, is_paused, last_moved_at, responsible_name,
    start_date, due_date, complexity
  ) VALUES (
    v_user_id, p_project_id, p_title, p_description, p_column_id, v_position, p_priority,
    CASE WHEN v_timer_active THEN v_now ELSE NULL END, false, v_now, p_responsible_name,
    p_start_date, p_due_date, p_complexity
  ) RETURNING * INTO v_ticket;

  INSERT INTO public.dev_board_events (
    user_id, ticket_id, event_type, from_column, to_column, occurred_at
  ) VALUES (v_user_id, v_ticket.id, 'created', NULL, v_ticket.column_id, v_now);

  IF v_timer_active THEN
    INSERT INTO public.dev_board_events (
      user_id, ticket_id, event_type, from_column, to_column, occurred_at
    ) VALUES (v_user_id, v_ticket.id, 'started', NULL, v_ticket.column_id, v_now);
  END IF;
  RETURN v_ticket;
END;
$$;

-- Keep existing named-argument calls working by appending defaulted neighbor parameters.
DROP FUNCTION IF EXISTS public.move_dev_board_ticket(UUID, TEXT, TEXT, TEXT);
CREATE FUNCTION public.move_dev_board_ticket(
  p_ticket_id UUID,
  p_column_id TEXT,
  p_branch TEXT DEFAULT NULL,
  p_pr_url TEXT DEFAULT NULL,
  p_above_ticket_id UUID DEFAULT NULL,
  p_below_ticket_id UUID DEFAULT NULL
)
RETURNS public.dev_board_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_now TIMESTAMPTZ := clock_timestamp();
  v_previous public.dev_board_tickets;
  v_ticket public.dev_board_tickets;
  v_above public.dev_board_tickets;
  v_below public.dev_board_tickets;
  v_position BIGINT;
  v_duration BIGINT := 0;
  v_event_type TEXT;
  v_timer_active BOOLEAN;
  v_same_column BOOLEAN;
  v_has_slot BOOLEAN;
  v_needs_rebalance BOOLEAN := false;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_above_ticket_id = p_ticket_id OR p_below_ticket_id = p_ticket_id THEN
    RAISE EXCEPTION 'Neighbor ticket cannot be the moved ticket';
  END IF;

  SELECT * INTO v_previous
  FROM public.dev_board_tickets
  WHERE id = p_ticket_id AND user_id = v_user_id
  FOR UPDATE;

  IF v_previous.id IS NULL THEN
    RAISE EXCEPTION 'Ticket not found';
  END IF;

  v_same_column := (v_previous.column_id = p_column_id);
  v_has_slot := (p_above_ticket_id IS NOT NULL OR p_below_ticket_id IS NOT NULL);

  IF v_same_column AND NOT v_has_slot THEN
    RETURN v_previous;
  END IF;

  IF p_above_ticket_id IS NOT NULL THEN
    SELECT * INTO v_above
    FROM public.dev_board_tickets
    WHERE id = p_above_ticket_id
      AND user_id = v_user_id
      AND project_id = v_previous.project_id
      AND column_id = p_column_id
      AND id <> p_ticket_id;
  END IF;

  IF p_below_ticket_id IS NOT NULL THEN
    SELECT * INTO v_below
    FROM public.dev_board_tickets
    WHERE id = p_below_ticket_id
      AND user_id = v_user_id
      AND project_id = v_previous.project_id
      AND column_id = p_column_id
      AND id <> p_ticket_id;
  END IF;

  -- If dropped after the last loaded card in a paginated column, keep it above unloaded cards.
  IF v_above.id IS NOT NULL AND v_below.id IS NULL AND p_below_ticket_id IS NULL THEN
    SELECT * INTO v_below
    FROM public.dev_board_tickets
    WHERE user_id = v_user_id
      AND project_id = v_previous.project_id
      AND column_id = p_column_id
      AND id <> p_ticket_id
      AND (position, created_at, id) < (v_above.position, v_above.created_at, v_above.id)
    ORDER BY position DESC, created_at DESC, id DESC
    LIMIT 1;
  END IF;

  IF v_below.id IS NOT NULL AND v_above.id IS NULL AND p_above_ticket_id IS NOT NULL THEN
    SELECT * INTO v_above
    FROM public.dev_board_tickets
    WHERE user_id = v_user_id
      AND project_id = v_previous.project_id
      AND column_id = p_column_id
      AND id <> p_ticket_id
      AND (position, created_at, id) > (v_below.position, v_below.created_at, v_below.id)
    ORDER BY position ASC, created_at ASC, id ASC
    LIMIT 1;
  END IF;

  IF v_above.id IS NULL THEN
    -- Default move or explicit top slot: place at the top of the column.
    SELECT COALESCE(MAX(position) + 1024, 0)
    INTO v_position
    FROM public.dev_board_tickets
    WHERE user_id = v_user_id
      AND project_id = v_previous.project_id
      AND column_id = p_column_id
      AND id <> p_ticket_id;
  ELSIF v_below.id IS NULL THEN
    v_position := v_above.position - 1024;
  ELSIF v_above.position - v_below.position > 1 THEN
    v_position := v_below.position + ((v_above.position - v_below.position) / 2);
  ELSE
    v_needs_rebalance := true;
  END IF;

  IF v_needs_rebalance THEN
    PERFORM 1
    FROM public.dev_board_tickets
    WHERE user_id = v_user_id
      AND project_id = v_previous.project_id
      AND column_id = p_column_id
      AND id <> p_ticket_id
    ORDER BY id
    FOR UPDATE;

    WITH ordered AS (
      SELECT
        id,
        ROW_NUMBER() OVER (ORDER BY position DESC, created_at DESC, id DESC) AS rn,
        COUNT(*) OVER () AS total
      FROM public.dev_board_tickets
      WHERE user_id = v_user_id
        AND project_id = v_previous.project_id
        AND column_id = p_column_id
        AND id <> p_ticket_id
    )
    UPDATE public.dev_board_tickets t
    SET position = (ordered.total - ordered.rn) * 2048
    FROM ordered
    WHERE t.id = ordered.id;

    SELECT * INTO v_above
    FROM public.dev_board_tickets
    WHERE id = v_above.id;

    SELECT * INTO v_below
    FROM public.dev_board_tickets
    WHERE id = v_below.id;

    IF v_above.position > v_below.position THEN
      v_position := v_below.position + ((v_above.position - v_below.position) / 2);
    ELSE
      v_position := v_above.position - 1024;
    END IF;
  END IF;

  IF v_same_column THEN
    UPDATE public.dev_board_tickets
    SET
      position = v_position,
      branch = CASE WHEN p_branch IS NULL THEN branch ELSE NULLIF(p_branch, '') END,
      pr_url = CASE WHEN p_pr_url IS NULL THEN pr_url ELSE NULLIF(p_pr_url, '') END
    WHERE id = p_ticket_id
    RETURNING * INTO v_ticket;

    RETURN v_ticket;
  END IF;

  v_timer_active := p_column_id IN ('in_progress', 'validation');

  IF v_previous.timer_started_at IS NOT NULL AND NOT v_timer_active THEN
    v_duration := GREATEST(0, floor(extract(epoch FROM (v_now - v_previous.timer_started_at)) * 1000)::BIGINT);
    INSERT INTO public.dev_board_time_entries (
      user_id, ticket_id, started_at, ended_at, duration_ms
    ) VALUES (
      v_user_id, p_ticket_id, v_previous.timer_started_at, v_now, v_duration
    );
  END IF;

  UPDATE public.dev_board_tickets
  SET
    column_id = p_column_id,
    position = v_position,
    timer_started_at = CASE
      WHEN v_timer_active AND v_previous.timer_started_at IS NULL THEN v_now
      WHEN NOT v_timer_active THEN NULL
      ELSE v_previous.timer_started_at
    END,
    total_elapsed_ms = v_previous.total_elapsed_ms + v_duration,
    is_paused = false,
    last_moved_at = v_now,
    branch = CASE WHEN p_branch IS NULL THEN branch ELSE NULLIF(p_branch, '') END,
    pr_url = CASE WHEN p_pr_url IS NULL THEN pr_url ELSE NULLIF(p_pr_url, '') END
  WHERE id = p_ticket_id
  RETURNING * INTO v_ticket;

  v_event_type := CASE
    WHEN p_column_id = 'done' THEN 'completed'
    WHEN v_timer_active AND v_previous.timer_started_at IS NULL THEN 'started'
    ELSE 'moved'
  END;

  INSERT INTO public.dev_board_events (
    user_id, ticket_id, event_type, from_column, to_column, occurred_at
  ) VALUES (
    v_user_id, p_ticket_id, v_event_type, v_previous.column_id, p_column_id, v_now
  );

  RETURN v_ticket;
END;
$$;

REVOKE ALL ON FUNCTION public.move_dev_board_ticket(UUID, TEXT, TEXT, TEXT, UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.move_dev_board_ticket(UUID, TEXT, TEXT, TEXT, UUID, UUID) TO authenticated;
