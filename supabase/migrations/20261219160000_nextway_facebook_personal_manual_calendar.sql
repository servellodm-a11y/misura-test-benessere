-- NEXTWAY: manual publishing calendar for the user's personal Facebook profile.
-- No Meta API integration, provider dispatch, or automatic publishing is enabled.
create table if not exists public.nextway_facebook_personal_posts (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(btrim(content)) between 1 and 5000),
  scheduled_at timestamptz not null,
  timezone text not null default 'Europe/Rome',
  status text not null default 'draft' check (status in ('draft','scheduled','published','cancelled')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nextway_facebook_personal_posts_published_state
    check ((status = 'published' and published_at is not null) or (status <> 'published' and published_at is null))
);
create index if not exists nextway_facebook_personal_posts_owner_schedule_idx
  on public.nextway_facebook_personal_posts (owner_profile_id, scheduled_at desc);
alter table public.nextway_facebook_personal_posts enable row level security;
drop policy if exists nextway_facebook_personal_posts_owner_select on public.nextway_facebook_personal_posts;
create policy nextway_facebook_personal_posts_owner_select on public.nextway_facebook_personal_posts
  for select to authenticated using (owner_profile_id = auth.uid());
drop policy if exists nextway_facebook_personal_posts_owner_insert on public.nextway_facebook_personal_posts;
create policy nextway_facebook_personal_posts_owner_insert on public.nextway_facebook_personal_posts
  for insert to authenticated with check (owner_profile_id = auth.uid());
drop policy if exists nextway_facebook_personal_posts_owner_update on public.nextway_facebook_personal_posts;
create policy nextway_facebook_personal_posts_owner_update on public.nextway_facebook_personal_posts
  for update to authenticated using (owner_profile_id = auth.uid()) with check (owner_profile_id = auth.uid());
grant select, insert, update on public.nextway_facebook_personal_posts to authenticated;
revoke all on public.nextway_facebook_personal_posts from anon;
comment on table public.nextway_facebook_personal_posts is
  'Private personal Facebook publishing calendar. Posts are manually published by the owner in Facebook; NEXTWAY never dispatches them.';
