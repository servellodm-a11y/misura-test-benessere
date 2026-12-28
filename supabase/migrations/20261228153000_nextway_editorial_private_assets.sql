-- NEXTWAY Editorial Agent: private image storage and per-channel asset references.
alter table public.nextway_editorial_cycles
  add column if not exists image_assets jsonb not null default '{}'::jsonb;

alter table public.nextway_editorial_variants
  add column if not exists image_asset_path text;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('nextway-editorial-assets','nextway-editorial-assets',false,5242880,array['image/png'])
on conflict (id) do update set
  public=false,
  file_size_limit=5242880,
  allowed_mime_types=array['image/png'];

drop policy if exists nextway_editorial_assets_owner_select on storage.objects;
create policy nextway_editorial_assets_owner_select
on storage.objects for select to authenticated
using (bucket_id='nextway-editorial-assets' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists nextway_editorial_assets_owner_insert on storage.objects;
create policy nextway_editorial_assets_owner_insert
on storage.objects for insert to authenticated
with check (bucket_id='nextway-editorial-assets' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists nextway_editorial_assets_owner_update on storage.objects;
create policy nextway_editorial_assets_owner_update
on storage.objects for update to authenticated
using (bucket_id='nextway-editorial-assets' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check (bucket_id='nextway-editorial-assets' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists nextway_editorial_assets_owner_delete on storage.objects;
create policy nextway_editorial_assets_owner_delete
on storage.objects for delete to authenticated
using (bucket_id='nextway-editorial-assets' and (storage.foldername(name))[1]=(select auth.uid())::text);

comment on column public.nextway_editorial_cycles.image_assets is
  'Private Storage object paths keyed by format (square/landscape); never public URLs.';
comment on column public.nextway_editorial_variants.image_asset_path is
  'Private Storage object path for this channel variant; no public publication URL.';
