-- Dedicated Gmail send OAuth persistence and narrowly privileged RPCs.
-- Refresh tokens are stored only as AES-256-GCM ciphertext; encryption key stays in Edge Function secrets.
CREATE TABLE nextway_private.gmail_send_credentials (
  account_id uuid PRIMARY KEY REFERENCES nextway_private.gmail_accounts(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.nextway_workspaces(id) ON DELETE RESTRICT,
  owner_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  refresh_token_ciphertext text NOT NULL CHECK (length(refresh_token_ciphertext) BETWEEN 1 AND 8192),
  refresh_token_iv text NOT NULL CHECK (length(refresh_token_iv) BETWEEN 1 AND 128),
  encryption_key_version smallint NOT NULL DEFAULT 1 CHECK (encryption_key_version = 1),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);
ALTER TABLE nextway_private.gmail_send_credentials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE nextway_private.gmail_send_credentials FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE nextway_private.gmail_send_credentials TO service_role;

CREATE OR REPLACE FUNCTION public.nextway_gmail_create_send_oauth_state(
  p_workspace_id uuid,
  p_state_sha256 text,
  p_redirect_uri text,
  p_requested_scopes text[],
  p_expires_at timestamptz
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_id uuid;
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'gmail_oauth_authentication_required'; END IF;
  IF p_workspace_id IS NULL OR p_state_sha256 !~ '^[0-9a-f]{64}$'
     OR p_redirect_uri IS NULL OR length(btrim(p_redirect_uri)) NOT BETWEEN 1 AND 2048
     OR p_requested_scopes IS DISTINCT FROM ARRAY[
       'openid',
       'https://www.googleapis.com/auth/userinfo.email',
       'https://www.googleapis.com/auth/gmail.send'
     ]::text[]
     OR p_expires_at <= pg_catalog.now()
     OR p_expires_at > pg_catalog.now() + interval '10 minutes' THEN
    RAISE EXCEPTION 'gmail_oauth_state_parameters_invalid';
  END IF;
  IF NOT public.nextway_has_workspace_access(
    p_workspace_id,
    ARRAY['workspace_owner','workspace_admin']::text[]
  ) THEN RAISE EXCEPTION 'gmail_oauth_workspace_access_denied'; END IF;

  INSERT INTO nextway_private.gmail_send_oauth_states(
    workspace_id, owner_profile_id, state_sha256, redirect_uri, requested_scopes, expires_at
  ) VALUES (
    p_workspace_id, v_actor, p_state_sha256, p_redirect_uri, p_requested_scopes, p_expires_at
  ) RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.nextway_gmail_create_send_oauth_state(uuid,text,text,text[],timestamptz)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nextway_gmail_create_send_oauth_state(uuid,text,text,text[],timestamptz)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.nextway_gmail_consume_send_oauth_state(p_state_sha256 text)
RETURNS TABLE(workspace_id uuid, owner_profile_id uuid, redirect_uri text, requested_scopes text[])
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  RETURN QUERY
  UPDATE nextway_private.gmail_send_oauth_states s
  SET consumed_at = pg_catalog.now()
  WHERE s.state_sha256 = p_state_sha256
    AND s.consumed_at IS NULL
    AND s.expires_at > pg_catalog.now()
  RETURNING s.workspace_id, s.owner_profile_id, s.redirect_uri, s.requested_scopes;
END;
$function$;
REVOKE ALL ON FUNCTION public.nextway_gmail_consume_send_oauth_state(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nextway_gmail_consume_send_oauth_state(text)
  TO service_role;

CREATE OR REPLACE FUNCTION public.nextway_gmail_store_send_connection(
  p_workspace_id uuid,
  p_owner_profile_id uuid,
  p_provider_subject text,
  p_email text,
  p_granted_scopes text[],
  p_refresh_token_ciphertext text,
  p_refresh_token_iv text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_account_id uuid;
  v_profile_active boolean;
  v_expected text[] := ARRAY[
    'openid',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/gmail.send'
  ]::text[];
BEGIN
  -- The RPC is service_role-only. Rebind the verified owner identity before
  -- rechecking profile and workspace membership, including revocations
  -- that may have happened after the OAuth state was created.
  PERFORM pg_catalog.set_config('request.jwt.claim.sub', p_owner_profile_id::text, true);
  PERFORM pg_catalog.set_config(
    'request.jwt.claims',
    pg_catalog.jsonb_set(
      coalesce(nullif(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb),
      '{sub}', pg_catalog.to_jsonb(p_owner_profile_id::text), true
    )::text,
    true
  );
  IF auth.uid() IS DISTINCT FROM p_owner_profile_id THEN
    RAISE EXCEPTION 'gmail_send_connection_owner_mismatch';
  END IF;
  SELECT p.active INTO v_profile_active
  FROM public.profiles p WHERE p.id = p_owner_profile_id;
  IF v_profile_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'gmail_send_connection_profile_inactive';
  END IF;
  IF NOT public.nextway_has_workspace_access(
    p_workspace_id,
    ARRAY['workspace_owner','workspace_admin']::text[]
  ) THEN RAISE EXCEPTION 'gmail_send_connection_workspace_access_denied'; END IF;

  IF p_workspace_id IS NULL OR p_owner_profile_id IS NULL
     OR length(btrim(coalesce(p_provider_subject,''))) NOT BETWEEN 1 AND 255
     OR lower(coalesce(p_email,'')) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     OR p_granted_scopes IS DISTINCT FROM v_expected
     OR length(coalesce(p_refresh_token_ciphertext,'')) NOT BETWEEN 1 AND 8192
     OR length(coalesce(p_refresh_token_iv,'')) NOT BETWEEN 1 AND 128 THEN
    RAISE EXCEPTION 'gmail_send_connection_parameters_invalid';
  END IF;

  INSERT INTO nextway_private.gmail_accounts(
    workspace_id, owner_profile_id, provider_subject, email, granted_scopes, status, revoked_at
  ) VALUES (
    p_workspace_id, p_owner_profile_id, p_provider_subject, lower(p_email), p_granted_scopes, 'connected', NULL
  )
  ON CONFLICT (workspace_id, owner_profile_id, provider, provider_subject)
  DO UPDATE SET
    email = EXCLUDED.email,
    granted_scopes = EXCLUDED.granted_scopes,
    status = 'connected',
    revoked_at = NULL,
    updated_at = pg_catalog.now()
  RETURNING id INTO v_account_id;

  INSERT INTO nextway_private.gmail_send_credentials(
    account_id, workspace_id, owner_profile_id, refresh_token_ciphertext, refresh_token_iv
  ) VALUES (
    v_account_id, p_workspace_id, p_owner_profile_id, p_refresh_token_ciphertext, p_refresh_token_iv
  )
  ON CONFLICT (account_id)
  DO UPDATE SET
    refresh_token_ciphertext = EXCLUDED.refresh_token_ciphertext,
    refresh_token_iv = EXCLUDED.refresh_token_iv,
    encryption_key_version = 1,
    updated_at = pg_catalog.now();

  RETURN v_account_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.nextway_gmail_store_send_connection(uuid,uuid,text,text,text[],text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nextway_gmail_store_send_connection(uuid,uuid,text,text,text[],text,text)
  TO service_role;

COMMENT ON TABLE nextway_private.gmail_send_credentials IS
  'Server-only AES-256-GCM encrypted Gmail refresh tokens. Encryption key is an Edge Function secret and never stored in Postgres.';
