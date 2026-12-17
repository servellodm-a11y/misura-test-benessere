-- Partner self-registration through sponsor-issued NEXTWAY links.
-- Public submissions are isolated from CRM Leads and remain pending until an active
-- platform administrator verifies the Zinzino enrollment and explicitly approves.

create table if not exists public.nextway_partner_registration_links (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  owner_profile_id uuid not null references public.profiles(id),
  sponsor_profile_id uuid not null references public.profiles(id),
  workspace_id uuid not null references public.nextway_workspaces(id),
  sponsor_company_key text not null check (sponsor_company_key ~ '^[a-z0-9][a-z0-9_-]{1,63}$'),
  sponsor_company_partner_id text not null check (char_length(btrim(sponsor_company_partner_id)) between 2 and 80),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid not null references public.profiles(id)
);

create table if not exists public.nextway_partner_registration_requests (
  id uuid primary key default gen_random_uuid(),
  registration_link_id uuid not null references public.nextway_partner_registration_links(id),
  owner_profile_id uuid not null references public.profiles(id),
  sponsor_profile_id uuid not null references public.profiles(id),
  workspace_id uuid not null references public.nextway_workspaces(id),
  full_name text not null check (char_length(btrim(full_name)) between 2 and 160),
  email text not null check (char_length(btrim(email)) between 5 and 254),
  phone text,
  company_key text not null,
  company_partner_id text not null check (char_length(btrim(company_partner_id)) between 2 and 80),
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  review_notes text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  activation_user_id uuid references auth.users(id),
  activated_at timestamptz,
  constraint nextway_partner_registration_email_normalized
    check (email = lower(btrim(email)))
);

create index if not exists nextway_partner_registration_requests_owner_status_idx
  on public.nextway_partner_registration_requests(owner_profile_id, status, created_at desc);
create index if not exists nextway_partner_registration_requests_workspace_idx
  on public.nextway_partner_registration_requests(workspace_id, created_at desc);
create unique index if not exists nextway_partner_registration_active_email_uidx
  on public.nextway_partner_registration_requests(lower(email))
  where status in ('pending','approved');

alter table public.nextway_partner_registration_links enable row level security;
alter table public.nextway_partner_registration_requests enable row level security;

revoke all on public.nextway_partner_registration_links from anon, authenticated;
revoke all on public.nextway_partner_registration_requests from anon, authenticated;
grant all on public.nextway_partner_registration_links to service_role;
grant all on public.nextway_partner_registration_requests to service_role;

grant select, insert, update on public.nextway_partner_registration_links to authenticated;
grant select, update on public.nextway_partner_registration_requests to authenticated;

create policy nextway_partner_registration_links_admin
on public.nextway_partner_registration_links
for all to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and p.role::text = 'platform_admin' and p.active = true
))
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and p.role::text = 'platform_admin' and p.active = true
));

create policy nextway_partner_registration_requests_admin_read
on public.nextway_partner_registration_requests
for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and p.role::text = 'platform_admin' and p.active = true
));

create policy nextway_partner_registration_requests_admin_update
on public.nextway_partner_registration_requests
for update to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and p.role::text = 'platform_admin' and p.active = true
))
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and p.role::text = 'platform_admin' and p.active = true
));

create or replace function public.nextway_guard_partner_registration_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if old.status <> 'pending'
     or new.status not in ('approved','rejected')
     or auth.uid() is null
     or new.reviewed_by is distinct from auth.uid()
     or new.reviewed_at is null
     or not exists (
       select 1 from public.profiles p
       where p.id = auth.uid() and p.role::text = 'platform_admin' and p.active = true
     ) then
    raise exception 'La richiesta Partner può essere approvata o rifiutata soltanto da un amministratore attivo.';
  end if;
  if new.status = 'rejected' and nullif(btrim(new.review_notes), '') is null then
    raise exception 'Il motivo del rifiuto è obbligatorio.';
  end if;
  if new.id is distinct from old.id
     or new.registration_link_id is distinct from old.registration_link_id
     or new.owner_profile_id is distinct from old.owner_profile_id
     or new.sponsor_profile_id is distinct from old.sponsor_profile_id
     or new.workspace_id is distinct from old.workspace_id
     or new.full_name is distinct from old.full_name
     or new.email is distinct from old.email
     or new.phone is distinct from old.phone
     or new.company_key is distinct from old.company_key
     or new.company_partner_id is distinct from old.company_partner_id
     or new.created_at is distinct from old.created_at then
    raise exception 'I dati originari della richiesta di registrazione sono immutabili.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists nextway_partner_registration_review_guard
  on public.nextway_partner_registration_requests;
create trigger nextway_partner_registration_review_guard
before update on public.nextway_partner_registration_requests
for each row execute function public.nextway_guard_partner_registration_review();

comment on table public.nextway_partner_registration_links is
  'Sponsor-issued, revocable links for prospective NEXTWAY Partner self-registration.';
comment on table public.nextway_partner_registration_requests is
  'Public Partner registration submissions; isolated from CRM Leads and pending explicit admin review.';
