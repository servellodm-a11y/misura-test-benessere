create table if not exists public.nextway_personal_branding_campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  central_theme text not null default '',
  core_message text not null default '',
  visual_hook text not null default '',
  visual_brief text not null default '',
  start_date date,
  status text not null default 'draft' check (status in ('draft','planned','active','completed','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists nextway_personal_branding_campaigns_owner_idx
  on public.nextway_personal_branding_campaigns(owner_profile_id, created_at desc);

alter table public.nextway_personal_branding_posts
  add column if not exists campaign_id uuid references public.nextway_personal_branding_campaigns(id) on delete set null;

alter table public.nextway_personal_branding_campaigns enable row level security;
drop policy if exists nextway_personal_branding_campaigns_owner_select on public.nextway_personal_branding_campaigns;
create policy nextway_personal_branding_campaigns_owner_select on public.nextway_personal_branding_campaigns
  for select to authenticated using (owner_profile_id = auth.uid());
drop policy if exists nextway_personal_branding_campaigns_owner_insert on public.nextway_personal_branding_campaigns;
create policy nextway_personal_branding_campaigns_owner_insert on public.nextway_personal_branding_campaigns
  for insert to authenticated with check (owner_profile_id = auth.uid());
drop policy if exists nextway_personal_branding_campaigns_owner_update on public.nextway_personal_branding_campaigns;
create policy nextway_personal_branding_campaigns_owner_update on public.nextway_personal_branding_campaigns
  for update to authenticated using (owner_profile_id = auth.uid()) with check (owner_profile_id = auth.uid());

grant select, insert, update on public.nextway_personal_branding_campaigns to authenticated;
revoke all on public.nextway_personal_branding_campaigns from anon;
