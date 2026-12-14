-- Gmail conversations can be recorded in the CRM timeline only by an explicit user action.
-- Store minimal metadata/snippet, never a full Gmail message body or OAuth material.
ALTER TABLE public.nextway_lead_activities
  ADD COLUMN source_system text,
  ADD COLUMN source_external_id text;

ALTER TABLE public.nextway_lead_activities
  ADD CONSTRAINT nextway_lead_activities_source_pair_check
  CHECK (
    (source_system IS NULL AND source_external_id IS NULL)
    OR
    (source_system = 'gmail' AND source_external_id IS NOT NULL
      AND length(btrim(source_external_id)) BETWEEN 1 AND 200)
  );

CREATE UNIQUE INDEX nextway_lead_activities_external_source_unique
  ON public.nextway_lead_activities (owner_profile_id, source_system, source_external_id)
  WHERE source_system IS NOT NULL AND source_external_id IS NOT NULL;

COMMENT ON COLUMN public.nextway_lead_activities.source_system IS
  'Origin of a manually imported CRM activity; currently only gmail is supported.';
COMMENT ON COLUMN public.nextway_lead_activities.source_external_id IS
  'Provider thread identifier used for owner-scoped idempotency; contains no message content.';
