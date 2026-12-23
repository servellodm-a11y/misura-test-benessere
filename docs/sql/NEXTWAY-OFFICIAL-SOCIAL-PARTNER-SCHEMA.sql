-- NEXTWAY OFFICIAL: supplementary schema for Instagram Unified OAuth + Partner Registration.
-- PREPARED ONLY. DO NOT EXECUTE without explicit approval for the official project.
-- Derived from live TEST catalog; no rows, tokens, links, or requests are copied.
-- Complements docs/sql/NEXTWAY-OFFICIAL-SCHEMA-ALIGNMENT.sql.

begin;

-- Instagram Unified OAuth: server-side storage only; access tokens remain encrypted.
create table if not exists public.nextway_instagram_unified_oauth_states (
 state_hash text primary key,
 owner_profile_id uuid not null references public.profiles(id) on delete cascade,
 expires_at timestamptz not null,
 consumed_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists nextway_instagram_unified_oauth_states_expiry_idx
 on public.nextway_instagram_unified_oauth_states(expires_at) where consumed_at is null;

create table if not exists public.nextway_instagram_unified_connections (
 owner_profile_id uuid primary key references public.profiles(id) on delete cascade,
 app_scoped_user_id text not null,
 client_business_id text not null,
 config_id text not null,
 access_token_ciphertext text not null,
 access_token_iv text not null,
 connected_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create table if not exists public.nextway_instagram_unified_assets (
 id uuid primary key default gen_random_uuid(),
 owner_profile_id uuid not null references public.profiles(id) on delete cascade,
 external_id text not null,
 username text,
 discovered_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint nextway_instagram_unified_assets_owner_external_key unique(owner_profile_id,external_id)
);

alter table public.nextway_instagram_unified_oauth_states enable row level security;
alter table public.nextway_instagram_unified_connections enable row level security;
alter table public.nextway_instagram_unified_assets enable row level security;
revoke all on public.nextway_instagram_unified_oauth_states from public,anon,authenticated;
revoke all on public.nextway_instagram_unified_connections from public,anon,authenticated;
revoke all on public.nextway_instagram_unified_assets from public,anon,authenticated;
grant all on public.nextway_instagram_unified_oauth_states to service_role;
grant all on public.nextway_instagram_unified_connections to service_role;
grant all on public.nextway_instagram_unified_assets to service_role;

-- Workspace/company requirements. Only active platform admins may manage through Data API.
create table if not exists public.nextway_workspace_company_requirements (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.nextway_workspaces(id) on delete cascade,
 company_key text not null check(company_key ~ '^[a-z0-9][a-z0-9_-]{1,63}$'),
 company_display_name text not null check(char_length(btrim(company_display_name)) between 2 and 120),
 requires_partner_id boolean not null default true,
 requires_proof_reference boolean not null default true,
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint nextway_workspace_company_requirements_workspace_company_key unique(workspace_id,company_key)
);
alter table public.nextway_workspace_company_requirements enable row level security;
drop policy if exists nextway_company_requirements_admin_read on public.nextway_workspace_company_requirements;
create policy nextway_company_requirements_admin_read on public.nextway_workspace_company_requirements
 for select to authenticated using(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='platform_admin' and p.active is true));
drop policy if exists nextway_company_requirements_admin_write on public.nextway_workspace_company_requirements;
create policy nextway_company_requirements_admin_write on public.nextway_workspace_company_requirements
 for all to authenticated using(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='platform_admin' and p.active is true))
 with check(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='platform_admin' and p.active is true));
revoke all on public.nextway_workspace_company_requirements from anon,authenticated;
grant select,insert,update,delete on public.nextway_workspace_company_requirements to authenticated;
grant all on public.nextway_workspace_company_requirements to service_role;

-- Registration links: only token SHA-256 hash is stored; raw invite token is never persisted.
create table if not exists public.nextway_partner_registration_links (
 id uuid primary key default gen_random_uuid(),
 token_hash text not null unique check(token_hash ~ '^[a-f0-9]{64}$'),
 owner_profile_id uuid not null references public.profiles(id),
 sponsor_profile_id uuid not null references public.profiles(id),
 workspace_id uuid not null references public.nextway_workspaces(id),
 sponsor_company_key text not null check(sponsor_company_key ~ '^[a-z0-9][a-z0-9_-]{1,63}$'),
 sponsor_company_partner_id text not null check(char_length(btrim(sponsor_company_partner_id)) between 2 and 80),
 created_at timestamptz not null default now(),
 expires_at timestamptz,
 revoked_at timestamptz,
 created_by uuid not null references public.profiles(id)
);
create index if not exists nextway_partner_registration_links_owner_idx
 on public.nextway_partner_registration_links(owner_profile_id,created_at desc);
create index if not exists nextway_partner_registration_links_workspace_idx
 on public.nextway_partner_registration_links(workspace_id,created_at desc);
alter table public.nextway_partner_registration_links enable row level security;
drop policy if exists nextway_partner_registration_links_admin on public.nextway_partner_registration_links;
create policy nextway_partner_registration_links_admin on public.nextway_partner_registration_links
 for all to authenticated using(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='platform_admin' and p.active is true))
 with check(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='platform_admin' and p.active is true));
revoke all on public.nextway_partner_registration_links from anon,authenticated;
grant select,insert,update,delete on public.nextway_partner_registration_links to authenticated;
grant all on public.nextway_partner_registration_links to service_role;

-- Registration requests: normalized email and controlled status lifecycle.
create table if not exists public.nextway_partner_registration_requests (
 id uuid primary key default gen_random_uuid(),
 registration_link_id uuid not null references public.nextway_partner_registration_links(id),
 owner_profile_id uuid not null references public.profiles(id),
 sponsor_profile_id uuid not null references public.profiles(id),
 workspace_id uuid not null references public.nextway_workspaces(id),
 full_name text not null check(char_length(btrim(full_name)) between 2 and 160),
 email text not null check(char_length(btrim(email)) between 5 and 254),
 phone text,
 company_key text not null,
 company_partner_id text not null check(char_length(btrim(company_partner_id)) between 2 and 80),
 status text not null default 'pending' check(status in ('pending','approved','provisioning','activated','rejected')),
 review_notes text,
 reviewed_by uuid references public.profiles(id),
 reviewed_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 activation_user_id uuid references auth.users(id),
 activated_at timestamptz,
 activation_claim_token uuid,
 activation_claimed_at timestamptz,
 constraint nextway_partner_registration_email_normalized check(email=lower(btrim(email)))
);
create index if not exists nextway_partner_registration_requests_owner_idx
 on public.nextway_partner_registration_requests(owner_profile_id,created_at desc);
create index if not exists nextway_partner_registration_requests_status_idx
 on public.nextway_partner_registration_requests(status,created_at desc);
alter table public.nextway_partner_registration_requests enable row level security;
drop policy if exists nextway_partner_registration_requests_admin_read on public.nextway_partner_registration_requests;
create policy nextway_partner_registration_requests_admin_read on public.nextway_partner_registration_requests
 for select to authenticated using(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='platform_admin' and p.active is true));
drop policy if exists nextway_partner_registration_requests_admin_update on public.nextway_partner_registration_requests;
create policy nextway_partner_registration_requests_admin_update on public.nextway_partner_registration_requests
 for update to authenticated using(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='platform_admin' and p.active is true))
 with check(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='platform_admin' and p.active is true));
revoke all on public.nextway_partner_registration_requests from anon,authenticated;
grant select,update on public.nextway_partner_registration_requests to authenticated;
grant all on public.nextway_partner_registration_requests to service_role;

-- Service-role-only RPC used to release a failed/incomplete activation claim.
create or replace function public.nextway_release_partner_registration_activation(p_request_id uuid,p_claim_token uuid)
 returns boolean language plpgsql security definer set search_path=pg_catalog,public as $function$
begin
 if coalesce(auth.jwt()->>'role','') <> 'service_role' then
  raise exception 'Operazione riservata al servizio di provisioning.';
 end if;
 update public.nextway_partner_registration_requests
 set status='approved',activation_claim_token=null,activation_claimed_at=null
 where id=p_request_id and status='provisioning' and activation_claim_token=p_claim_token;
 return found;
end;
$function$;
revoke all on function public.nextway_release_partner_registration_activation(uuid,uuid) from public,anon,authenticated;
grant execute on function public.nextway_release_partner_registration_activation(uuid,uuid) to service_role;

commit;
