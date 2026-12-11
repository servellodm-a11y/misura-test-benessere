-- NEXTWAY public evidence archive for Lead-level message context.
-- Stores only public/professional context; sensitive health traits are not a signal type.
-- No crawler, external provider, AI call, or message dispatch is enabled by this migration.

-- PostgreSQL requires a unique key over the referenced composite columns.
-- Lead id remains globally unique; this index additionally supports enforcing
-- that each evidence row's workspace matches the workspace assigned to its Lead.
CREATE UNIQUE INDEX IF NOT EXISTS nextway_leads_workspace_id_id_uidx
  ON public.nextway_leads (workspace_id, id);

CREATE TABLE public.nextway_lead_public_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.nextway_workspaces(id) ON DELETE RESTRICT,
  lead_id uuid NOT NULL,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  source_type text NOT NULL
    CHECK (source_type IN ('public_post','public_comment','public_profile','public_article','manual_note')),
  source_url text
    CHECK (source_url IS NULL OR (source_url ~* '^https?://' AND length(source_url) <= 2048)),
  source_label text NOT NULL CHECK (length(btrim(source_label)) BETWEEN 1 AND 180),
  published_at timestamptz,
  captured_at timestamptz NOT NULL DEFAULT now(),
  excerpt text NOT NULL CHECK (length(btrim(excerpt)) BETWEEN 1 AND 3000),
  signal_type text NOT NULL
    CHECK (signal_type IN (
      'professional_activity',
      'product_or_service_promotion',
      'collaboration_interest',
      'career_or_income_interest',
      'business_development',
      'topic_engagement',
      'other_public_context'
    )),
  relevance_note text
    CHECK (relevance_note IS NULL OR length(relevance_note) <= 500),
  confidence text NOT NULL DEFAULT 'unreviewed'
    CHECK (confidence IN ('unreviewed','low','medium','high')),
  review_status text NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending','verified','rejected')),
  sensitive_data_excluded boolean NOT NULL DEFAULT false,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nextway_lead_public_evidence_workspace_lead_fk
    FOREIGN KEY (workspace_id, lead_id)
    REFERENCES public.nextway_leads(workspace_id, id) ON DELETE CASCADE,
  CONSTRAINT nextway_lead_public_evidence_sensitivity_check
    CHECK (review_status <> 'verified' OR sensitive_data_excluded IS TRUE),
  CONSTRAINT nextway_lead_public_evidence_review_check
    CHECK (
      (review_status IN ('verified','rejected') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
      OR (review_status = 'pending' AND reviewed_by IS NULL AND reviewed_at IS NULL)
    )
);

CREATE INDEX nextway_lead_public_evidence_lead_time_idx
  ON public.nextway_lead_public_evidence (workspace_id, lead_id, captured_at DESC);
CREATE INDEX nextway_lead_public_evidence_review_idx
  ON public.nextway_lead_public_evidence (workspace_id, lead_id, review_status, confidence);

-- Any edit to source content invalidates a prior human verification.
-- The modified record must be reviewed again before the Setter can consume it.
CREATE OR REPLACE FUNCTION public.nextway_reset_lead_evidence_review()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $
BEGIN
  IF OLD.review_status = 'verified'
    AND ROW(
      NEW.source_type, NEW.source_url, NEW.source_label, NEW.published_at,
      NEW.excerpt, NEW.signal_type, NEW.relevance_note, NEW.confidence
    ) IS DISTINCT FROM ROW(
      OLD.source_type, OLD.source_url, OLD.source_label, OLD.published_at,
      OLD.excerpt, OLD.signal_type, OLD.relevance_note, OLD.confidence
    )
  THEN
    NEW.review_status := 'pending';
    NEW.reviewed_by := NULL;
    NEW.reviewed_at := NULL;
    NEW.sensitive_data_excluded := FALSE;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$;

REVOKE ALL ON FUNCTION public.nextway_reset_lead_evidence_review() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nextway_reset_lead_evidence_review() TO authenticated, service_role;

CREATE TRIGGER nextway_lead_evidence_review_reset
BEFORE UPDATE ON public.nextway_lead_public_evidence
FOR EACH ROW EXECUTE FUNCTION public.nextway_reset_lead_evidence_review();

ALTER TABLE public.nextway_lead_public_evidence ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.nextway_lead_public_evidence FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.nextway_lead_public_evidence TO authenticated;
-- The AI Setter Edge Function uses the service role and only needs read access.
GRANT SELECT ON TABLE public.nextway_lead_public_evidence TO service_role;

CREATE POLICY nextway_lead_public_evidence_workspace_read
  ON public.nextway_lead_public_evidence
  FOR SELECT TO authenticated
  USING (
    public.nextway_has_workspace_access(
      workspace_id,
      ARRAY['workspace_owner','workspace_admin','workspace_manager','workspace_member','workspace_viewer']::text[]
    )
  );

CREATE POLICY nextway_lead_public_evidence_workspace_insert
  ON public.nextway_lead_public_evidence
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND review_status = 'pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
    AND sensitive_data_excluded IS FALSE
    AND public.nextway_has_workspace_access(
      workspace_id,
      ARRAY['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
    )
  );

CREATE POLICY nextway_lead_public_evidence_workspace_update
  ON public.nextway_lead_public_evidence
  FOR UPDATE TO authenticated
  USING (
    public.nextway_has_workspace_access(
      workspace_id,
      ARRAY['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
    )
    AND (
      created_by = (SELECT auth.uid())
      OR public.nextway_has_workspace_access(
        workspace_id, ARRAY['workspace_owner','workspace_admin','workspace_manager']::text[]
      )
    )
  )
  WITH CHECK (
    public.nextway_has_workspace_access(
      workspace_id,
      ARRAY['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
    )
    AND (
      created_by = (SELECT auth.uid())
      OR public.nextway_has_workspace_access(
        workspace_id, ARRAY['workspace_owner','workspace_admin','workspace_manager']::text[]
      )
    )
    AND (
      (review_status IN ('verified','rejected') AND reviewed_by = (SELECT auth.uid()) AND reviewed_at IS NOT NULL)
      OR (review_status = 'pending' AND reviewed_by IS NULL AND reviewed_at IS NULL)
    )
    AND (review_status <> 'verified' OR sensitive_data_excluded IS TRUE)
  );

CREATE POLICY nextway_lead_public_evidence_workspace_delete
  ON public.nextway_lead_public_evidence
  FOR DELETE TO authenticated
  USING (
    public.nextway_has_workspace_access(
      workspace_id,
      ARRAY['workspace_owner','workspace_admin','workspace_manager']::text[]
    )
    OR (
      created_by = (SELECT auth.uid())
      AND public.nextway_has_workspace_access(
        workspace_id, ARRAY['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
      )
    )
  );

COMMENT ON TABLE public.nextway_lead_public_evidence IS
  'Workspace-scoped, source-linked public/professional evidence for contextual Lead drafts. Not a health profiling store; no automated collection or AI processing is enabled.';
COMMENT ON COLUMN public.nextway_lead_public_evidence.excerpt IS
  'Short public-source excerpt or manually entered context. Do not store health conditions, symptoms, diagnoses, or other sensitive personal data.';
COMMENT ON COLUMN public.nextway_lead_public_evidence.signal_type IS
  'Non-sensitive professional/commercial context only; health-condition targeting is intentionally excluded.';
