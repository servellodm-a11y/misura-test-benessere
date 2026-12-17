-- Company enrollment gate for Partner activation.
-- Applies only to Partner conversion requests; customer conversions are unchanged.
-- Each workspace can configure company-specific enrollment requirements.

create table if not exists public.nextway_workspace_company_requirements (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.nextway_workspaces(id) on delete cascade,
  company_key text not null check (company_key ~ '^[a-z0-9][a-z0-9_-]{1,63}$'),
  company_display_name text not null check (char_length(btrim(company_display_name)) between 2 and 120),
  requires_partner_id boolean not null default true,
  requires_proof_reference boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, company_key)
);

alter table public.nextway_workspace_company_requirements enable row level security;
revoke all on public.nextway_workspace_company_requirements from anon, authenticated;
grant all on public.nextway_workspace_company_requirements to service_role;
grant select, insert, update on public.nextway_workspace_company_requirements to authenticated;

create policy nextway_company_requirements_admin_read
on public.nextway_workspace_company_requirements
for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and p.role::text = 'platform_admin' and p.active = true
));

create policy nextway_company_requirements_admin_write
on public.nextway_workspace_company_requirements
for all to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and p.role::text = 'platform_admin' and p.active = true
))
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and p.role::text = 'platform_admin' and p.active = true
));

alter table public.nextway_lead_conversion_requests
  add column if not exists company_key text,
  add column if not exists company_partner_id text,
  add column if not exists enrollment_proof_reference text,
  add column if not exists enrollment_verified_at timestamptz,
  add column if not exists enrollment_verified_by uuid references public.profiles(id);

alter table public.nextway_lead_conversion_requests
  drop constraint if exists nextway_partner_enrollment_verification_complete;
alter table public.nextway_lead_conversion_requests
  add constraint nextway_partner_enrollment_verification_complete
  check (
    conversion_type <> 'partner'
    or status not in ('provisioning', 'activated')
    or (status = 'activated' and enrollment_verified_at is null)
    or (
      nullif(btrim(company_key), '') is not null
      and nullif(btrim(company_partner_id), '') is not null
      and nullif(btrim(enrollment_proof_reference), '') is not null
      and enrollment_verified_at is not null
      and enrollment_verified_by is not null
    )
  );

create or replace function public.nextway_guard_partner_company_enrollment()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  requirement public.nextway_workspace_company_requirements%rowtype;
begin
  if new.conversion_type <> 'partner'
     or new.status not in ('provisioning', 'activated') then
    return new;
  end if;

  if new.workspace_id is null or nullif(btrim(new.company_key), '') is null then
    raise exception 'Attivazione Partner bloccata: workspace e azienda commerciale devono essere configurati.';
  end if;

  select * into requirement
  from public.nextway_workspace_company_requirements
  where workspace_id = new.workspace_id
    and company_key = lower(btrim(new.company_key))
    and is_active = true;

  if not found then
    raise exception 'Attivazione Partner bloccata: requisiti di iscrizione dell’azienda non configurati per questo workspace.';
  end if;

  if requirement.requires_partner_id
     and nullif(btrim(new.company_partner_id), '') is null then
    raise exception 'Attivazione Partner bloccata: manca il codice identificativo Partner dell’azienda.';
  end if;

  if requirement.requires_proof_reference
     and nullif(btrim(new.enrollment_proof_reference), '') is null then
    raise exception 'Attivazione Partner bloccata: manca il riferimento alla conferma ufficiale di iscrizione.';
  end if;

  if new.enrollment_verified_at is null or new.enrollment_verified_by is null then
    raise exception 'Attivazione Partner bloccata: l’iscrizione aziendale non è stata verificata da un amministratore.';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = new.enrollment_verified_by
      and p.role::text = 'platform_admin'
      and p.active = true
  ) then
    raise exception 'Attivazione Partner bloccata: verificatore non autorizzato.';
  end if;

  new.company_key := lower(btrim(new.company_key));
  new.company_partner_id := btrim(new.company_partner_id);
  new.enrollment_proof_reference := btrim(new.enrollment_proof_reference);
  return new;
end;
$$;

drop trigger if exists nextway_partner_company_enrollment_guard
  on public.nextway_lead_conversion_requests;
create trigger nextway_partner_company_enrollment_guard
before insert or update of status, conversion_type, workspace_id, company_key,
  company_partner_id, enrollment_proof_reference, enrollment_verified_at,
  enrollment_verified_by
on public.nextway_lead_conversion_requests
for each row
execute function public.nextway_guard_partner_company_enrollment();

comment on table public.nextway_workspace_company_requirements is
  'Company-specific enrollment requirements before a Partner can be provisioned in NEXTWAY.';
comment on column public.nextway_lead_conversion_requests.company_partner_id is
  'Partner identifier issued by the external company; required before Partner activation.';
comment on column public.nextway_lead_conversion_requests.enrollment_proof_reference is
  'Reference to official enrollment confirmation; store a reference, not sensitive document contents.';
