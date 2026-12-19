\set ON_ERROR_STOP on
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
SELECT set_config('test.workspace_id','20000000-0000-4000-8000-000000000001',false);
SELECT set_config('test.workspace_role','workspace_owner',false);

DO $test$
DECLARE
  v_actor uuid := '10000000-0000-4000-8000-000000000001';
  v_workspace uuid := '20000000-0000-4000-8000-000000000001';
  v_lead uuid := '30000000-0000-4000-8000-000000000001';
  v_auth_email uuid;
  v_auth_sms uuid;
  v_result jsonb;
  v_payload jsonb;
  v_count integer;
  v_failed boolean;
BEGIN
  -- Save two independent channel authorizations. Reviewer identity is server-derived.
  v_result := public.nextway_messaging_save_authorization(jsonb_build_object(
    'workspace_id',v_workspace,'lead_id',v_lead,'purpose','direct_marketing',
    'legal_basis','documented_permission','evidence_ref','fixture:email',
    'channels',jsonb_build_array('email'),'status','approved',
    'reviewed_by','10000000-0000-4000-8000-000000000002'
  ),false);
  v_auth_email := (v_result->>'authorization_id')::uuid;
  IF (v_result->>'reviewed_by')::uuid <> v_actor THEN RAISE EXCEPTION 'reviewer_not_server_derived'; END IF;

  v_result := public.nextway_messaging_save_authorization(jsonb_build_object(
    'workspace_id',v_workspace,'lead_id',v_lead,'purpose','direct_marketing',
    'legal_basis','documented_permission','evidence_ref','fixture:sms',
    'channels',jsonb_build_array('sms'),'status','approved'
  ),false);
  v_auth_sms := (v_result->>'authorization_id')::uuid;

  -- Seed a second Lead in the same workspace to prove the queue RPC never leaks its rows.
  v_result := public.nextway_messaging_save_authorization(jsonb_build_object(
    'workspace_id',v_workspace,'lead_id','30000000-0000-4000-8000-000000000003',
    'purpose','direct_marketing','legal_basis','documented_permission',
    'evidence_ref','fixture:other-lead','channels',jsonb_build_array('email'),'status','approved'
  ),false);
  v_payload := jsonb_build_object(
    'workspace_id',v_workspace,'lead_id','30000000-0000-4000-8000-000000000003',
    'sequence_key','other-lead-sequence',
    'jobs',jsonb_build_array(jsonb_build_object(
      'sequence_step',1,'body','Other Lead fixture','channel','email',
      'idempotency_key','other-lead-job','scheduled_at',to_jsonb(now()+interval '10 minutes'),
      'provider_dispatch_enabled',false,
      'approval',jsonb_build_object('approved',true,'approved_by',v_actor,'approved_at',to_jsonb(now()))
    ))
  );
  v_result := public.nextway_messaging_enqueue_sequence(v_payload,false);
  IF v_result->>'status' <> 'scheduled' THEN RAISE EXCEPTION 'other_lead_fixture_enqueue_failed'; END IF;

  -- Persist an approved email sequence and verify atomic job creation.
  v_payload := jsonb_build_object(
    'workspace_id',v_workspace,'lead_id',v_lead,'sequence_key','email-sequence-1',
    'conversation_id','40000000-0000-4000-8000-000000000001',
    'jobs',jsonb_build_array(jsonb_build_object(
      'sequence_step',1,'body','Approved fixture message','channel','email',
      'idempotency_key','fixture-email-1','scheduled_at',to_jsonb(now()+interval '10 minutes'),
      'provider_dispatch_enabled',false,
      'approval',jsonb_build_object('approved',true,'approved_by',v_actor,'approved_at',to_jsonb(now()))
    ))
  );
  v_result := public.nextway_messaging_enqueue_sequence(v_payload,false);
  IF v_result->>'status' <> 'scheduled' OR (v_result->>'jobs_created')::integer <> 1
     OR (v_result->>'provider_dispatch_enabled')::boolean IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'enqueue_success_contract_failed: %',v_result;
  END IF;

  -- Idempotent retry must not create another sequence/job.
  v_result := public.nextway_messaging_enqueue_sequence(v_payload,false);
  IF v_result->>'status' <> 'duplicate' OR (v_result->>'jobs_created')::integer <> 0 THEN
    RAISE EXCEPTION 'sequence_idempotency_failed: %',v_result;
  END IF;

  -- A second channel remains independent when the first authorization is revoked.
  v_payload := jsonb_set(v_payload,'{sequence_key}','"sms-sequence-1"');
  v_payload := jsonb_set(v_payload,'{jobs,0,channel}','"sms"');
  v_payload := jsonb_set(v_payload,'{jobs,0,idempotency_key}','"fixture-sms-1"');
  v_result := public.nextway_messaging_enqueue_sequence(v_payload,false);
  IF v_result->>'status' <> 'scheduled' THEN RAISE EXCEPTION 'sms_enqueue_failed'; END IF;

  -- Both arrays must contain only the selected Lead, despite another Lead having queued work.
  v_result := public.nextway_messaging_queue_snapshot(v_workspace,v_lead);
  IF jsonb_array_length(v_result->'jobs') = 0 OR jsonb_array_length(v_result->'sequences') = 0 THEN
    RAISE EXCEPTION 'lead_queue_snapshot_unexpectedly_empty';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_result->'jobs') AS rows(value)
             WHERE value->>'lead_id' <> v_lead::text) THEN
    RAISE EXCEPTION 'queue_snapshot_leaked_other_lead_job';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_result->'sequences') AS rows(value)
             WHERE value->>'lead_id' <> v_lead::text) THEN
    RAISE EXCEPTION 'queue_snapshot_leaked_other_lead_sequence';
  END IF;
  IF v_result->>'lead_id' <> v_lead::text THEN
    RAISE EXCEPTION 'queue_snapshot_lead_scope_missing';
  END IF;

  -- Removed workspace-wide overloads must not remain callable.
  IF to_regprocedure('public.nextway_messaging_queue_snapshot(uuid)') IS NOT NULL
     OR to_regprocedure('nextway_private.queue_snapshot(uuid)') IS NOT NULL THEN
    RAISE EXCEPTION 'workspace_wide_queue_snapshot_overload_still_exists';
  END IF;

  -- A Lead outside the selected workspace must be rejected before queue data is returned.
  v_failed := false;
  BEGIN
    PERFORM public.nextway_messaging_queue_snapshot(
      v_workspace,'30000000-0000-4000-8000-000000000002'
    );
  EXCEPTION WHEN OTHERS THEN
    v_failed := position('lead_not_found_in_workspace' in SQLERRM)>0;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'queue_snapshot_cross_workspace_lead_not_denied'; END IF;

  v_result := public.nextway_messaging_revoke_authorization(
    v_workspace,v_auth_email,'consent withdrawn',false
  );
  SELECT count(*) INTO v_count
  FROM public.nextway_messaging_jobs j
  JOIN public.nextway_messaging_sequences s
    ON s.workspace_id=j.workspace_id AND s.id=j.sequence_id
  WHERE j.workspace_id=v_workspace AND j.lead_id=v_lead
    AND ((s.authorization_id=v_auth_email AND j.status='suppressed')
      OR (s.authorization_id=v_auth_sms AND j.status='scheduled'));
  IF v_count <> 2 THEN RAISE EXCEPTION 'revocation_scope_failed'; END IF;

  -- Dispatch is explicitly rejected.
  v_failed := false;
  BEGIN
    PERFORM public.nextway_messaging_enqueue_sequence(v_payload,true);
  EXCEPTION WHEN OTHERS THEN
    v_failed := position('provider_dispatch_disabled' in SQLERRM)>0;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'dispatch_gate_failed'; END IF;

  -- Workspace boundary: a user in workspace A cannot enqueue in workspace B.
  v_payload := jsonb_set(v_payload,'{workspace_id}',to_jsonb('20000000-0000-4000-8000-000000000002'::text));
  v_payload := jsonb_set(v_payload,'{lead_id}',to_jsonb('30000000-0000-4000-8000-000000000002'::text));
  v_payload := jsonb_set(v_payload,'{sequence_key}','"cross-workspace"');
  v_payload := jsonb_set(v_payload,'{jobs,0,idempotency_key}','"cross-workspace-job"');
  v_failed := false;
  BEGIN
    PERFORM public.nextway_messaging_enqueue_sequence(v_payload,false);
  EXCEPTION WHEN OTHERS THEN
    v_failed := position('workspace_permission_denied' in SQLERRM)>0;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'cross_workspace_enqueue_not_denied'; END IF;

  -- Invalid later step rolls back the entire sequence (no partial rows).
  v_payload := jsonb_build_object(
    'workspace_id',v_workspace,'lead_id',v_lead,'sequence_key','rollback-sequence',
    'jobs',jsonb_build_array(
      jsonb_build_object('sequence_step',1,'body','valid','channel','sms',
        'idempotency_key','rollback-valid','scheduled_at',to_jsonb(now()+interval '10 minutes'),
        'provider_dispatch_enabled',false,
        'approval',jsonb_build_object('approved',true,'approved_by',v_actor,'approved_at',to_jsonb(now()))),
      jsonb_build_object('sequence_step',2,'body','invalid','channel','not-a-channel',
        'idempotency_key','rollback-invalid','scheduled_at',to_jsonb(now()+interval '10 minutes'),
        'provider_dispatch_enabled',false,
        'approval',jsonb_build_object('approved',true,'approved_by',v_actor,'approved_at',to_jsonb(now())))
    )
  );
  v_failed := false;
  BEGIN
    PERFORM public.nextway_messaging_enqueue_sequence(v_payload,false);
  EXCEPTION WHEN OTHERS THEN
    v_failed := position('sequence_job_invalid' in SQLERRM)>0;
  END;
  SELECT count(*) INTO v_count FROM public.nextway_messaging_sequences
  WHERE workspace_id=v_workspace AND sequence_key='rollback-sequence';
  IF NOT v_failed OR v_count<>0 THEN RAISE EXCEPTION 'transaction_rollback_failed'; END IF;

  -- A terminal CRM status suppresses all pending jobs/sequences and blocks new authorization.
  PERFORM public.nextway_messaging_save_authorization(jsonb_build_object(
    'workspace_id',v_workspace,'lead_id','30000000-0000-4000-8000-000000000004',
    'purpose','direct_marketing','legal_basis','documented_permission',
    'evidence_ref','fixture:terminal-status','channels',jsonb_build_array('email'),'status','approved'
  ),false);
  v_payload := jsonb_build_object(
    'workspace_id',v_workspace,'lead_id','30000000-0000-4000-8000-000000000004',
    'sequence_key','terminal-status-sequence',
    'jobs',jsonb_build_array(jsonb_build_object(
      'sequence_step',1,'body','Pending before disqualification','channel','email',
      'idempotency_key','terminal-status-job','scheduled_at',to_jsonb(now()+interval '10 minutes'),
      'provider_dispatch_enabled',false,
      'approval',jsonb_build_object('approved',true,'approved_by',v_actor,'approved_at',to_jsonb(now()))
    ))
  );
  v_result := public.nextway_messaging_enqueue_sequence(v_payload,false);
  IF v_result->>'status' <> 'scheduled' THEN RAISE EXCEPTION 'terminal_status_fixture_enqueue_failed'; END IF;

  RESET ROLE;
  UPDATE public.nextway_leads SET status='Escluso'
  WHERE id='30000000-0000-4000-8000-000000000004';
  SET ROLE authenticated;

  SELECT count(*) INTO v_count FROM public.nextway_messaging_jobs
  WHERE lead_id='30000000-0000-4000-8000-000000000004' AND status='suppressed';
  IF v_count<>1 THEN RAISE EXCEPTION 'terminal_status_did_not_suppress_jobs'; END IF;
  SELECT count(*) INTO v_count FROM public.nextway_messaging_sequences
  WHERE lead_id='30000000-0000-4000-8000-000000000004' AND status='suppressed';
  IF v_count<>1 THEN RAISE EXCEPTION 'terminal_status_did_not_suppress_sequences'; END IF;

  v_failed := false;
  BEGIN
    PERFORM public.nextway_messaging_save_authorization(jsonb_build_object(
      'workspace_id',v_workspace,'lead_id','30000000-0000-4000-8000-000000000004',
      'purpose','direct_marketing','legal_basis','documented_permission',
      'evidence_ref','fixture:must-block','channels',jsonb_build_array('email'),'status','approved'
    ),false);
  EXCEPTION WHEN OTHERS THEN
    v_failed := position('lead_not_eligible_for_messaging' in SQLERRM)>0;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'authorization_allowed_for_excluded_lead'; END IF;

  v_failed := false;
  BEGIN
    v_payload := jsonb_set(v_payload,'{sequence_key}','"terminal-status-retry"');
    v_payload := jsonb_set(v_payload,'{jobs,0,idempotency_key}','"terminal-status-retry-job"');
    PERFORM public.nextway_messaging_enqueue_sequence(v_payload,false);
  EXCEPTION WHEN OTHERS THEN
    v_failed := position('lead_not_eligible_for_messaging' in SQLERRM)>0;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'enqueue_allowed_for_excluded_lead'; END IF;

  -- Archiving a Lead also suppresses its pending queue, without deleting history.
  PERFORM public.nextway_messaging_save_authorization(jsonb_build_object(
    'workspace_id',v_workspace,'lead_id','30000000-0000-4000-8000-000000000005',
    'purpose','direct_marketing','legal_basis','documented_permission',
    'evidence_ref','fixture:archive','channels',jsonb_build_array('sms'),'status','approved'
  ),false);
  v_payload := jsonb_build_object(
    'workspace_id',v_workspace,'lead_id','30000000-0000-4000-8000-000000000005',
    'sequence_key','archived-lead-sequence',
    'jobs',jsonb_build_array(jsonb_build_object(
      'sequence_step',1,'body','Pending before archive','channel','sms',
      'idempotency_key','archived-lead-job','scheduled_at',to_jsonb(now()+interval '10 minutes'),
      'provider_dispatch_enabled',false,
      'approval',jsonb_build_object('approved',true,'approved_by',v_actor,'approved_at',to_jsonb(now()))
    ))
  );
  v_result := public.nextway_messaging_enqueue_sequence(v_payload,false);
  IF v_result->>'status' <> 'scheduled' THEN RAISE EXCEPTION 'archive_fixture_enqueue_failed'; END IF;

  RESET ROLE;
  UPDATE public.nextway_leads SET archived_at=now()
  WHERE id='30000000-0000-4000-8000-000000000005';
  SET ROLE authenticated;

  SELECT count(*) INTO v_count FROM public.nextway_messaging_jobs
  WHERE lead_id='30000000-0000-4000-8000-000000000005' AND status='suppressed';
  IF v_count<>1 THEN RAISE EXCEPTION 'archive_did_not_suppress_jobs'; END IF;

  -- Event keys are unique within a workspace, not globally across workspaces.
  PERFORM public.nextway_messaging_record_inbound_event(jsonb_build_object(
    'workspace_id',v_workspace,'lead_id',v_lead,'provider','manual',
    'provider_event_key','same-key','event_type','bounce','occurred_at',to_jsonb(now())
  ),false);
  PERFORM set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
  PERFORM set_config('test.workspace_id','20000000-0000-4000-8000-000000000002',true);
  PERFORM set_config('test.workspace_role','workspace_owner',true);
  v_result := public.nextway_messaging_record_inbound_event(jsonb_build_object(
    'workspace_id','20000000-0000-4000-8000-000000000002',
    'lead_id','30000000-0000-4000-8000-000000000002','provider','manual',
    'provider_event_key','same-key','event_type','bounce','occurred_at',to_jsonb(now())
  ),false);
  IF v_result->>'status' <> 'recorded' THEN RAISE EXCEPTION 'workspace_event_key_collision'; END IF;

  -- Return to workspace A and verify duplicate suppression there only.
  PERFORM set_config('request.jwt.claim.sub',v_actor::text,true);
  PERFORM set_config('test.workspace_id',v_workspace::text,true);
  PERFORM set_config('test.workspace_role','workspace_owner',true);
  v_result := public.nextway_messaging_record_inbound_event(jsonb_build_object(
    'workspace_id',v_workspace,'lead_id',v_lead,'provider','manual',
    'provider_event_key','same-key','event_type','bounce','occurred_at',to_jsonb(now())
  ),false);
  IF v_result->>'status' <> 'duplicate' THEN RAISE EXCEPTION 'same_workspace_event_not_deduplicated'; END IF;

  -- A manual opt-out suppresses pending follow-ups and durably revokes every active channel.
  v_result := public.nextway_messaging_record_inbound_event(jsonb_build_object(
    'workspace_id',v_workspace,'lead_id',v_lead,'provider','manual',
    'provider_event_key','optout-key','event_type','opt_out','occurred_at',to_jsonb(now())
  ),false);
  IF (v_result->>'revoked_authorizations')::integer <> 1 THEN
    RAISE EXCEPTION 'opt_out_did_not_revoke_active_authorization: %',v_result;
  END IF;
  SELECT count(*) INTO v_count FROM public.nextway_messaging_jobs
  WHERE workspace_id=v_workspace AND lead_id=v_lead AND status='scheduled';
  IF v_count<>0 THEN RAISE EXCEPTION 'opt_out_did_not_suppress_pending_jobs'; END IF;
  SELECT count(*) INTO v_count FROM public.nextway_messaging_authorizations
  WHERE workspace_id=v_workspace AND lead_id=v_lead AND status='approved';
  IF v_count<>0 THEN RAISE EXCEPTION 'opt_out_left_active_authorizations'; END IF;

  -- A later enqueue must fail after the durable opt-out, even with a new sequence key.
  v_payload := jsonb_build_object(
    'workspace_id',v_workspace,'lead_id',v_lead,'sequence_key','after-optout-sequence',
    'jobs',jsonb_build_array(jsonb_build_object(
      'sequence_step',1,'body','Must never be queued','channel','sms',
      'idempotency_key','after-optout-job','scheduled_at',to_jsonb(now()+interval '10 minutes'),
      'provider_dispatch_enabled',false,
      'approval',jsonb_build_object('approved',true,'approved_by',v_actor,'approved_at',to_jsonb(now()))
    ))
  );
  v_failed := false;
  BEGIN
    PERFORM public.nextway_messaging_enqueue_sequence(v_payload,false);
  EXCEPTION WHEN OTHERS THEN
    v_failed := position('active_channel_authorization_required' in SQLERRM)>0;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'enqueue_allowed_after_opt_out'; END IF;

  -- An unsigned external provider event must be rejected.
  v_failed := false;
  BEGIN
    PERFORM public.nextway_messaging_record_inbound_event(jsonb_build_object(
      'workspace_id',v_workspace,'lead_id',v_lead,'provider','whatsapp',
      'provider_event_key','untrusted','event_type','reply','occurred_at',to_jsonb(now())
    ),false);
  EXCEPTION WHEN OTHERS THEN
    v_failed := position('unverified_provider_event_source' in SQLERRM)>0;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'unverified_provider_event_accepted'; END IF;
END
$test$;

-- RLS read matrix: viewer sees queue/events, but not authorization or audit records.
SELECT set_config('test.workspace_role','workspace_viewer',false);
DO $rls$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.nextway_messaging_authorizations;
  IF n<>0 THEN RAISE EXCEPTION 'viewer_can_read_authorizations'; END IF;
  SELECT count(*) INTO n FROM public.nextway_messaging_audit;
  IF n<>0 THEN RAISE EXCEPTION 'viewer_can_read_audit'; END IF;
  SELECT count(*) INTO n FROM public.nextway_messaging_sequences;
  IF n=0 THEN RAISE EXCEPTION 'viewer_cannot_read_sequences'; END IF;
  SELECT count(*) INTO n FROM public.nextway_messaging_events;
  IF n=0 THEN RAISE EXCEPTION 'viewer_cannot_read_events'; END IF;
END
$rls$;

SELECT set_config('test.workspace_role','workspace_owner',false);
DO $dml$
BEGIN
  BEGIN
    INSERT INTO public.nextway_messaging_events(
      workspace_id,lead_id,provider,provider_event_key,event_type,occurred_at
    ) VALUES (
      '20000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000001',
      'manual','direct-write','bounce',now()
    );
    RAISE EXCEPTION 'authenticated_direct_insert_was_allowed';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END
$dml$;

-- CRM follow-up lifecycle: owners may complete/cancel only the granted status column.
DO $activities$
DECLARE
  v_actor uuid := '10000000-0000-4000-8000-000000000001';
  v_lead uuid := '30000000-0000-4000-8000-000000000001';
  v_activity uuid;
  v_rows integer;
  v_failed boolean := false;
BEGIN
  INSERT INTO public.nextway_lead_activities(
    lead_id,owner_profile_id,created_by,activity_type,subject,next_action_at
  ) VALUES (
    v_lead,v_actor,v_actor,'task','Follow-up da completare',now()+interval '1 day'
  ) RETURNING id INTO v_activity;

  UPDATE public.nextway_lead_activities
  SET next_action_status='done'
  WHERE id=v_activity AND lead_id=v_lead;
  IF NOT FOUND THEN RAISE EXCEPTION 'lead_owner_cannot_complete_followup'; END IF;

  UPDATE public.nextway_lead_activities
  SET next_action_status='open'
  WHERE id=v_activity AND lead_id=v_lead;
  IF NOT FOUND THEN RAISE EXCEPTION 'lead_owner_cannot_reopen_followup'; END IF;

  UPDATE public.nextway_lead_activities
  SET next_action_status='cancelled'
  WHERE id=v_activity AND lead_id=v_lead;
  IF NOT FOUND THEN RAISE EXCEPTION 'lead_owner_cannot_cancel_followup'; END IF;

  -- A different ordinary member cannot change another owner's follow-up.
  PERFORM set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
  UPDATE public.nextway_lead_activities
  SET next_action_status='done'
  WHERE id=v_activity AND lead_id=v_lead;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows<>0 THEN RAISE EXCEPTION 'non_owner_changed_followup'; END IF;
  PERFORM set_config('request.jwt.claim.sub',v_actor::text,true);

  -- Column-level grants prevent editing the activity body or deleting CRM history.
  BEGIN
    UPDATE public.nextway_lead_activities SET subject='Alterazione non autorizzata' WHERE id=v_activity;
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'authenticated_user_can_edit_activity_subject'; END IF;

  v_failed := false;
  BEGIN
    DELETE FROM public.nextway_lead_activities WHERE id=v_activity;
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'authenticated_user_can_delete_activity_history'; END IF;
END
$activities$;

RESET ROLE;
\echo 'NEXTWAY PostgreSQL integration contract: PASS'
