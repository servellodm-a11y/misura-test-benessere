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
