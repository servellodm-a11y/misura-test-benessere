-- NEXTWAY Gmail persistence foundation.
-- Stores account identity/consent metadata, immutable human-approved content,
-- and one idempotent send attempt per approval. OAuth tokens are NEVER stored here.
-- This migration does not add an OAuth callback, provider transport, or dispatch.

CREATE SCHEMA IF NOT EXISTS nextway_private;

CREATE TABLE nextway_private.gmail_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.nextway_workspaces(id) ON DELETE RESTRICT,
  owner_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  provider text NOT NULL DEFAULT 'google' CHECK (provider = 'google'),
  provider_subject text NOT NULL CHECK (length(btrim(provider_subject)) BETWEEN 1 AND 255),
  email text NOT NULL CHECK (
    length(email) <= 254
    AND email = lower(email)
    AND email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ),
  granted_scopes text[] NOT NULL
    CHECK (
      cardinality(granted_scopes) BETWEEN 1 AND 3
      AND granted_scopes @> ARRAY['https://www.googleapis.com/auth/gmail.send']::text[]
      AND granted_scopes <@ ARRAY[
        'https://www.googleapis.com/auth/gmail.send',
        'openid',
        'https://www.googleapis.com/auth/userinfo.email'
      ]::text[]
    ),
  status text NOT NULL DEFAULT 'connected' CHECK (status IN ('connected','revoked')),
  connected_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nextway_gmail_accounts_revocation_check CHECK (
    (status = 'connected' AND revoked_at IS NULL)
    OR (status = 'revoked' AND revoked_at IS NOT NULL)
  ),
  CONSTRAINT nextway_gmail_accounts_workspace_id_id_key UNIQUE (workspace_id, id),
  CONSTRAINT nextway_gmail_accounts_owner_provider_subject_key
    UNIQUE (workspace_id, owner_profile_id, provider, provider_subject)
);

CREATE TABLE nextway_private.gmail_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.nextway_workspaces(id) ON DELETE RESTRICT,
  lead_id uuid NOT NULL,
  account_id uuid NOT NULL,
  authorization_id uuid NOT NULL,
  recipient_email text NOT NULL CHECK (
    length(recipient_email) <= 254
    AND recipient_email = lower(recipient_email)
    AND recipient_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ),
  subject text NOT NULL CHECK (length(btrim(subject)) BETWEEN 1 AND 998),
  body text NOT NULL CHECK (length(btrim(body)) > 0),
  mime_sha256 text NOT NULL CHECK (mime_sha256 ~ '^[0-9a-f]{64}$'),
  idempotency_key text NOT NULL CHECK (length(btrim(idempotency_key)) BETWEEN 1 AND 200),
  status text NOT NULL DEFAULT 'approved'
    CHECK (status IN ('approved','revoked','consumed','expired')),
  approved_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  approved_at timestamptz NOT NULL,
  valid_until timestamptz,
  consumed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nextway_gmail_approvals_workspace_lead_fk
    FOREIGN KEY (workspace_id, lead_id)
    REFERENCES public.nextway_leads(workspace_id, id) ON DELETE RESTRICT,
  CONSTRAINT nextway_gmail_approvals_workspace_account_fk
    FOREIGN KEY (workspace_id, account_id)
    REFERENCES nextway_private.gmail_accounts(workspace_id, id) ON DELETE RESTRICT,
  CONSTRAINT nextway_gmail_approvals_workspace_authorization_fk
    FOREIGN KEY (workspace_id, authorization_id)
    REFERENCES public.nextway_messaging_authorizations(workspace_id, id) ON DELETE RESTRICT,
  CONSTRAINT nextway_gmail_approvals_workspace_idempotency_key
    UNIQUE (workspace_id, idempotency_key),
  CONSTRAINT nextway_gmail_approvals_workspace_id_id_key UNIQUE (workspace_id, id),
  CONSTRAINT nextway_gmail_approvals_lifecycle_check CHECK (
    (status = 'approved' AND consumed_at IS NULL AND revoked_at IS NULL)
    OR (status = 'consumed' AND consumed_at IS NOT NULL AND revoked_at IS NULL)
    OR (status = 'revoked' AND consumed_at IS NULL AND revoked_at IS NOT NULL)
    OR (status = 'expired' AND consumed_at IS NULL AND revoked_at IS NULL)
  ),
  CONSTRAINT nextway_gmail_approvals_validity_check
    CHECK (valid_until IS NULL OR valid_until > approved_at)
);

CREATE TABLE nextway_private.gmail_send_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.nextway_workspaces(id) ON DELETE RESTRICT,
  approval_id uuid NOT NULL,
  idempotency_key text NOT NULL CHECK (length(btrim(idempotency_key)) BETWEEN 1 AND 200),
  status text NOT NULL DEFAULT 'dispatching'
    CHECK (status IN ('dispatching','sent','failed','uncertain')),
  attempt_count smallint NOT NULL DEFAULT 1 CHECK (attempt_count = 1),
  provider_message_id text,
  error_code text,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nextway_gmail_send_attempts_workspace_approval_fk
    FOREIGN KEY (workspace_id, approval_id)
    REFERENCES nextway_private.gmail_approvals(workspace_id, id) ON DELETE RESTRICT,
  CONSTRAINT nextway_gmail_send_attempts_approval_once UNIQUE (workspace_id, approval_id),
  CONSTRAINT nextway_gmail_send_attempts_idempotency_once UNIQUE (workspace_id, idempotency_key),
  CONSTRAINT nextway_gmail_send_attempts_lifecycle_check CHECK (
    (status = 'dispatching' AND completed_at IS NULL)
    OR (status IN ('sent','failed','uncertain') AND completed_at IS NOT NULL)
  ),
  CONSTRAINT nextway_gmail_send_attempts_provider_result_check CHECK (
    (status = 'sent' AND provider_message_id IS NOT NULL AND error_code IS NULL)
    OR (status = 'failed' AND error_code IS NOT NULL)
    OR (status IN ('dispatching','uncertain') AND provider_message_id IS NULL)
  )
);

CREATE INDEX nextway_gmail_accounts_owner_idx
  ON nextway_private.gmail_accounts(workspace_id, owner_profile_id, status);
CREATE INDEX nextway_gmail_approvals_lead_idx
  ON nextway_private.gmail_approvals(workspace_id, lead_id, created_at DESC);
CREATE INDEX nextway_gmail_send_attempts_status_idx
  ON nextway_private.gmail_send_attempts(workspace_id, status, started_at DESC);

-- Private schema tables are server-only. No browser role can query or mutate them.
ALTER TABLE nextway_private.gmail_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE nextway_private.gmail_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE nextway_private.gmail_send_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE
  nextway_private.gmail_accounts,
  nextway_private.gmail_approvals,
  nextway_private.gmail_send_attempts
FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA nextway_private TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE
  nextway_private.gmail_accounts,
  nextway_private.gmail_approvals,
  nextway_private.gmail_send_attempts
TO service_role;

CREATE OR REPLACE FUNCTION nextway_private.guard_gmail_approval_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  IF ROW(
    NEW.workspace_id, NEW.lead_id, NEW.account_id, NEW.authorization_id,
    NEW.recipient_email, NEW.subject, NEW.body, NEW.mime_sha256,
    NEW.idempotency_key, NEW.approved_by, NEW.approved_at, NEW.valid_until
  ) IS DISTINCT FROM ROW(
    OLD.workspace_id, OLD.lead_id, OLD.account_id, OLD.authorization_id,
    OLD.recipient_email, OLD.subject, OLD.body, OLD.mime_sha256,
    OLD.idempotency_key, OLD.approved_by, OLD.approved_at, OLD.valid_until
  ) THEN
    RAISE EXCEPTION 'gmail_approval_content_immutable';
  END IF;
  IF OLD.status <> 'approved' OR NEW.status NOT IN ('revoked','consumed','expired') THEN
    RAISE EXCEPTION 'gmail_approval_transition_invalid';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER nextway_gmail_approval_immutable
BEFORE UPDATE ON nextway_private.gmail_approvals
FOR EACH ROW EXECUTE FUNCTION nextway_private.guard_gmail_approval_update();

CREATE OR REPLACE FUNCTION nextway_private.guard_gmail_attempt_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  IF ROW(
    NEW.workspace_id, NEW.approval_id, NEW.idempotency_key,
    NEW.attempt_count, NEW.started_at
  ) IS DISTINCT FROM ROW(
    OLD.workspace_id, OLD.approval_id, OLD.idempotency_key,
    OLD.attempt_count, OLD.started_at
  ) THEN
    RAISE EXCEPTION 'gmail_send_attempt_identity_immutable';
  END IF;
  IF OLD.status <> 'dispatching' OR NEW.status NOT IN ('sent','failed','uncertain') THEN
    RAISE EXCEPTION 'gmail_send_attempt_transition_invalid';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER nextway_gmail_attempt_transition
BEFORE UPDATE ON nextway_private.gmail_send_attempts
FOR EACH ROW EXECUTE FUNCTION nextway_private.guard_gmail_attempt_update();

COMMENT ON TABLE nextway_private.gmail_accounts IS
  'Server-only Gmail account identity and granted-scope metadata. OAuth tokens are deliberately not stored in Postgres.';
COMMENT ON TABLE nextway_private.gmail_approvals IS
  'Server-only immutable human-approved email snapshot. Any content change requires a new approval.';
COMMENT ON TABLE nextway_private.gmail_send_attempts IS
  'One non-retryable attempt per approved email. Uncertain outcomes require manual reconciliation.';
