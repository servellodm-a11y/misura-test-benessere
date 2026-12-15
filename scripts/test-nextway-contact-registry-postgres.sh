#!/usr/bin/env bash
set -euo pipefail

PG_CONTAINER="$(docker ps -q --filter "ancestor=postgres:17" | head -n1)"
: "\${PG_CONTAINER:?PostgreSQL service container not found}"
PSQL=(docker exec -i "$PG_CONTAINER" psql -U postgres -d nextway_test -X -v ON_ERROR_STOP=1)

"\${PSQL[@]}" <<'SQL'
CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY);
INSERT INTO auth.users(id)
SELECT id FROM public.profiles
ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION auth.role()
RETURNS text LANGUAGE sql STABLE
AS $$ SELECT nullif(current_setting('request.jwt.claim.role', true), '') $$;
GRANT USAGE ON SCHEMA auth TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION auth.role() TO PUBLIC;
GRANT SELECT ON auth.users TO authenticated, service_role;

ALTER TABLE public.nextway_leads ADD COLUMN IF NOT EXISTS source_url text;
ALTER TABLE public.nextway_leads ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.nextway_leads'::regclass
      AND conname='nextway_leads_id_owner_profile_unique'
  ) THEN
    ALTER TABLE public.nextway_leads
      ADD CONSTRAINT nextway_leads_id_owner_profile_unique UNIQUE (id, owner_profile_id);
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.nextway_prospect_identity_archive (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES public.nextway_workspaces(id),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id),
  canonical_url text NOT NULL,
  source_evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  public_contacts jsonb NOT NULL DEFAULT '{}'::jsonb,
  archive_status text NOT NULL DEFAULT 'seen',
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  seen_count integer NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS public.nextway_lead_email_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_profile_id uuid NOT NULL REFERENCES auth.users(id),
  lead_id uuid NOT NULL,
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (lead_id, owner_profile_id)
    REFERENCES public.nextway_leads(id, owner_profile_id)
);

UPDATE public.nextway_leads
SET source_url='https://example.org/prospect-one'
WHERE id='30000000-0000-4000-8000-000000000001';

INSERT INTO public.nextway_prospect_identity_archive (
  id, workspace_id, owner_user_id, canonical_url, source_evidence,
  public_contacts, archive_status
) VALUES (
  '50000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'https://example.org/prospect-one',
  '[{"url":"https://example.org/source","title":"Public profile","snippet":"Professional contact details","collected_at":"2026-12-15T08:00:00Z"}]'::jsonb,
  '{"emails":["public@example.org"],"phones":["+39 333 123 4567"],"whatsapp":["https://wa.me/393331234567"],"socials":["https://www.linkedin.com/in/example-person"]}'::jsonb,
  'seen'
), (
  '50000000-0000-4000-8000-000000000002',
  '20000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'https://example.org/prospect-two',
  '[{"url":"https://example.org/source-two","title":"Public profile two","snippet":"Social profile","collected_at":"2026-12-15T08:00:00Z"}]'::jsonb,
  '{"emails":[],"phones":[],"whatsapp":[],"socials":["https://www.instagram.com/example-person"]}'::jsonb,
  'seen'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.nextway_lead_email_contacts (
  owner_profile_id, lead_id, email, created_at
) VALUES (
  '10000000-0000-4000-8000-000000000001',
  '30000000-0000-4000-8000-000000000001',
  'manual@example.org',
  '2026-12-15T08:00:00Z'
)
ON CONFLICT DO NOTHING;

GRANT SELECT ON public.nextway_prospect_identity_archive TO authenticated, service_role;
SQL

"\${PSQL[@]}" < supabase/migrations/20261219100000_nextway_unified_contact_registry.sql
"\${PSQL[@]}" < supabase/migrations/20261219120000_nextway_contact_registry_backfill.sql
"\${PSQL[@]}" < supabase/migrations/20261219120000_nextway_contact_registry_backfill.sql

"\${PSQL[@]}" <<'SQL'
DO $$
DECLARE
  public_count integer;
  manual_count integer;
  unverified_count integer;
BEGIN
  SELECT count(*) INTO public_count
  FROM public.nextway_contact_points
  WHERE prospect_identity_id='50000000-0000-4000-8000-000000000001';
  IF public_count <> 4 THEN
    RAISE EXCEPTION 'expected 4 public contact points after backfill, got %', public_count;
  END IF;

  SELECT count(*) INTO manual_count
  FROM public.nextway_contact_points
  WHERE lead_id='30000000-0000-4000-8000-000000000001'
    AND normalized_value='manual@example.org'
    AND source_type='manual' AND verification_status='verified';
  IF manual_count <> 1 THEN
    RAISE EXCEPTION 'legacy manual email was not preserved as verified';
  END IF;

  SELECT count(*) INTO unverified_count
  FROM public.nextway_contact_points
  WHERE prospect_identity_id IN (
    '50000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000002'
  ) AND verification_status='unverified';
  IF unverified_count <> 5 THEN
    RAISE EXCEPTION 'public contacts must remain unverified; expected 5, got %', unverified_count;
  END IF;
END
$$;

SET request.jwt.claim.role = 'service_role';
SET test.workspace_id = '20000000-0000-4000-8000-000000000001';
SET test.workspace_role = 'workspace_owner';
SELECT public.nextway_sync_prospect_contact_points(
  '10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001',
  '50000000-0000-4000-8000-000000000001'
);
SELECT public.nextway_sync_prospect_contact_points(
  '10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001',
  '50000000-0000-4000-8000-000000000001'
);

DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n
  FROM public.nextway_contact_points
  WHERE prospect_identity_id='50000000-0000-4000-8000-000000000001';
  IF n <> 4 THEN RAISE EXCEPTION 'repeated prospect sync created duplicates: %', n; END IF;
END
$$;

UPDATE public.nextway_prospect_identity_archive
SET archive_status='acquired'
WHERE id='50000000-0000-4000-8000-000000000001';

DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n
  FROM public.nextway_contact_points
  WHERE prospect_identity_id='50000000-0000-4000-8000-000000000001'
    AND lead_id='30000000-0000-4000-8000-000000000001';
  IF n <> 4 THEN RAISE EXCEPTION 'acquired prospect contact points were not linked to CRM Lead: %', n; END IF;
END
$$;

SET request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
SET test.workspace_id = '20000000-0000-4000-8000-000000000001';
SET test.workspace_role = 'workspace_owner';
SET ROLE authenticated;
SELECT count(*) AS owner_visible_contacts
FROM public.nextway_contact_points
WHERE lead_id='30000000-0000-4000-8000-000000000001';
RESET ROLE;

SET request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';
SET test.workspace_id = '20000000-0000-4000-8000-000000000002';
SET test.workspace_role = 'workspace_owner';
SET ROLE authenticated;
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.nextway_contact_points;
  IF n <> 0 THEN RAISE EXCEPTION 'cross-owner RLS leak: % rows visible', n; END IF;
END
$$;
RESET ROLE;

SELECT 'NEXTWAY contact registry backfill and acquisition integration: PASS' AS result;
SQL
