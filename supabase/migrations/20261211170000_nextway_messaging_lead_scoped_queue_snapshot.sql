-- Restrict queue snapshots to the selected Lead before data leaves PostgreSQL.
-- The old workspace-wide overload is removed so clients must supply a Lead ID.
DROP FUNCTION public.nextway_messaging_queue_snapshot(uuid);
DROP FUNCTION nextway_private.queue_snapshot(uuid);

CREATE FUNCTION nextway_private.queue_snapshot(p_workspace_id uuid, p_lead_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_jobs jsonb;
  v_sequences jsonb;
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF p_workspace_id IS NULL OR p_lead_id IS NULL THEN
    RAISE EXCEPTION 'workspace_and_lead_required';
  END IF;
  IF NOT public.nextway_has_workspace_access(
    p_workspace_id, ARRAY['workspace_owner','workspace_admin','workspace_manager','workspace_member','workspace_viewer']::text[]
  ) THEN RAISE EXCEPTION 'workspace_permission_denied'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.nextway_leads
    WHERE id = p_lead_id AND workspace_id = p_workspace_id
  ) THEN RAISE EXCEPTION 'lead_not_found_in_workspace'; END IF;

  SELECT coalesce(
    pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'id', j.id, 'lead_id', j.lead_id, 'sequence_id', j.sequence_id,
      'step', j.step, 'channel', j.channel, 'body', j.body,
      'scheduled_at', j.scheduled_at, 'status', j.status,
      'attempt_count', j.attempt_count, 'created_at', j.created_at
    ) ORDER BY j.scheduled_at ASC), '[]'::jsonb
  ) INTO v_jobs
  FROM (
    SELECT * FROM public.nextway_messaging_jobs
    WHERE workspace_id = p_workspace_id AND lead_id = p_lead_id
    ORDER BY scheduled_at ASC LIMIT 100
  ) j;

  SELECT coalesce(
    pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'id', s.id, 'lead_id', s.lead_id, 'conversation_id', s.conversation_id,
      'sequence_key', s.sequence_key, 'status', s.status,
      'created_at', s.created_at, 'updated_at', s.updated_at
    ) ORDER BY s.created_at DESC), '[]'::jsonb
  ) INTO v_sequences
  FROM (
    SELECT * FROM public.nextway_messaging_sequences
    WHERE workspace_id = p_workspace_id AND lead_id = p_lead_id
    ORDER BY created_at DESC LIMIT 100
  ) s;

  RETURN pg_catalog.jsonb_build_object(
    'workspace_id', p_workspace_id, 'lead_id', p_lead_id,
    'jobs', v_jobs, 'sequences', v_sequences,
    'provider_dispatch_enabled', false
  );
END;
$function$;

REVOKE ALL ON FUNCTION nextway_private.queue_snapshot(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION nextway_private.queue_snapshot(uuid, uuid) TO authenticated;

CREATE FUNCTION public.nextway_messaging_queue_snapshot(
  p_workspace_id uuid, p_lead_id uuid
) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT nextway_private.queue_snapshot(p_workspace_id, p_lead_id); $$;

REVOKE ALL ON FUNCTION public.nextway_messaging_queue_snapshot(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nextway_messaging_queue_snapshot(uuid, uuid) TO authenticated;

COMMENT ON FUNCTION public.nextway_messaging_queue_snapshot(uuid, uuid) IS
  'Returns a minimized queue snapshot for one Lead only; cross-Lead rows are excluded in PostgreSQL. No dispatch.';
