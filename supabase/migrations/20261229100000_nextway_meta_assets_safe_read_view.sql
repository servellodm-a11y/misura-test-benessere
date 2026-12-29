-- Expose only non-secret Meta asset metadata to the authenticated owner's browser.
-- The underlying table remains service_role-only; encrypted tokens never reach PostgREST clients.
create or replace view public.nextway_meta_assets_public
with (security_barrier = true, security_invoker = true)
as
select
  owner_profile_id,
  external_id,
  name,
  asset_type
from public.nextway_meta_assets
where owner_profile_id = (select auth.uid());

revoke all on public.nextway_meta_assets_public from anon;
grant select on public.nextway_meta_assets_public to authenticated;

comment on view public.nextway_meta_assets_public is
  'Owner-scoped, non-secret Meta asset metadata for the NEXTWAY browser inbox. Never exposes encrypted access tokens.';
