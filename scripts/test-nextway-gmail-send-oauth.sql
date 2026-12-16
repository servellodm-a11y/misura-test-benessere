-- Gmail send OAuth credential storage contract. Disposable PostgreSQL CI only.
DO $$
BEGIN
  IF has_function_privilege('anon','public.nextway_gmail_create_send_oauth_state(uuid,text,text,text[],timestamptz)','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.nextway_gmail_create_send_oauth_state(uuid,text,text,text[],timestamptz)','EXECUTE') THEN
    RAISE EXCEPTION 'gmail_send_oauth_start_rpc_privileges_invalid';
  END IF;
  IF has_function_privilege('authenticated','public.nextway_gmail_consume_send_oauth_state(text)','EXECUTE')
     OR NOT has_function_privilege('service_role','public.nextway_gmail_consume_send_oauth_state(text)','EXECUTE') THEN
    RAISE EXCEPTION 'gmail_send_oauth_consume_rpc_privileges_invalid';
  END IF;
  IF has_function_privilege('authenticated','public.nextway_gmail_store_send_connection(uuid,uuid,text,text,text[],text,text)','EXECUTE')
     OR NOT has_function_privilege('service_role','public.nextway_gmail_store_send_connection(uuid,uuid,text,text,text[],text,text)','EXECUTE') THEN
    RAISE EXCEPTION 'gmail_send_oauth_store_rpc_privileges_invalid';
  END IF;
  IF has_table_privilege('authenticated','nextway_private.gmail_send_credentials','SELECT')
     OR has_table_privilege('anon','nextway_private.gmail_send_credentials','INSERT')
     OR NOT has_table_privilege('service_role','nextway_private.gmail_send_credentials','INSERT') THEN
    RAISE EXCEPTION 'gmail_send_credentials_privileges_invalid';
  END IF;
  IF (SELECT relrowsecurity FROM pg_class WHERE oid='nextway_private.gmail_send_credentials'::regclass) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'gmail_send_credentials_rls_missing';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid='public.nextway_gmail_store_send_connection(uuid,uuid,text,text,text[],text,text)'::regprocedure
      AND p.prosecdef=true
  ) THEN RAISE EXCEPTION 'gmail_send_connection_rpc_not_security_definer'; END IF;
END $$;
\echo 'NEXTWAY Gmail send OAuth credential storage contract: PASS'

-- Exercise authenticated state creation and service-only one-time consumption.
SET request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
SET test.workspace_id = '20000000-0000-4000-8000-000000000001';
SET test.workspace_role = 'workspace_owner';
SET ROLE authenticated;
SELECT public.nextway_gmail_create_send_oauth_state(
  '20000000-0000-4000-8000-000000000001',
  repeat('e',64),
  'https://oauth.example.test/callback',
  ARRAY[
    'openid',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/gmail.send'
  ],
  now() + interval '5 minutes'
);
RESET ROLE;

DO $$
DECLARE
  v_first integer;
  v_second integer;
BEGIN
  SELECT count(*) INTO v_first
  FROM public.nextway_gmail_consume_send_oauth_state(repeat('e',64));
  SELECT count(*) INTO v_second
  FROM public.nextway_gmail_consume_send_oauth_state(repeat('e',64));
  IF v_first <> 1 OR v_second <> 0 THEN
    RAISE EXCEPTION 'gmail_send_oauth_state_not_single_use';
  END IF;
END $$;
\echo 'NEXTWAY Gmail send OAuth state one-time-use contract: PASS'
