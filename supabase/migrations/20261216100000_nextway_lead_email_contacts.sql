-- Gmail is filtered exclusively against manually confirmed Lead email addresses.
create unique index if not exists nextway_leads_id_owner_profile_uidx on public.nextway_leads(id, owner_profile_id);

create table if not exists public.nextway_lead_email_contacts (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  lead_id uuid not null references public.nextway_leads(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  constraint nextway_lead_email_contacts_email_valid check (
    email = lower(btrim(email))
    and length(email) between 6 and 254
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ),
  constraint nextway_lead_email_contacts_unique unique (owner_profile_id, lead_id, email),
  constraint nextway_lead_email_contacts_lead_owner_fk
    foreign key (lead_id, owner_profile_id)
    references public.nextway_leads(id, owner_profile_id) on delete cascade
);
create index if not exists nextway_lead_email_contacts_owner_email_idx
  on public.nextway_lead_email_contacts(owner_profile_id, email);
alter table public.nextway_lead_email_contacts enable row level security;
revoke all on public.nextway_lead_email_contacts from anon;
grant select, insert, delete on public.nextway_lead_email_contacts to authenticated;
drop policy if exists nextway_lead_email_contacts_select_owner on public.nextway_lead_email_contacts;
create policy nextway_lead_email_contacts_select_owner on public.nextway_lead_email_contacts
  for select to authenticated using (owner_profile_id = auth.uid());
drop policy if exists nextway_lead_email_contacts_insert_owner on public.nextway_lead_email_contacts;
create policy nextway_lead_email_contacts_insert_owner on public.nextway_lead_email_contacts
  for insert to authenticated with check (
    owner_profile_id = auth.uid()
    and exists (select 1 from public.nextway_leads l where l.id = lead_id and l.owner_profile_id = auth.uid())
  );
drop policy if exists nextway_lead_email_contacts_delete_owner on public.nextway_lead_email_contacts;
create policy nextway_lead_email_contacts_delete_owner on public.nextway_lead_email_contacts
  for delete to authenticated using (owner_profile_id = auth.uid());
