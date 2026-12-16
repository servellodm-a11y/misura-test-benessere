-- Gmail atomic claim and send-only OAuth state preparation.
-- No OAuth callback, token exchange, Gmail transport, or dispatch is enabled.

CREATE OR REPLACE FUNCTION public.nextway_gmail_claim_send_attempt(
  p_workspace_id uuid,
  p_approval_id uuid,
  p_actor_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_idempotency_key text;
  v_attempt_id uuid;
  v_preflight jsonb;
BEGIN
  IF p_workspace_id IS NULL OR p_approval_id IS NULL OR p_actor_id IS NULL THEN
    RAISE EXCEPTION 'gmail_claim_arguments_required';
  END IF;

  -- Serialize concurrent callers on the immutable approval row.
  SELECT a.idempotency_key
    INTO v_idempotency_key
  FROM nextway_private.gmail_approvals a
  WHERE a.workspace_id = p_workspace_id
    AND a.id = p_approval_id
    AND a.status = 'approved'
    AND a.approved_by = p_actor_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'gmail_claim_approval_unavailable';
  END IF;

  -- Re-run all server-side eligibility checks while the approval is locked.
  v_preflight := public.nextway_gmail_send_preflight(
    p_workspace_id, p_approval_id, p_actor_id
  );
  IF coalesce((v_preflight->>'ready')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'gmail_claim_preflight_failed';
  END IF;

  INSERT INTO nextway_private.gmail_send_attempts(
    workspace_id, approval_id, idempotency_key, status
  ) VALUES (
    p_workspace_id, p_approval_id, v_idempotency_key, 'dispatching'
  )
  RETURNING id INTO v_attempt_id;

  UPDATE nextway_private.gmail_approvals
  SET status = 'consumed', consumed_at = pg_catalog.now()
  WHERE workspace_id = p_workspace_id
    AND id = p_approval_id
    AND status = 'approved';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'gmail_claim_approval_consumption_failed';
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'claimed', true,
    'attempt_id', v_attempt_id,
    'approval_id', p_approval_id,
    'dispatch_enabled', false
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.nextway_gmail_claim_send_attempt(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nextway_gmail_claim_send_attempt(uuid, uuid, uuid)
  TO service_role;

-- Dedicated, one-time OAuth state for a future send-scope consent flow.
-- Only the SHA-256 hash is stored; raw state, authorization code and tokens are not.
CREATE TABLE nextway_private.gmail_send_oauth_states (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.nextway_workspaces(id) ON DELETE CASCADE,
  owner_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  state_sha256 text NOT NULL UNIQUE CHECK (state_sha256 ~ '^[0-9a-f]{64}$'),
  redirect_uri text NOT NULL CHECK (length(btrim(redirect_uri)) BETWEEN 1 AND 2048),
  requested_scopes text[] NOT NULL
    CHECK (
      requested_scopes @> ARRAY['https://www.googleapis.com/auth/gmail.send']::text[]
      AND requested_scopes <@ ARRAY[
        'openid',
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/gmail.send'
      ]::text[]
    ),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT nextway_gmail_send_oauth_state_expiry CHECK (expires_at > created_at)
);

ALTER TABLE nextway_private.gmail_send_oauth_states ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE nextway_private.gmail_send_oauth_states FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE nextway_private.gmail_send_oauth_states TO service_role;

CREATE INDEX gmail_send_oauth_states_expiry_idx
  ON nextway_private.gmail_send_oauth_states(expires_at)
  WHERE consumed_at IS NULL;

COMMENT ON FUNCTION public.nextway_gmail_claim_send_attempt(uuid, uuid, uuid) IS
  'Atomically consumes one approved Gmail snapshot and creates its sole attempt. Returns dispatch_enabled=false; no provider transport.';
COMMENT ON TABLE nextway_private.gmail_send_oauth_states IS
  'Server-only, short-lived, single-use OAuth state hashes for a future Gmail send-scope consent flow. No tokens or authorization codes.';
