-- NEXTWAY: allow workspace-scoped public evidence to enter review before Lead assignment.
-- Existing Lead-linked evidence remains unchanged. Unassigned records are excluded from
-- Setter context because the Setter query is scoped to a concrete Lead id.

ALTER TABLE public.nextway_lead_public_evidence
  ALTER COLUMN lead_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS nextway_lead_public_evidence_unassigned_idx
  ON public.nextway_lead_public_evidence (workspace_id, captured_at DESC)
  WHERE lead_id IS NULL;

COMMENT ON COLUMN public.nextway_lead_public_evidence.lead_id IS
  'Nullable while public evidence is awaiting human review and manual association to a Lead in the same workspace.';

