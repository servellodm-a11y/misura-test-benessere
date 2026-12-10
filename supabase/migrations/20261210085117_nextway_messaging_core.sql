-- NEXTWAY messaging core: relational storage and read-only workspace access.
-- This migration intentionally does NOT create dispatch, webhook, or provider functions.
-- No message can be sent by this schema tranche.

-- Composite keys make workspace ownership enforceable by PostgreSQL foreign keys.
ALTER TABLE public.nextway_leads
  ADD CONSTRAINT nextway_leads_workspace_id_id_key UNIQUE (workspace_id, id);

ALTER TABLE public.nextway_setter_conversations
  ADD CONSTRAINT nextway_setter_conversations_workspace_id_id_key UNIQUE (workspace_id, id);

CREATE TABLE public.nextway_messaging_authorizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.nextway_workspaces(id) ON DELETE RESTRICT,
  lead_id uuid NOT NULL,
  owner_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  purpose text NOT NULL CHECK (length(btrim(purpose)) > 0),
  legal_basis text NOT NULL CHECK (length(btrim(legal_basis)) > 0),
  channels text[] NOT NULL
    CHECK (
      cardinality(channels) > 0
      AND channels <@ ARRAY['email','whatsapp','facebook_messenger','instagram_direct','linkedin','sms','manual']::text[]
    ),
  evidence_ref text NOT NULL CHECK (length(btrim(evidence_ref)) > 0),
  status text NOT NULL DEFAULT 'approved'
    CHECK (status IN ('approved','revoked','expired','superseded')),
  reviewed_at timestamptz NOT NULL,
  reviewed_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  valid_until timestamptz,
  revoked_at timestamptz,
  revoked_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  revocation_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nextway_messaging_authorizations_workspace_lead_fk
    FOREIGN KEY (workspace_id, lead_id)
    REFERENCES public.nextway_leads(workspace_id, id) ON DELETE RESTRICT,
  CONSTRAINT nextway_messaging_authorizations_revocation_check
    CHECK (
      (status = 'revoked' AND revoked_at IS NOT NULL AND revoked_by IS NOT NULL AND revocation_reason IS NOT NULL AND length(btrim(revocation_reason)) > 0)
      OR
      (status <> 'revoked' AND revoked_at IS NULL AND revoked_by IS NULL AND revocation_reason IS NULL)
    ),
  CONSTRAINT nextway_messaging_authorizations_validity_check
    CHECK (valid_until IS NULL OR valid_until > reviewed_at),
  CONSTRAINT nextway_messaging_authorizations_workspace_id_id_key UNIQUE (workspace_id, id)
);

CREATE TABLE public.nextway_messaging_sequences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.nextway_workspaces(id) ON DELETE RESTRICT,
  lead_id uuid NOT NULL,
  conversation_id uuid,
  authorization_id uuid NOT NULL,
  sequence_key text NOT NULL CHECK (length(btrim(sequence_key)) > 0),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','scheduled','paused','completed','cancelled','suppressed')),
  timezone text NOT NULL DEFAULT 'UTC' CHECK (length(btrim(timezone)) > 0),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nextway_messaging_sequences_workspace_lead_fk
    FOREIGN KEY (workspace_id, lead_id)
    REFERENCES public.nextway_leads(workspace_id, id) ON DELETE RESTRICT,
  CONSTRAINT nextway_messaging_sequences_workspace_conversation_fk
    FOREIGN KEY (workspace_id, conversation_id)
    REFERENCES public.nextway_setter_conversations(workspace_id, id) ON DELETE RESTRICT,
  CONSTRAINT nextway_messaging_sequences_workspace_authorization_fk
    FOREIGN KEY (workspace_id, authorization_id)
    REFERENCES public.nextway_messaging_authorizations(workspace_id, id) ON DELETE RESTRICT,
  CONSTRAINT nextway_messaging_sequences_workspace_id_id_key UNIQUE (workspace_id, id)
);

CREATE TABLE public.nextway_messaging_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.nextway_workspaces(id) ON DELETE RESTRICT,
  lead_id uuid NOT NULL,
  sequence_id uuid NOT NULL,
  step smallint NOT NULL CHECK (step BETWEEN 0 AND 4),
  channel text NOT NULL
    CHECK (channel IN ('email','whatsapp','facebook_messenger','instagram_direct','linkedin','sms','manual')),
  body text NOT NULL CHECK (length(btrim(body)) > 0),
  body_hash text NOT NULL CHECK (length(btrim(body_hash)) > 0),
  approved_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  approved_at timestamptz NOT NULL,
  idempotency_key text NOT NULL CHECK (length(btrim(idempotency_key)) > 0),
  scheduled_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled','paused','suppressed','cancelled','sent','delivered','failed','dead_letter')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  lease_until timestamptz,
  last_error_code text,
  provider_message_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nextway_messaging_jobs_workspace_lead_fk
    FOREIGN KEY (workspace_id, lead_id)
    REFERENCES public.nextway_leads(workspace_id, id) ON DELETE RESTRICT,
  CONSTRAINT nextway_messaging_jobs_workspace_sequence_fk
    FOREIGN KEY (workspace_id, sequence_id)
    REFERENCES public.nextway_messaging_sequences(workspace_id, id) ON DELETE RESTRICT,
  CONSTRAINT nextway_messaging_jobs_workspace_idempotency_key
    UNIQUE (workspace_id, idempotency_key)
);

CREATE TABLE public.nextway_messaging_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.nextway_workspaces(id) ON DELETE RESTRICT,
  lead_id uuid NOT NULL,
  provider text NOT NULL CHECK (length(btrim(provider)) > 0),
  provider_event_key text NOT NULL CHECK (length(btrim(provider_event_key)) > 0),
  event_type text NOT NULL
    CHECK (event_type IN ('reply','opt_out','negative','appointment','bounce','delivery_failure')),
  occurred_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  normalized_payload jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(normalized_payload) = 'object'),
  CONSTRAINT nextway_messaging_events_workspace_lead_fk
    FOREIGN KEY (workspace_id, lead_id)
    REFERENCES public.nextway_leads(workspace_id, id) ON DELETE RESTRICT,
  CONSTRAINT nextway_messaging_events_workspace_provider_event_key
    UNIQUE (workspace_id, provider, provider_event_key)
);

CREATE TABLE public.nextway_messaging_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.nextway_workspaces(id) ON DELETE RESTRICT,
  lead_id uuid NOT NULL,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (length(btrim(action)) > 0),
  entity_type text NOT NULL CHECK (length(btrim(entity_type)) > 0),
  entity_id uuid,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nextway_messaging_audit_workspace_lead_fk
    FOREIGN KEY (workspace_id, lead_id)
    REFERENCES public.nextway_leads(workspace_id, id) ON DELETE RESTRICT
);

CREATE INDEX nextway_messaging_authorizations_workspace_lead_idx
  ON public.nextway_messaging_authorizations (workspace_id, lead_id, created_at DESC);
CREATE INDEX nextway_messaging_sequences_workspace_lead_idx
  ON public.nextway_messaging_sequences (workspace_id, lead_id, created_at DESC);
CREATE INDEX nextway_messaging_jobs_due_idx
  ON public.nextway_messaging_jobs (workspace_id, status, scheduled_at);
CREATE INDEX nextway_messaging_jobs_lead_idx
  ON public.nextway_messaging_jobs (workspace_id, lead_id, created_at DESC);
CREATE INDEX nextway_messaging_events_workspace_lead_time_idx
  ON public.nextway_messaging_events (workspace_id, lead_id, occurred_at DESC);
CREATE INDEX nextway_messaging_audit_workspace_lead_time_idx
  ON public.nextway_messaging_audit (workspace_id, lead_id, created_at DESC);

ALTER TABLE public.nextway_messaging_authorizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nextway_messaging_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nextway_messaging_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nextway_messaging_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nextway_messaging_audit ENABLE ROW LEVEL SECURITY;

-- Read-only direct access for authenticated users. All writes are withheld until
-- the transactional RPC layer is implemented and independently reviewed.
REVOKE ALL ON TABLE
  public.nextway_messaging_authorizations,
  public.nextway_messaging_sequences,
  public.nextway_messaging_jobs,
  public.nextway_messaging_events,
  public.nextway_messaging_audit
FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT ON TABLE
  public.nextway_messaging_authorizations,
  public.nextway_messaging_sequences,
  public.nextway_messaging_jobs,
  public.nextway_messaging_events,
  public.nextway_messaging_audit
TO authenticated;

CREATE POLICY nextway_messaging_authorizations_workspace_read
  ON public.nextway_messaging_authorizations
  FOR SELECT TO authenticated
  USING (
    public.nextway_has_workspace_access(
      workspace_id,
      ARRAY['workspace_owner','workspace_admin','workspace_manager']::text[]
    )
  );

CREATE POLICY nextway_messaging_sequences_workspace_read
  ON public.nextway_messaging_sequences
  FOR SELECT TO authenticated
  USING (
    public.nextway_has_workspace_access(
      workspace_id,
      ARRAY['workspace_owner','workspace_admin','workspace_manager','workspace_member','workspace_viewer']::text[]
    )
  );

CREATE POLICY nextway_messaging_jobs_workspace_read
  ON public.nextway_messaging_jobs
  FOR SELECT TO authenticated
  USING (
    public.nextway_has_workspace_access(
      workspace_id,
      ARRAY['workspace_owner','workspace_admin','workspace_manager','workspace_member','workspace_viewer']::text[]
    )
  );

CREATE POLICY nextway_messaging_events_workspace_read
  ON public.nextway_messaging_events
  FOR SELECT TO authenticated
  USING (
    public.nextway_has_workspace_access(
      workspace_id,
      ARRAY['workspace_owner','workspace_admin','workspace_manager','workspace_member','workspace_viewer']::text[]
    )
  );

CREATE POLICY nextway_messaging_audit_admin_read
  ON public.nextway_messaging_audit
  FOR SELECT TO authenticated
  USING (
    public.nextway_has_workspace_access(
      workspace_id,
      ARRAY['workspace_owner','workspace_admin']::text[]
    )
  );

COMMENT ON TABLE public.nextway_messaging_authorizations IS
  'Versioned evidence of messaging authorization; revocations are retained, never deleted by the app.';
COMMENT ON TABLE public.nextway_messaging_sequences IS
  'Workspace-scoped messaging sequences. This migration does not enable dispatch.';
COMMENT ON TABLE public.nextway_messaging_jobs IS
  'Approved message drafts and schedule metadata. No provider credentials or browser dispatch.';
COMMENT ON TABLE public.nextway_messaging_events IS
  'Deduplicated inbound messaging events with minimized normalized payloads.';
COMMENT ON TABLE public.nextway_messaging_audit IS
  'Append-only messaging audit trail; application roles receive read-only access.';
