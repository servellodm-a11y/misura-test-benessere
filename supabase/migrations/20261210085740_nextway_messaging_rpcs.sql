-- NEXTWAY messaging RPC layer.
-- Transactional, workspace-scoped persistence only. Provider dispatch remains disabled.
-- Public RPC wrappers are SECURITY INVOKER. Privileged table writes are isolated
-- in a non-exposed schema and every helper revalidates auth.uid() and workspace access.

-- A sequence key is unique per Lead/workspace; each sequence has at most one job per step.
ALTER TABLE public.nextway_messaging_sequences
  ADD CONSTRAINT nextway_messaging_sequences_workspace_lead_key
  UNIQUE (workspace_id, lead_id, sequence_key);

ALTER TABLE public.nextway_messaging_jobs
  ADD CONSTRAINT nextway_messaging_jobs_workspace_sequence_step_key
  UNIQUE (workspace_id, sequence_id, step);

CREATE SCHEMA IF NOT EXISTS nextway_private;
REVOKE ALL ON SCHEMA nextway_private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA nextway_private TO authenticated;

CREATE OR REPLACE FUNCTION nextway_private.save_authorization(p_authorization jsonb, p_dispatch_enabled boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_workspace uuid;
  v_lead uuid;
  v_channels text[];
  v_id uuid;
  v_valid_until timestamptz;
BEGIN
  IF p_dispatch_enabled IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'provider_dispatch_disabled';
  END IF;
  IF v_actor IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF pg_catalog.jsonb_typeof(p_authorization) <> 'object' THEN
    RAISE EXCEPTION 'authorization_payload_invalid';
  END IF;

  v_workspace := (p_authorization ->> 'workspace_id')::uuid;
  v_lead := (p_authorization ->> 'lead_id')::uuid;
  IF v_workspace IS NULL OR v_lead IS NULL THEN RAISE EXCEPTION 'workspace_and_lead_required'; END IF;

  IF NOT public.nextway_has_workspace_access(
    v_workspace, ARRAY['workspace_owner','workspace_admin','workspace_manager']::text[]
  ) THEN RAISE EXCEPTION 'workspace_permission_denied'; END IF;

  IF pg_catalog.btrim(coalesce(p_authorization ->> 'purpose','')) <> 'direct_marketing' THEN
    RAISE EXCEPTION 'authorization_purpose_invalid';
  END IF;
  IF pg_catalog.btrim(coalesce(p_authorization ->> 'legal_basis','')) = ''
     OR pg_catalog.btrim(coalesce(p_authorization ->> 'evidence_ref','')) = '' THEN
    RAISE EXCEPTION 'authorization_evidence_required';
  END IF;
  IF p_authorization ->> 'status' IS DISTINCT FROM 'approved' OR p_authorization ? 'revoked_at' THEN
    RAISE EXCEPTION 'authorization_not_approved';
  END IF;
  IF pg_catalog.jsonb_typeof(p_authorization -> 'channels') <> 'array' THEN
    RAISE EXCEPTION 'authorization_channels_required';
  END IF;

  SELECT pg_catalog.array_agg(DISTINCT value)
    INTO v_channels
  FROM pg_catalog.jsonb_array_elements_text(p_authorization -> 'channels') AS x(value)
  WHERE value IN ('email','whatsapp','facebook_messenger','instagram_direct','linkedin','sms','manual');

  IF v_channels IS NULL
     OR pg_catalog.cardinality(v_channels) = 0
     OR pg_catalog.cardinality(v_channels) <> (
       SELECT pg_catalog.count(*)::integer
       FROM pg_catalog.jsonb_array_elements_text(p_authorization -> 'channels')
     ) THEN
    RAISE EXCEPTION 'authorization_channel_unsupported';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.nextway_leads l
    WHERE l.id = v_lead AND l.workspace_id = v_workspace
      AND l.archived_at IS NULL
  ) THEN RAISE EXCEPTION 'lead_not_available_in_workspace'; END IF;

  IF nullif(p_authorization ->> 'valid_until','') IS NOT NULL THEN
    v_valid_until := (p_authorization ->> 'valid_until')::timestamptz;
    IF v_valid_until <= pg_catalog.now() THEN RAISE EXCEPTION 'authorization_already_expired'; END IF;
  END IF;

  INSERT INTO public.nextway_messaging_authorizations (
    workspace_id, lead_id, owner_profile_id, purpose, legal_basis, channels,
    evidence_ref, status, reviewed_at, reviewed_by, valid_until
  ) VALUES (
    v_workspace, v_lead, v_actor, 'direct_marketing',
    pg_catalog.btrim(p_authorization ->> 'legal_basis'), v_channels,
    pg_catalog.btrim(p_authorization ->> 'evidence_ref'), 'approved',
    pg_catalog.now(), v_actor, v_valid_until
  ) RETURNING id INTO v_id;

  INSERT INTO public.nextway_messaging_audit (
    workspace_id, lead_id, actor_id, action, entity_type, entity_id, reason
  ) VALUES (
    v_workspace, v_lead, v_actor, 'authorization_saved',
    'messaging_authorization', v_id, 'Human authorization recorded'
  );

  RETURN pg_catalog.jsonb_build_object(
    'authorization_id', v_id, 'workspace_id', v_workspace,
    'lead_id', v_lead, 'status', 'approved', 'reviewed_by', v_actor
  );
END;
$function$;

CREATE OR REPLACE FUNCTION nextway_private.revoke_authorization(
  p_workspace_id uuid, p_authorization_id uuid, p_reason text, p_dispatch_enabled boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_lead uuid;
  v_status text;
  v_jobs integer := 0;
  v_sequences integer := 0;
BEGIN
  IF p_dispatch_enabled IS DISTINCT FROM false THEN RAISE EXCEPTION 'provider_dispatch_disabled'; END IF;
  IF v_actor IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF pg_catalog.btrim(coalesce(p_reason,'')) = '' THEN RAISE EXCEPTION 'revocation_reason_required'; END IF;
  IF NOT public.nextway_has_workspace_access(
    p_workspace_id, ARRAY['workspace_owner','workspace_admin','workspace_manager']::text[]
  ) THEN RAISE EXCEPTION 'workspace_permission_denied'; END IF;

  SELECT a.lead_id, a.status INTO v_lead, v_status
  FROM public.nextway_messaging_authorizations a
  WHERE a.id = p_authorization_id AND a.workspace_id = p_workspace_id
  FOR UPDATE;

  IF v_lead IS NULL THEN RAISE EXCEPTION 'authorization_not_found'; END IF;
  IF v_status <> 'approved' THEN RAISE EXCEPTION 'authorization_not_active'; END IF;

  UPDATE public.nextway_messaging_authorizations
  SET status = 'revoked', revoked_at = pg_catalog.now(),
      revoked_by = v_actor, revocation_reason = pg_catalog.btrim(p_reason)
  WHERE id = p_authorization_id AND workspace_id = p_workspace_id;

  -- Revoke only the sequences created under this authorization. Other independently
  -- authorized channels for the same Lead must remain scheduled.
  UPDATE public.nextway_messaging_jobs j
  SET status = 'suppressed', updated_at = pg_catalog.now()
  WHERE j.workspace_id = p_workspace_id AND j.lead_id = v_lead
    AND j.status IN ('scheduled','paused')
    AND EXISTS (
      SELECT 1 FROM public.nextway_messaging_sequences s
      WHERE s.workspace_id = j.workspace_id
        AND s.id = j.sequence_id
        AND s.authorization_id = p_authorization_id
    );
  GET DIAGNOSTICS v_jobs = ROW_COUNT;

  UPDATE public.nextway_messaging_sequences
  SET status = 'suppressed', updated_at = pg_catalog.now()
  WHERE workspace_id = p_workspace_id AND lead_id = v_lead
    AND authorization_id = p_authorization_id
    AND status IN ('draft','scheduled','paused');
  GET DIAGNOSTICS v_sequences = ROW_COUNT;

  INSERT INTO public.nextway_messaging_audit (
    workspace_id, lead_id, actor_id, action, entity_type, entity_id, reason
  ) VALUES (
    p_workspace_id, v_lead, v_actor, 'authorization_revoked',
    'messaging_authorization', p_authorization_id, pg_catalog.btrim(p_reason)
  );

  RETURN pg_catalog.jsonb_build_object(
    'authorization_id', p_authorization_id, 'status', 'revoked',
    'suppressed_jobs', v_jobs, 'suppressed_sequences', v_sequences
  );
END;
$function$;

CREATE OR REPLACE FUNCTION nextway_private.enqueue_sequence(p_sequence jsonb, p_dispatch_enabled boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_workspace uuid;
  v_lead uuid;
  v_sequence_key text;
  v_conversation uuid;
  v_sequence_id uuid;
  v_authorization_id uuid;
  v_channel text;
  v_job jsonb;
  v_approval jsonb;
  v_step integer;
  v_count integer := 0;
  v_inserted integer := 0;
  v_body text;
  v_idempotency text;
  v_scheduled timestamptz;
  v_approved_at timestamptz;
  v_job_channel text;
  v_first_channel text;
  v_seen_steps integer[] := ARRAY[]::integer[];
  v_seen_idempotency_keys text[] := ARRAY[]::text[];
BEGIN
  IF p_dispatch_enabled IS DISTINCT FROM false THEN RAISE EXCEPTION 'provider_dispatch_disabled'; END IF;
  IF v_actor IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF pg_catalog.jsonb_typeof(p_sequence) <> 'object'
     OR pg_catalog.jsonb_typeof(p_sequence -> 'jobs') <> 'array' THEN
    RAISE EXCEPTION 'sequence_payload_invalid';
  END IF;

  v_workspace := (p_sequence ->> 'workspace_id')::uuid;
  v_lead := (p_sequence ->> 'lead_id')::uuid;
  v_sequence_key := pg_catalog.btrim(coalesce(p_sequence ->> 'sequence_key',''));
  IF v_workspace IS NULL OR v_lead IS NULL OR v_sequence_key = '' THEN
    RAISE EXCEPTION 'sequence_identity_required';
  END IF;
  IF NOT public.nextway_has_workspace_access(
    v_workspace, ARRAY['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
  ) THEN RAISE EXCEPTION 'workspace_permission_denied'; END IF;

  v_count := pg_catalog.jsonb_array_length(p_sequence -> 'jobs');
  IF v_count < 1 OR v_count > 5 THEN RAISE EXCEPTION 'sequence_job_count_invalid'; END IF;

  IF nullif(p_sequence ->> 'conversation_id','') IS NOT NULL THEN
    v_conversation := (p_sequence ->> 'conversation_id')::uuid;
  END IF;

  PERFORM 1
  FROM public.nextway_leads l
  WHERE l.id = v_lead AND l.workspace_id = v_workspace
    AND l.archived_at IS NULL
    AND l.identity_check = 'confirmed'
    AND l.verified_at IS NOT NULL
    AND l.manual_reviewed_at IS NOT NULL
    AND l.manual_reviewed_by IS NOT NULL
    AND l.category IN ('potential_partner','final_customer','wellness_professional')
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'lead_not_eligible_for_messaging'; END IF;

  IF v_conversation IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.nextway_setter_conversations c
    WHERE c.id = v_conversation AND c.workspace_id = v_workspace
      AND c.lead_id = v_lead AND c.status NOT IN ('closed','archived')
  ) THEN RAISE EXCEPTION 'conversation_not_available_in_workspace'; END IF;

  -- The Lead row is locked above, so retries for the same Lead serialize here.
  -- Return a controlled duplicate result instead of raising a unique-constraint error.
  IF EXISTS (
    SELECT 1 FROM public.nextway_messaging_sequences s
    WHERE s.workspace_id = v_workspace AND s.lead_id = v_lead
      AND s.sequence_key = v_sequence_key
  ) THEN
    RETURN pg_catalog.jsonb_build_object(
      'accepted', false, 'status', 'duplicate',
      'workspace_id', v_workspace, 'lead_id', v_lead,
      'sequence_key', v_sequence_key, 'jobs_created', 0,
      'provider_dispatch_enabled', false
    );
  END IF;
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.jsonb_array_elements(p_sequence -> 'jobs') AS requested(value)
    JOIN public.nextway_messaging_jobs existing
      ON existing.workspace_id = v_workspace
     AND existing.idempotency_key = requested.value ->> 'idempotency_key'
  ) THEN
    RETURN pg_catalog.jsonb_build_object(
      'accepted', false, 'status', 'duplicate',
      'workspace_id', v_workspace, 'lead_id', v_lead,
      'sequence_key', v_sequence_key, 'jobs_created', 0,
      'provider_dispatch_enabled', false
    );
  END IF;

  -- Validate every job before writing any row. The entire function is one transaction.
  FOR v_job IN SELECT value FROM pg_catalog.jsonb_array_elements(p_sequence -> 'jobs') AS j(value)
  LOOP
    v_step := (v_job ->> 'sequence_step')::integer;
    v_body := pg_catalog.btrim(coalesce(v_job ->> 'body',''));
    v_job_channel := v_job ->> 'channel';
    v_idempotency := pg_catalog.btrim(coalesce(v_job ->> 'idempotency_key',''));
    v_scheduled := (v_job ->> 'scheduled_at')::timestamptz;
    v_approval := v_job -> 'approval';

    IF v_step IS NULL OR v_step < 1 OR v_step > 5
       OR v_body = '' OR v_idempotency = '' OR v_scheduled IS NULL
       OR v_job_channel IS NULL
       OR v_job_channel NOT IN ('email','whatsapp','facebook_messenger','instagram_direct','linkedin','sms','manual')
       OR (v_job ->> 'provider_dispatch_enabled') IS DISTINCT FROM 'false' THEN
      RAISE EXCEPTION 'sequence_job_invalid';
    END IF;
    IF v_step = ANY(v_seen_steps) THEN
      RAISE EXCEPTION 'sequence_duplicate_step';
    END IF;
    v_seen_steps := pg_catalog.array_append(v_seen_steps, v_step);
    IF v_idempotency = ANY(v_seen_idempotency_keys) THEN
      RAISE EXCEPTION 'sequence_duplicate_idempotency_key';
    END IF;
    v_seen_idempotency_keys := pg_catalog.array_append(v_seen_idempotency_keys, v_idempotency);
    IF v_first_channel IS NULL THEN
      v_first_channel := v_job_channel;
    ELSIF v_job_channel IS DISTINCT FROM v_first_channel THEN
      RAISE EXCEPTION 'sequence_channel_mismatch';
    END IF;
    IF pg_catalog.jsonb_typeof(v_approval) <> 'object'
       OR v_approval ->> 'approved' <> 'true'
       OR v_approval ->> 'approved_by' <> v_actor::text
       OR nullif(v_approval ->> 'approved_at','') IS NULL THEN
      RAISE EXCEPTION 'human_approval_required';
    END IF;
    v_approved_at := (v_approval ->> 'approved_at')::timestamptz;
    IF v_approved_at > pg_catalog.now() OR v_scheduled < pg_catalog.now() THEN
      RAISE EXCEPTION 'approval_or_schedule_time_invalid';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.nextway_messaging_authorizations a
      WHERE a.workspace_id = v_workspace AND a.lead_id = v_lead
        AND a.status = 'approved' AND a.purpose = 'direct_marketing'
        AND a.channels @> ARRAY[v_job_channel]::text[]
        AND (a.valid_until IS NULL OR a.valid_until > pg_catalog.now())
    ) THEN RAISE EXCEPTION 'active_channel_authorization_required'; END IF;
  END LOOP;

  -- Serialize enqueue against consent revocation. FOR SHARE conflicts with the
  -- revocation UPDATE lock and remains held until this transaction commits.
  SELECT a.id INTO v_authorization_id
  FROM public.nextway_messaging_authorizations a
  WHERE a.workspace_id = v_workspace AND a.lead_id = v_lead
    AND a.status = 'approved' AND a.purpose = 'direct_marketing'
    AND a.channels @> ARRAY[v_first_channel]::text[]
    AND (a.valid_until IS NULL OR a.valid_until > pg_catalog.now())
  ORDER BY a.created_at DESC
  LIMIT 1
  FOR SHARE;

  IF v_authorization_id IS NULL THEN RAISE EXCEPTION 'active_authorization_not_found'; END IF;

  INSERT INTO public.nextway_messaging_sequences (
    workspace_id, lead_id, conversation_id, authorization_id,
    sequence_key, status, created_by
  ) VALUES (
    v_workspace, v_lead, v_conversation, v_authorization_id,
    v_sequence_key, 'scheduled', v_actor
  )
  RETURNING id INTO v_sequence_id;

  FOR v_job IN SELECT value FROM pg_catalog.jsonb_array_elements(p_sequence -> 'jobs') AS j(value)
  LOOP
    v_step := (v_job ->> 'sequence_step')::integer - 1;
    v_body := pg_catalog.btrim(v_job ->> 'body');
    v_idempotency := pg_catalog.btrim(v_job ->> 'idempotency_key');
    v_scheduled := (v_job ->> 'scheduled_at')::timestamptz;
    v_approval := v_job -> 'approval';
    v_approved_at := (v_approval ->> 'approved_at')::timestamptz;
    INSERT INTO public.nextway_messaging_jobs (
      workspace_id, lead_id, sequence_id, step, channel, body, body_hash,
      approved_by, approved_at, idempotency_key, scheduled_at, status
    ) VALUES (
      v_workspace, v_lead, v_sequence_id, v_step, v_job ->> 'channel',
      v_body, pg_catalog.md5(v_body), v_actor, v_approved_at,
      v_idempotency, v_scheduled, 'scheduled'
    );
    v_inserted := v_inserted + 1;
  END LOOP;

  INSERT INTO public.nextway_messaging_audit (
    workspace_id, lead_id, actor_id, action, entity_type, entity_id, reason
  ) VALUES (
    v_workspace, v_lead, v_actor, 'sequence_enqueued',
    'messaging_sequence', v_sequence_id, 'Human-approved sequence stored; dispatch disabled'
  );

  RETURN pg_catalog.jsonb_build_object(
    'sequence_id', v_sequence_id, 'authorization_id', v_authorization_id,
    'workspace_id', v_workspace, 'lead_id', v_lead,
    'status', 'scheduled', 'jobs_created', v_inserted,
    'provider_dispatch_enabled', false
  );
END;
$function$;

CREATE OR REPLACE FUNCTION nextway_private.record_inbound_event(p_event jsonb, p_dispatch_enabled boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_workspace uuid;
  v_lead uuid;
  v_provider text;
  v_event_key text;
  v_event_type text;
  v_event_id uuid;
  v_inserted integer := 0;
  v_jobs integer := 0;
  v_sequences integer := 0;
  v_authorizations integer := 0;
  v_occurred timestamptz;
BEGIN
  IF p_dispatch_enabled IS DISTINCT FROM false THEN RAISE EXCEPTION 'provider_dispatch_disabled'; END IF;
  IF v_actor IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF pg_catalog.jsonb_typeof(p_event) <> 'object' THEN RAISE EXCEPTION 'event_payload_invalid'; END IF;

  v_workspace := (p_event ->> 'workspace_id')::uuid;
  v_lead := (p_event ->> 'lead_id')::uuid;
  v_provider := pg_catalog.btrim(coalesce(p_event ->> 'provider',''));
  v_event_key := pg_catalog.btrim(coalesce(p_event ->> 'provider_event_key',''));
  v_event_type := p_event ->> 'event_type';
  v_occurred := (p_event ->> 'occurred_at')::timestamptz;

  -- Until a signed provider webhook exists, accept only events explicitly entered by a workspace user.
  IF v_provider <> 'manual' THEN RAISE EXCEPTION 'unverified_provider_event_source'; END IF;
  IF v_event_key = '' OR v_event_type IS NULL
     OR v_event_type NOT IN ('reply','opt_out','negative','appointment','bounce','delivery_failure')
     OR v_occurred IS NULL THEN RAISE EXCEPTION 'event_fields_invalid'; END IF;
  IF NOT public.nextway_has_workspace_access(
    v_workspace, ARRAY['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
  ) THEN RAISE EXCEPTION 'workspace_permission_denied'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.nextway_leads l
    WHERE l.id = v_lead AND l.workspace_id = v_workspace
      AND (l.owner_profile_id = v_actor OR public.nextway_has_workspace_access(
        v_workspace, ARRAY['workspace_owner','workspace_admin','workspace_manager']::text[]
      ))
  ) THEN RAISE EXCEPTION 'lead_not_available_in_workspace'; END IF;

  INSERT INTO public.nextway_messaging_events (
    workspace_id, lead_id, provider, provider_event_key, event_type,
    occurred_at, normalized_payload
  ) VALUES (
    v_workspace, v_lead, 'manual', v_event_key, v_event_type,
    v_occurred, pg_catalog.jsonb_build_object('capture_mode','manual')
  )
  ON CONFLICT (workspace_id, provider, provider_event_key) DO NOTHING
  RETURNING id INTO v_event_id;

  IF v_event_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('accepted', false, 'status', 'duplicate');
  END IF;

  IF v_event_type IN ('reply','opt_out','negative','appointment') THEN
    UPDATE public.nextway_messaging_jobs
    SET status = 'suppressed', updated_at = pg_catalog.now()
    WHERE workspace_id = v_workspace AND lead_id = v_lead
      AND status IN ('scheduled','paused');
    GET DIAGNOSTICS v_jobs = ROW_COUNT;

    UPDATE public.nextway_messaging_sequences
    SET status = 'suppressed', updated_at = pg_catalog.now()
    WHERE workspace_id = v_workspace AND lead_id = v_lead
      AND status IN ('draft','scheduled','paused');
    GET DIAGNOSTICS v_sequences = ROW_COUNT;
  END IF;

  -- A global opt-out is a durable stop condition, not only a queue cleanup.
  -- Revoke every active direct-marketing authorization for this Lead so no
  -- later enqueue can restart contact through another channel.
  IF v_event_type = 'opt_out' THEN
    UPDATE public.nextway_messaging_authorizations
    SET status = 'revoked',
        revoked_at = pg_catalog.now(),
        revoked_by = v_actor,
        revocation_reason = 'Manual opt-out event: ' || v_event_key
    WHERE workspace_id = v_workspace AND lead_id = v_lead
      AND status = 'approved';
    GET DIAGNOSTICS v_authorizations = ROW_COUNT;
  END IF;

  INSERT INTO public.nextway_messaging_audit (
    workspace_id, lead_id, actor_id, action, entity_type, entity_id, reason
  ) VALUES (
    v_workspace, v_lead, v_actor, 'inbound_event_recorded',
    'messaging_event', v_event_id, v_event_type
  );

  RETURN pg_catalog.jsonb_build_object(
    'accepted', true, 'status', 'recorded', 'event_id', v_event_id,
    'suppressed_jobs', v_jobs, 'suppressed_sequences', v_sequences,
    'revoked_authorizations', v_authorizations
  );
END;
$function$;

CREATE OR REPLACE FUNCTION nextway_private.queue_snapshot(p_workspace_id uuid)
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
  IF NOT public.nextway_has_workspace_access(
    p_workspace_id, ARRAY['workspace_owner','workspace_admin','workspace_manager','workspace_member','workspace_viewer']::text[]
  ) THEN RAISE EXCEPTION 'workspace_permission_denied'; END IF;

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
    WHERE workspace_id = p_workspace_id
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
    WHERE workspace_id = p_workspace_id
    ORDER BY created_at DESC LIMIT 100
  ) s;

  RETURN pg_catalog.jsonb_build_object(
    'workspace_id', p_workspace_id, 'jobs', v_jobs, 'sequences', v_sequences,
    'provider_dispatch_enabled', false
  );
END;
$function$;

-- Internal helpers live outside the exposed API schemas. Their bodies independently
-- check auth.uid() and workspace membership before any privileged write/read.
REVOKE ALL ON FUNCTION nextway_private.save_authorization(jsonb, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION nextway_private.revoke_authorization(uuid, uuid, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION nextway_private.enqueue_sequence(jsonb, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION nextway_private.record_inbound_event(jsonb, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION nextway_private.queue_snapshot(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION nextway_private.save_authorization(jsonb, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION nextway_private.revoke_authorization(uuid, uuid, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION nextway_private.enqueue_sequence(jsonb, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION nextway_private.record_inbound_event(jsonb, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION nextway_private.queue_snapshot(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.nextway_messaging_save_authorization(
  p_authorization jsonb, p_dispatch_enabled boolean DEFAULT false
) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT nextway_private.save_authorization(p_authorization, p_dispatch_enabled); $$;

CREATE OR REPLACE FUNCTION public.nextway_messaging_revoke_authorization(
  p_workspace_id uuid, p_authorization_id uuid, p_reason text, p_dispatch_enabled boolean DEFAULT false
) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT nextway_private.revoke_authorization(p_workspace_id, p_authorization_id, p_reason, p_dispatch_enabled); $$;

CREATE OR REPLACE FUNCTION public.nextway_messaging_enqueue_sequence(
  p_sequence jsonb, p_dispatch_enabled boolean DEFAULT false
) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT nextway_private.enqueue_sequence(p_sequence, p_dispatch_enabled); $$;

CREATE OR REPLACE FUNCTION public.nextway_messaging_record_inbound_event(
  p_event jsonb, p_dispatch_enabled boolean DEFAULT false
) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT nextway_private.record_inbound_event(p_event, p_dispatch_enabled); $$;

CREATE OR REPLACE FUNCTION public.nextway_messaging_queue_snapshot(p_workspace_id uuid)
RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT nextway_private.queue_snapshot(p_workspace_id); $$;

REVOKE ALL ON FUNCTION public.nextway_messaging_save_authorization(jsonb, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.nextway_messaging_revoke_authorization(uuid, uuid, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.nextway_messaging_enqueue_sequence(jsonb, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.nextway_messaging_record_inbound_event(jsonb, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.nextway_messaging_queue_snapshot(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nextway_messaging_save_authorization(jsonb, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nextway_messaging_revoke_authorization(uuid, uuid, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nextway_messaging_enqueue_sequence(jsonb, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nextway_messaging_record_inbound_event(jsonb, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nextway_messaging_queue_snapshot(uuid) TO authenticated;

COMMENT ON FUNCTION public.nextway_messaging_save_authorization(jsonb, boolean) IS
  'Records a human-confirmed direct-marketing authorization. No dispatch.';
COMMENT ON FUNCTION public.nextway_messaging_revoke_authorization(uuid, uuid, text, boolean) IS
  'Revokes authorization and suppresses pending messaging jobs atomically. No dispatch.';
COMMENT ON FUNCTION public.nextway_messaging_enqueue_sequence(jsonb, boolean) IS
  'Atomically persists only human-approved, authorized message drafts. No dispatch.';
COMMENT ON FUNCTION public.nextway_messaging_record_inbound_event(jsonb, boolean) IS
  'Records manually captured inbound events and suppresses pending follow-ups when required. Provider webhooks are not enabled.';
COMMENT ON FUNCTION public.nextway_messaging_queue_snapshot(uuid) IS
  'Returns a workspace-scoped, minimized read-only messaging queue snapshot. No dispatch.';
