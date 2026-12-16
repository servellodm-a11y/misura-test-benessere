-- Gmail persistence contract. Runs only in the disposable PostgreSQL CI database.
DO $schema$
DECLARE
  v_rls boolean;
BEGIN
  SELECT c.relrowsecurity INTO v_rls
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='nextway_private' AND c.relname='gmail_accounts';
  IF v_rls IS DISTINCT FROM true THEN RAISE EXCEPTION 'gmail_accounts_rls_not_enabled'; END IF;
  IF has_table_privilege('authenticated','nextway_private.gmail_accounts','SELECT')
     OR has_table_privilege('authenticated','nextway_private.gmail_approvals','INSERT')
     OR has_table_privilege('anon','nextway_private.gmail_send_attempts','SELECT') THEN
    RAISE EXCEPTION 'gmail_private_table_exposed_to_client';
  END IF;
  IF NOT has_table_privilege('service_role','nextway_private.gmail_accounts','SELECT')
     OR NOT has_table_privilege('service_role','nextway_private.gmail_approvals','INSERT')
     OR NOT has_table_privilege('service_role','nextway_private.gmail_send_attempts','UPDATE') THEN
    RAISE EXCEPTION 'gmail_server_role_privileges_missing';
  END IF;
  IF has_function_privilege('authenticated','public.nextway_gmail_send_preflight(uuid,uuid,uuid)','EXECUTE')
     OR NOT has_function_privilege('service_role','public.nextway_gmail_send_preflight(uuid,uuid,uuid)','EXECUTE') THEN
    RAISE EXCEPTION 'gmail_preflight_function_privileges_invalid';
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='nextway_private'
      AND table_name='gmail_accounts'
      AND column_name IN ('access_token','refresh_token','client_secret')
  ) THEN RAISE EXCEPTION 'oauth_secret_persisted_in_database'; END IF;
END
$schema$;

DO $contract$
DECLARE
  v_workspace uuid := '20000000-0000-4000-8000-000000000001';
  v_lead uuid := '30000000-0000-4000-8000-000000000003';
  v_actor uuid := '10000000-0000-4000-8000-000000000001';
  v_auth uuid;
  v_account uuid;
  v_approval uuid;
  v_attempt uuid;
  v_failed boolean;
  v_count integer;
  v_preflight jsonb;
BEGIN
  INSERT INTO public.nextway_messaging_authorizations(
    workspace_id,lead_id,owner_profile_id,purpose,legal_basis,channels,
    evidence_ref,status,reviewed_at,reviewed_by
  ) VALUES (
    v_workspace,v_lead,v_actor,'direct_marketing','documented_permission',
    ARRAY['email'],'fixture:gmail-persistence','approved',now(),v_actor
  ) RETURNING id INTO v_auth;

  INSERT INTO nextway_private.gmail_accounts(
    workspace_id,owner_profile_id,provider_subject,email,granted_scopes
  ) VALUES (
    v_workspace,v_actor,'google-subject-fixture','operator@example.test',
    ARRAY['https://www.googleapis.com/auth/gmail.send']
  ) RETURNING id INTO v_account;

  INSERT INTO nextway_private.gmail_approvals(
    workspace_id,lead_id,account_id,authorization_id,recipient_email,
    subject,body,mime_sha256,idempotency_key,approved_by,approved_at
  ) VALUES (
    v_workspace,v_lead,v_account,v_auth,'lead@example.test',
    'Test approval','Only a CI fixture.','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    'gmail-approval-idempotency-fixture',v_actor,now()
  ) RETURNING id INTO v_approval;

  INSERT INTO public.nextway_lead_email_contacts(owner_profile_id,lead_id,email)
  VALUES (v_actor,v_lead,'lead@example.test');

  PERFORM set_config('test.workspace_id',v_workspace::text,true);
  PERFORM set_config('test.workspace_role','workspace_owner',true);
  v_preflight := public.nextway_gmail_send_preflight(v_workspace,v_approval,v_actor);
  IF v_preflight->>'ready' <> 'true' OR v_preflight->>'dispatch_enabled' <> 'false' THEN
    RAISE EXCEPTION 'gmail_server_preflight_did_not_validate_safe_approval: %',v_preflight;
  END IF;

  v_failed := false;
  BEGIN
    UPDATE nextway_private.gmail_approvals
    SET recipient_email='attacker@example.test'
    WHERE id=v_approval;
  EXCEPTION WHEN OTHERS THEN
    v_failed := position('gmail_approval_content_immutable' in SQLERRM)>0;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'approved_recipient_was_mutable'; END IF;

  INSERT INTO nextway_private.gmail_send_attempts(
    workspace_id,approval_id,idempotency_key,status
  ) VALUES (v_workspace,v_approval,'gmail-send-attempt-fixture','dispatching')
  RETURNING id INTO v_attempt;

  UPDATE nextway_private.gmail_send_attempts
  SET status='uncertain',error_code='provider_outcome_unknown',completed_at=now()
  WHERE id=v_attempt;

  v_failed := false;
  BEGIN
    PERFORM public.nextway_gmail_send_preflight(v_workspace,v_approval,v_actor);
  EXCEPTION WHEN OTHERS THEN
    v_failed := position('gmail_preflight_attempt_already_exists' in SQLERRM)>0;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'gmail_preflight_allowed_duplicate_attempt'; END IF;

  v_failed := false;
  BEGIN
    UPDATE nextway_private.gmail_send_attempts
    SET status='dispatching',completed_at=NULL
    WHERE id=v_attempt;
  EXCEPTION WHEN OTHERS THEN
    v_failed := position('gmail_send_attempt_transition_invalid' in SQLERRM)>0;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'uncertain_attempt_was_reopened'; END IF;

  v_failed := false;
  BEGIN
    INSERT INTO nextway_private.gmail_send_attempts(
      workspace_id,approval_id,idempotency_key,status
    ) VALUES (v_workspace,v_approval,'gmail-send-attempt-duplicate','dispatching');
  EXCEPTION WHEN unique_violation THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'second_attempt_for_same_approval_allowed'; END IF;

  SELECT count(*) INTO v_count
  FROM nextway_private.gmail_send_attempts
  WHERE workspace_id=v_workspace AND approval_id=v_approval;
  IF v_count<>1 THEN RAISE EXCEPTION 'gmail_attempt_idempotency_contract_failed'; END IF;

  -- A revoked Gmail account cannot be treated as connected in persisted state.
  UPDATE nextway_private.gmail_accounts
  SET status='revoked',revoked_at=now()
  WHERE id=v_account;
  IF NOT EXISTS (
    SELECT 1 FROM nextway_private.gmail_accounts
    WHERE id=v_account AND status='revoked' AND revoked_at IS NOT NULL
  ) THEN RAISE EXCEPTION 'gmail_account_revocation_not_persisted'; END IF;
END
$contract$;

\echo 'NEXTWAY Gmail persistence contract: PASS'
