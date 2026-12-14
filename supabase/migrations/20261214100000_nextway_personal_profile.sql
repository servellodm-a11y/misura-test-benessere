-- Profilo personale centralizzato NEXTWAY.
-- Nessun recapito telefonico o numero WhatsApp viene memorizzato o pubblicato.
create table if not exists public.nextway_personal_profile (
  owner_profile_id uuid primary key references public.profiles(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 120),
  public_email text not null default '' check (char_length(public_email) <= 254),
  linkedin_url text not null default '' check (char_length(linkedin_url) <= 500),
  facebook_url text not null default '' check (char_length(facebook_url) <= 500),
  instagram_url text not null default '' check (char_length(instagram_url) <= 500),
  calendly_url text not null default 'https://calendly.com/mimmo_servello' check (char_length(calendly_url) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.nextway_personal_profile enable row level security;
drop policy if exists nextway_personal_profile_select_owner on public.nextway_personal_profile;
create policy nextway_personal_profile_select_owner on public.nextway_personal_profile
  for select to authenticated
  using (owner_profile_id = (select auth.uid()) and public.nextway_is_profile_active());
drop policy if exists nextway_personal_profile_insert_owner on public.nextway_personal_profile;
create policy nextway_personal_profile_insert_owner on public.nextway_personal_profile
  for insert to authenticated
  with check (owner_profile_id = (select auth.uid()) and public.nextway_is_profile_active());
drop policy if exists nextway_personal_profile_update_owner on public.nextway_personal_profile;
create policy nextway_personal_profile_update_owner on public.nextway_personal_profile
  for update to authenticated
  using (owner_profile_id = (select auth.uid()) and public.nextway_is_profile_active())
  with check (owner_profile_id = (select auth.uid()) and public.nextway_is_profile_active());
grant select, insert, update on public.nextway_personal_profile to authenticated;
