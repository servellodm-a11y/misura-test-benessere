-- Ephemeral PostgreSQL fixture for NEXTWAY messaging integration tests.
-- These objects exist only inside the disposable GitHub Actions service database.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;

CREATE SCHEMA auth;
CREATE OR REPLACE FUNCTION auth.uid()
RETURNS uuid
LANGUAGE sql STABLE
AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
GRANT USAGE ON SCHEMA auth TO authenticated, anon;
GRANT EXECUTE ON FUNCTION auth.uid() TO PUBLIC;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  role text NOT NULL DEFAULT 'member'
);
CREATE TABLE public.nextway_workspaces (
  id uuid PRIMARY KEY
);
CREATE TABLE public.nextway_leads (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES public.nextway_workspaces(id),
  owner_profile_id uuid NOT NULL REFERENCES public.profiles(id),
  archived_at timestamptz,
  status text NOT NULL DEFAULT 'In valutazione',
  qualification text NOT NULL DEFAULT 'Qualificato',
  identity_check text NOT NULL,
  verified_at timestamptz,
  manual_reviewed_at timestamptz,
  manual_reviewed_by uuid REFERENCES public.profiles(id),
  category text NOT NULL
);
CREATE TABLE public.nextway_setter_conversations (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES public.nextway_workspaces(id),
  lead_id uuid NOT NULL,
  status text NOT NULL
);

CREATE OR REPLACE FUNCTION public.nextway_has_workspace_access(
  p_workspace_id uuid,
  p_allowed_roles text[]
) RETURNS boolean
LANGUAGE sql STABLE
AS $$
  SELECT nullif(current_setting('test.workspace_id', true), '')::uuid = p_workspace_id
     AND current_setting('test.workspace_role', true) = ANY(p_allowed_roles);
$$;
GRANT EXECUTE ON FUNCTION public.nextway_has_workspace_access(uuid, text[]) TO PUBLIC;

INSERT INTO public.profiles(id) VALUES
 ('10000000-0000-4000-8000-000000000001'),
 ('10000000-0000-4000-8000-000000000002');
INSERT INTO public.nextway_workspaces(id) VALUES
 ('20000000-0000-4000-8000-000000000001'),
 ('20000000-0000-4000-8000-000000000002');
INSERT INTO public.nextway_leads(
 id, workspace_id, owner_profile_id, identity_check, verified_at,
 manual_reviewed_at, manual_reviewed_by, category
) VALUES
 ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001','confirmed',now(),now(),
  '10000000-0000-4000-8000-000000000001','potential_partner'),
 ('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001','confirmed',now(),now(),
  '10000000-0000-4000-8000-000000000001','potential_partner'),
 ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000002','confirmed',now(),now(),
  '10000000-0000-4000-8000-000000000002','final_customer'),
 ('30000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001','confirmed',now(),now(),
  '10000000-0000-4000-8000-000000000001','potential_partner'),
 ('30000000-0000-4000-8000-000000000005','20000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001','confirmed',now(),now(),
  '10000000-0000-4000-8000-000000000001','potential_partner');
 ,('30000000-0000-4000-8000-000000000006','20000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001','confirmed',now(),now(),
  '10000000-0000-4000-8000-000000000001','potential_partner');
INSERT INTO public.nextway_setter_conversations(id,workspace_id,lead_id,status) VALUES
 ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
  '30000000-0000-4000-8000-000000000001','active');
GRANT SELECT ON public.profiles, public.nextway_workspaces,
 public.nextway_leads, public.nextway_setter_conversations TO authenticated;
GRANT UPDATE ON public.nextway_leads TO authenticated;
