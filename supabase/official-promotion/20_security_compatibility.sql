-- Security compatibility for the official database.
-- Run after the Meta inbox tables have been created by the canonical migration.
-- Authenticated users can read only their own non-secret Meta asset metadata.
-- Encrypted token columns remain unavailable to anon/authenticated.

alter table public.nextway_meta_assets enable row level security;

drop policy if exists nextway_meta_assets_owner_select on public.nextway_meta_assets;
create policy nextway_meta_assets_owner_select
on public.nextway_meta_assets
for select to authenticated
using (owner_profile_id=(select auth.uid()));

revoke select on table public.nextway_meta_assets from anon,authenticated;
grant select (owner_profile_id,external_id,name,asset_type)
on table public.nextway_meta_assets to authenticated;

create or replace view public.nextway_meta_assets_public
with (security_barrier=true,security_invoker=true)
as
select owner_profile_id,external_id,name,asset_type
from public.nextway_meta_assets
where owner_profile_id=(select auth.uid());

revoke all on public.nextway_meta_assets_public from anon;
grant select on public.nextway_meta_assets_public to authenticated;

-- The social-link ownership policies must use the now owner-scoped, column-limited
-- base-table access. They must not grant access to encrypted token columns.
drop policy if exists nextway_social_links_owner_insert on public.nextway_social_conversation_links;
create policy nextway_social_links_owner_insert
on public.nextway_social_conversation_links
for insert to authenticated
with check (
  owner_profile_id=(select auth.uid())
  and exists (
    select 1 from public.nextway_meta_assets a
    where a.owner_profile_id=(select auth.uid())
      and a.external_id=provider_account_id
  )
);

drop policy if exists nextway_social_links_owner_update on public.nextway_social_conversation_links;
create policy nextway_social_links_owner_update
on public.nextway_social_conversation_links
for update to authenticated
using (owner_profile_id=(select auth.uid()))
with check (
  owner_profile_id=(select auth.uid())
  and exists (
    select 1 from public.nextway_meta_assets a
    where a.owner_profile_id=(select auth.uid())
      and a.external_id=provider_account_id
  )
);

-- Notification read state is the only mutable field exposed to the browser.
grant update (read_at) on public.nextway_notifications to authenticated;
