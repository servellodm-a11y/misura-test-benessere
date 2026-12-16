-- Server-side Gmail send preflight.
-- Callable only by service_role from a server function after Supabase Auth getUser().
-- It validates eligibility but NEVER creates an attempt or dispatches a provider request.

CREATE OR REPLACE FUNCTION public.nextway_gmail_send_preflight(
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
  v_row record;
BEGIN
  IF p_workspace_id IS NULL OR p_approval_id IS NULL OR p_actor_id IS NULL THEN
    RAISE EXCEPTION 'gmail_preflight_arguments_required';
  END IF;

  -- The Edge Function verifies the bearer token with Supabase Auth first.
  -- Rebind the verified subject so the existing workspace authorization helper
  -- evaluates membership for that authenticated operator.
  PERFORM pg_catalog.set_config('request.jwt.claim.sub', p_actor_id::text, true);
  PERFORM pg_catalog.set_config(
    'request.jwt.claims',
    pg_catalog.jsonb_set(
      coalesce(nullif(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb),
      '{sub}', pg_catalog.to_jsonb(p_actor_id::text), true
    )::text,
    true
  );

  IF auth.uid() IS DISTINCT FROM p_actor_id THEN
    RAISE EXCEPTION 'gmail_preflight_actor_mismatch';
  END IF;
  IF NOT public.nextway_has_workspace_access(
    p_workspace_id,
    ARRAY['workspace_owner','workspace_admin','workspace_manager']::text[]
  ) THEN
    RAISE EXCEPTION 'gmail_preflight_workspace_access_denied';
  END IF;

  SELECT
    a.id AS approval_id,
    a.workspace_id,
    a.lead_id,
    a.account_id,
    a.authorization_id,
    a.recipient_email,
    a.subject,
    a.body,
    a.mime_sha256,
    a.status AS approval_status,
    a.approved_by,
    a.approved_at,
    a.valid_until,
    g.owner_profile_id AS account_owner_id,
    g.provider_subject,
    g.email AS sender_email,
    g.status AS account_status,
    g.granted_scopes,
    m.purpose AS authorization_purpose,
    m.legal_basis,
    m.evidence_ref,
    m.channels,
    m.status AS authorization_status,
    m.valid_until AS authorization_valid_until,
    m.revoked_at AS authorization_revoked_at,
    l.identity_check,
    l.manual_reviewed_at,
    l.manual_reviewed_by,
    l.archived_at,
    l.owner_profile_id AS lead_owner_id
  INTO v_row
  FROM nextway_private.gmail_approvals a
  JOIN nextway_private.gmail_accounts g
    ON g.workspace_id = a.workspace_id AND g.id = a.account_id
  JOIN public.nextway_messaging_authorizations m
    ON m.workspace_id = a.workspace_id AND m.id = a.authorization_id
  JOIN public.nextway_leads l
    ON l.workspace_id = a.workspace_id AND l.id = a.lead_id
  WHERE a.workspace_id = p_workspace_id AND a.id = p_approval_id
  FOR SHARE OF a, g, m, l;

  IF NOT FOUND THEN RAISE EXCEPTION 'gmail_preflight_approval_not_found'; END IF;
  IF v_row.approval_status <> 'approved'
     OR v_row.approved_by IS DISTINCT FROM p_actor_id
     OR v_row.approved_at > pg_catalog.now()
     OR (v_row.valid_until IS NOT NULL AND v_row.valid_until <= pg_catalog.now()) THEN
    RAISE EXCEPTION 'gmail_preflight_approval_not_valid';
  END IF;
  IF v_row.account_status <> 'connected'
     OR v_row.account_owner_id IS DISTINCT FROM p_actor_id
     OR NOT (v_row.granted_scopes @> ARRAY['https://www.googleapis.com/auth/gmail.send']::text[]) THEN
    RAISE EXCEPTION 'gmail_preflight_sender_account_not_ready';
  END IF;
  IF v_row.authorization_status <> 'approved'
     OR v_row.authorization_purpose <> 'direct_marketing'
     OR NOT (v_row.channels @> ARRAY['email']::text[])
     OR v_row.authorization_revoked_at IS NOT NULL
     OR (v_row.authorization_valid_until IS NOT NULL AND v_row.authorization_valid_until <= pg_catalog.now())
     OR pg_catalog.btrim(coalesce(v_row.legal_basis,'')) = ''
     OR pg_catalog.btrim(coalesce(v_row.evidence_ref,'')) = '' THEN
    RAISE EXCEPTION 'gmail_preflight_contact_authorization_not_valid';
  END IF;
  IF v_row.archived_at IS NOT NULL
     OR v_row.identity_check <> 'confirmed'
     OR v_row.manual_reviewed_at IS NULL
     OR v_row.manual_reviewed_by IS NULL THEN
    RAISE EXCEPTION 'gmail_preflight_lead_not_verified_and_reviewed';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.nextway_lead_email_contacts c
    WHERE c.lead_id = v_row.lead_id
      AND c.owner_profile_id = v_row.lead_owner_id
      AND c.email = v_row.recipient_email
  ) THEN
    RAISE EXCEPTION 'gmail_preflight_verified_email_missing';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.nextway_messaging_events e
    WHERE e.workspace_id = p_workspace_id
      AND e.lead_id = v_row.lead_id
      AND e.event_type = 'opt_out'
  ) THEN
    RAISE EXCEPTION 'gmail_preflight_lead_opted_out';
  END IF;
  IF EXISTS (
    SELECT 1 FROM nextway_private.gmail_send_attempts t
    WHERE t.workspace_id = p_workspace_id AND t.approval_id = p_approval_id
  ) THEN
    RAISE EXCEPTION 'gmail_preflight_attempt_already_exists';
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'ready', true,
    'dispatch_enabled', false,
    'approval_id', v_row.approval_id,
    'workspace_id', v_row.workspace_id,
    'lead_id', v_row.lead_id,
    'account_id', v_row.account_id,
    'recipient_email', v_row.recipient_email,
    'subject', v_row.subject,
    'body', v_row.body,
    'mime_sha256', v_row.mime_sha256,
    'sender_email', v_row.sender_email,
    'provider_subject', v_row.provider_subject
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.nextway_gmail_send_preflight(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nextway_gmail_send_preflight(uuid, uuid, uuid)
  TO service_role;

COMMENT ON FUNCTION public.nextway_gmail_send_preflight(uuid, uuid, uuid) IS
  'Server-only eligibility check for a human-approved Gmail message. Does not create attempts or dispatch.';
