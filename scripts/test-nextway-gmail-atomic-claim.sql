-- Atomic Gmail claim and send OAuth state contract. Disposable PostgreSQL CI only.
DO $$
BEGIN
  IF has_function_privilege('authenticated','public.nextway_gmail_claim_send_attempt(uuid,uuid,uuid)','EXECUTE')
     OR NOT has_function_privilege('service_role','public.nextway_gmail_claim_send_attempt(uuid,uuid,uuid)','EXECUTE') THEN
    RAISE EXCEPTION 'gmail_claim_function_privileges_invalid';
  END IF;
  IF has_table_privilege('authenticated','nextway_private.gmail_send_oauth_states','SELECT')
     OR has_table_privilege('anon','nextway_private.gmail_send_oauth_states','INSERT')
     OR NOT has_table_privilege('service_role','nextway_private.gmail_send_oauth_states','INSERT') THEN
    RAISE EXCEPTION 'gmail_send_oauth_state_privileges_invalid';
  END IF;
  IF (SELECT relrowsecurity FROM pg_class WHERE oid='nextway_private.gmail_send_oauth_states'::regclass) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'gmail_send_oauth_state_rls_missing';
  END IF;
END $$;

DO $$
DECLARE
  v_workspace uuid := '20000000-0000-4000-8000-000000000001';
  v_actor uuid := '10000000-0000-4000-8000-000000000001';
  v_lead uuid := '30000000-0000-4000-8000-000000000003';
  v_auth uuid;
  v_account uuid;
  v_approval uuid;
  v_claim jsonb;
  v_failed boolean := false;
  v_state uuid;
BEGIN
  INSERT INTO public.nextway_messaging_authorizations(
    workspace_id,lead_id,owner_profile_id,purpose,legal_basis,channels,
    evidence_ref,status,reviewed_at,reviewed_by
  ) VALUES (
    v_workspace,v_lead,v_actor,'direct_marketing','documented_permission',
    ARRAY['email'],'fixture:gmail-atomic-claim','approved',now(),v_actor
  ) RETURNING id INTO v_auth;

  INSERT INTO nextway_private.gmail_accounts(
    workspace_id,owner_profile_id,provider_subject,email,granted_scopes
  ) VALUES (
    v_workspace,v_actor,'google-subject-atomic','operator-atomic@example.test',
    ARRAY['https://www.googleapis.com/auth/gmail.send']
  ) RETURNING id INTO v_account;

  INSERT INTO nextway_private.gmail_approvals(
    workspace_id,lead_id,account_id,authorization_id,recipient_email,
    subject,body,mime_sha256,idempotency_key,approved_by,approved_at
  ) VALUES (
    v_workspace,v_lead,v_account,v_auth,'lead-atomic@example.test',
    'Atomic CI fixture','No provider send is possible in this test.',
    repeat('b',64),'gmail-atomic-claim-fixture',v_actor,now()
  ) RETURNING id INTO v_approval;

  INSERT INTO public.nextway_lead_email_contacts(owner_profile_id,lead_id,email)
  VALUES (v_actor,v_lead,'lead-atomic@example.test');

  PERFORM set_config('test.workspace_id',v_workspace::text,true);
  PERFORM set_config('test.workspace_role','workspace_owner',true);

  v_claim := public.nextway_gmail_claim_send_attempt(v_workspace,v_approval,v_actor);
  IF v_claim->>'claimed' <> 'true' OR v_claim->>'dispatch_enabled' <> 'false' THEN
    RAISE EXCEPTION 'gmail_atomic_claim_result_invalid: %',v_claim;
  END IF;
  IF (SELECT status FROM nextway_private.gmail_approvals WHERE id=v_approval) <> 'consumed' THEN
    RAISE EXCEPTION 'gmail_approval_not_consumed_atomically';
  END IF;
  IF (SELECT count(*) FROM nextway_private.gmail_send_attempts WHERE approval_id=v_approval) <> 1 THEN
    RAISE EXCEPTION 'gmail_atomic_claim_attempt_count_invalid';
  END IF;

  BEGIN
    PERFORM public.nextway_gmail_claim_send_attempt(v_workspace,v_approval,v_actor);
  EXCEPTION WHEN OTHERS THEN
    v_failed := position('gmail_claim_approval_unavailable' in SQLERRM)>0;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'gmail_second_claim_not_blocked'; END IF;

  INSERT INTO nextway_private.gmail_send_oauth_states(
    workspace_id,owner_profile_id,state_sha256,redirect_uri,requested_scopes,expires_at
  ) VALUES (
    v_workspace,v_actor,repeat('c',64),'https://example.test/oauth/callback',
    ARRAY['openid','https://www.googleapis.com/auth/userinfo.email','https://www.googleapis.com/auth/gmail.send'],
    now()+interval '10 minutes'
  ) RETURNING id INTO v_state;

  BEGIN
    INSERT INTO nextway_private.gmail_send_oauth_states(
      workspace_id,owner_profile_id,state_sha256,redirect_uri,requested_scopes,expires_at
    ) VALUES (
      v_workspace,v_actor,repeat('c',64),'https://example.test/oauth/callback',
      ARRAY['https://www.googleapis.com/auth/gmail.send'],now()+interval '10 minutes'
    );
  EXCEPTION WHEN unique_violation THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'gmail_oauth_state_hash_not_unique'; END IF;

  v_failed := false;
  BEGIN
    INSERT INTO nextway_private.gmail_send_oauth_states(
      workspace_id,owner_profile_id,state_sha256,redirect_uri,requested_scopes,expires_at
    ) VALUES (
      v_workspace,v_actor,repeat('d',64),'https://example.test/oauth/callback',
      ARRAY['https://www.googleapis.com/auth/gmail.readonly','https://www.googleapis.com/auth/gmail.send'],
      now()+interval '10 minutes'
    );
  EXCEPTION WHEN check_violation THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'gmail_send_oauth_scope_overbroad'; END IF;
END $$;

\echo 'NEXTWAY Gmail atomic claim and OAuth state contract: PASS'
