-- NEXTWAY unified contact registry: one provenance-aware record for prospect and CRM contacts.
begin;

create table if not exists public.nextway_contact_points (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references auth.users(id) on delete cascade,
  workspace_id uuid references public.nextway_workspaces(id) on delete restrict,
  prospect_identity_id uuid references public.nextway_prospect_identity_archive(id) on delete cascade,
  lead_id uuid,
  contact_type text not null check (contact_type in (
    'email','phone','whatsapp','linkedin','facebook','instagram','website','social_profile'
  )),
  display_value text not null check (length(btrim(display_value)) between 1 and 500),
  normalized_value text not null check (length(btrim(normalized_value)) between 1 and 500),
  source_type text not null default 'public_source' check (source_type in ('public_source','manual')),
  source_url text,
  source_title text,
  source_snippet text,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','verified','rejected')),
  verified_at timestamptz,
  verified_by uuid references auth.users(id) on delete set null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nextway_contact_points_parent_check
    check ((prospect_identity_id is not null and workspace_id is not null) or lead_id is not null),
  constraint nextway_contact_points_source_url_check
    check (source_url is null or source_url ~* '^https?://(\[[0-9a-f:.]+\]|[a-z0-9.-]+)(:[0-9]{1,5})?([/?#]|$)')
);

create unique index if not exists nextway_contact_points_prospect_uidx
  on public.nextway_contact_points(owner_profile_id, prospect_identity_id, contact_type, normalized_value)
  where prospect_identity_id is not null;
create index if not exists nextway_contact_points_lead_idx
  on public.nextway_contact_points(owner_profile_id, lead_id, contact_type, verification_status)
  where lead_id is not null;
create unique index if not exists nextway_contact_points_lead_uidx
  on public.nextway_contact_points(owner_profile_id, lead_id, contact_type, normalized_value)
  where lead_id is not null;
create index if not exists nextway_contact_points_workspace_idx
  on public.nextway_contact_points(workspace_id, last_seen_at desc);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'nextway_contact_points_lead_owner_fk'
      and conrelid = 'public.nextway_contact_points'::regclass
  ) then
    alter table public.nextway_contact_points
      add constraint nextway_contact_points_lead_owner_fk
      foreign key (lead_id, owner_profile_id)
      references public.nextway_leads(id, owner_profile_id) on delete cascade;
  end if;
end;
$$;

alter table public.nextway_contact_points enable row level security;
revoke all on public.nextway_contact_points from public, anon;
grant select, insert, delete on public.nextway_contact_points to authenticated;
grant update (display_value, source_type, source_url, verification_status, verified_at, verified_by, updated_at) on public.nextway_contact_points to authenticated;
grant all on public.nextway_contact_points to service_role;

drop policy if exists nextway_contact_points_owner_select on public.nextway_contact_points;
create policy nextway_contact_points_owner_select on public.nextway_contact_points
  for select to authenticated
  using (
    owner_profile_id = auth.uid()
    and (
      exists (
        select 1 from public.nextway_prospect_identity_archive a
        where a.id = prospect_identity_id and a.owner_user_id = auth.uid()
          and a.workspace_id = nextway_contact_points.workspace_id
          and public.nextway_has_workspace_access(
            a.workspace_id,
            array['workspace_owner','workspace_admin','workspace_manager','workspace_member','workspace_viewer']::text[]
          )
      )
      or exists (
        select 1 from public.nextway_leads l
        where l.id = lead_id and l.owner_profile_id = auth.uid()
      )
    )
  );

drop policy if exists nextway_contact_points_owner_insert on public.nextway_contact_points;
create policy nextway_contact_points_owner_insert on public.nextway_contact_points
  for insert to authenticated
  with check (
    owner_profile_id = auth.uid()
    and source_type = 'manual'
    and verification_status = 'verified'
    and verified_by = auth.uid()
    and exists (
      select 1 from public.nextway_leads l
      where l.id = lead_id and l.owner_profile_id = auth.uid()
        and l.workspace_id is not distinct from nextway_contact_points.workspace_id
    )
  );

drop policy if exists nextway_contact_points_owner_update on public.nextway_contact_points;
create policy nextway_contact_points_owner_update on public.nextway_contact_points
  for update to authenticated
  using (
    owner_profile_id = auth.uid()
    and exists (
      select 1 from public.nextway_leads l
      where l.id = lead_id and l.owner_profile_id = auth.uid()
    )
  )
  with check (
    owner_profile_id = auth.uid()
    and verified_by = auth.uid()
    and exists (
      select 1 from public.nextway_leads l
      where l.id = lead_id and l.owner_profile_id = auth.uid()
        and l.workspace_id is not distinct from nextway_contact_points.workspace_id
    )
  );

drop policy if exists nextway_contact_points_owner_delete on public.nextway_contact_points;
create policy nextway_contact_points_owner_delete on public.nextway_contact_points
  for delete to authenticated
  using (
    owner_profile_id = auth.uid()
    and exists (
      select 1 from public.nextway_leads l
      where l.id = lead_id and l.owner_profile_id = auth.uid()
    )
  );


-- Preserve manually registered email contacts while moving Gmail to the shared registry.
insert into public.nextway_contact_points (
  owner_profile_id, workspace_id, lead_id, contact_type, display_value, normalized_value,
  source_type, source_url, source_title, verification_status, verified_at, verified_by,
  first_seen_at, last_seen_at
)
select
  old.owner_profile_id, lead.workspace_id, old.lead_id, 'email', old.email, lower(btrim(old.email)),
  'manual', lead.source_url, 'Indirizzo email confermato manualmente prima del registro unico',
  'verified', old.created_at, old.owner_profile_id, old.created_at, old.created_at
from public.nextway_lead_email_contacts old
join public.nextway_leads lead
  on lead.id = old.lead_id and lead.owner_profile_id = old.owner_profile_id
on conflict (owner_profile_id, lead_id, contact_type, normalized_value)
  where lead_id is not null
do nothing;

create or replace function public.nextway_sync_prospect_contact_points(
  p_actor_id uuid,
  p_workspace_id uuid,
  p_identity_id uuid
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_identity public.nextway_prospect_identity_archive%rowtype;
  v_source_url text;
  v_source_title text;
  v_source_snippet text;
  v_lead_id uuid;
  v_value text;
  v_normalized text;
  v_type text;
  v_count integer := 0;
  v_item jsonb;
  v_existing_lead_point uuid;
begin
  if auth.role() is distinct from 'service_role' or p_actor_id is null
     or p_workspace_id is null or p_identity_id is null then
    raise exception 'Sincronizzazione recapiti consentita solo al servizio NEXTWAY autenticato.' using errcode = '42501';
  end if;
  perform set_config('request.jwt.claim.sub', p_actor_id::text, true);
  perform set_config('request.jwt.claims',
    jsonb_set(coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb),
      '{sub}', to_jsonb(p_actor_id::text), true)::text, true);
  if auth.uid() is distinct from p_actor_id
     or not public.nextway_has_workspace_access(
       p_workspace_id,
       array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
     ) then
    raise exception 'Attore o workspace non autorizzato per sincronizzare i recapiti.' using errcode = '42501';
  end if;

  select * into v_identity
  from public.nextway_prospect_identity_archive
  where id = p_identity_id and workspace_id = p_workspace_id and owner_user_id = p_actor_id
  for update;
  if not found then
    raise exception 'Identità prospect non trovata nel workspace.' using errcode = 'P0002';
  end if;

  select
    nullif(e.value ->> 'url',''),
    nullif(left(e.value ->> 'title',180),''),
    nullif(left(e.value ->> 'snippet',700),'')
  into v_source_url, v_source_title, v_source_snippet
  from jsonb_array_elements(coalesce(v_identity.source_evidence,'[]'::jsonb)) e(value)
  order by coalesce(e.value ->> 'collected_at','') desc
  limit 1;

  if v_source_url is null then v_source_url := v_identity.canonical_url; end if;
  if v_identity.archive_status = 'acquired' then
    select l.id into v_lead_id from public.nextway_leads l
    where l.workspace_id = p_workspace_id and l.owner_profile_id = p_actor_id
      and lower(btrim(l.source_url)) = lower(btrim(v_identity.canonical_url))
    order by l.created_at desc limit 1;
  end if;

  for v_item in
    select jsonb_build_object('type','email','value',value)
    from jsonb_array_elements_text(coalesce(v_identity.public_contacts -> 'emails','[]'::jsonb)) e(value)
    union all
    select jsonb_build_object('type','phone','value',value)
    from jsonb_array_elements_text(coalesce(v_identity.public_contacts -> 'phones','[]'::jsonb)) e(value)
    union all
    select jsonb_build_object('type','whatsapp','value',value)
    from jsonb_array_elements_text(coalesce(v_identity.public_contacts -> 'whatsapp','[]'::jsonb)) e(value)
    union all
    select jsonb_build_object(
      'type', case
        when lower(value) ~ '^https?://(www\.)?linkedin\.com/' then 'linkedin'
        when lower(value) ~ '^https?://(www\.)?facebook\.com/' then 'facebook'
        when lower(value) ~ '^https?://(www\.)?instagram\.com/' then 'instagram'
        else 'social_profile' end,
      'value',value
    )
    from jsonb_array_elements_text(coalesce(v_identity.public_contacts -> 'socials','[]'::jsonb)) e(value)
  loop
    v_type := v_item ->> 'type';
    v_value := left(btrim(v_item ->> 'value'),500);
    if v_type = 'email' then
      if v_value !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then continue; end if;
      v_normalized := lower(v_value);
    elsif v_type = 'phone' then
      v_normalized := regexp_replace(v_value, '[^0-9+]', '', 'g');
      if length(regexp_replace(v_normalized, '[^0-9]', '', 'g')) not between 9 and 15 then continue; end if;
    else
      if v_value !~* '^https?://' then continue; end if;
      v_normalized := lower(regexp_replace(v_value, '[?#].*$', ''));
    end if;

    v_existing_lead_point := null;
    if v_lead_id is not null then
      select id into v_existing_lead_point
      from public.nextway_contact_points
      where owner_profile_id = p_actor_id and lead_id = v_lead_id
        and contact_type = v_type and normalized_value = v_normalized
      limit 1 for update;
    end if;
    if v_existing_lead_point is not null then
      update public.nextway_contact_points
      set source_url = coalesce(source_url, v_source_url),
          source_title = coalesce(source_title, v_source_title),
          source_snippet = coalesce(source_snippet, v_source_snippet),
          last_seen_at = clock_timestamp(), updated_at = clock_timestamp()
      where id = v_existing_lead_point;
    else
      insert into public.nextway_contact_points (
        owner_profile_id, workspace_id, prospect_identity_id, lead_id,
        contact_type, display_value, normalized_value, source_type,
        source_url, source_title, source_snippet, verification_status,
        first_seen_at, last_seen_at, updated_at
      ) values (
        p_actor_id, p_workspace_id, p_identity_id, v_lead_id,
        v_type, v_value, v_normalized, 'public_source',
        v_source_url, v_source_title, v_source_snippet, 'unverified',
        clock_timestamp(), clock_timestamp(), clock_timestamp()
      )
      on conflict (owner_profile_id, prospect_identity_id, contact_type, normalized_value)
        where prospect_identity_id is not null
      do update set
        display_value = excluded.display_value,
        source_url = coalesce(excluded.source_url, nextway_contact_points.source_url),
        source_title = coalesce(excluded.source_title, nextway_contact_points.source_title),
        source_snippet = coalesce(excluded.source_snippet, nextway_contact_points.source_snippet),
        verification_status = case
          when nextway_contact_points.verification_status = 'verified' then 'verified'
          when nextway_contact_points.verification_status = 'rejected' then 'rejected'
          else 'unverified' end,
        last_seen_at = clock_timestamp(),
        updated_at = clock_timestamp();
    end if;
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

alter function public.nextway_sync_prospect_contact_points(uuid,uuid,uuid) owner to postgres;
revoke all on function public.nextway_sync_prospect_contact_points(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.nextway_sync_prospect_contact_points(uuid,uuid,uuid) to service_role;

create or replace function public.nextway_link_acquired_contact_points()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_lead_id uuid;
  v_point record;
  v_existing_id uuid;
begin
  if new.archive_status <> 'acquired' or new.canonical_url is null then return new; end if;
  select l.id into v_lead_id
  from public.nextway_leads l
  where l.workspace_id = new.workspace_id
    and l.owner_profile_id = new.owner_user_id
    and lower(btrim(l.source_url)) = lower(btrim(new.canonical_url))
  order by l.created_at desc limit 1;
  if v_lead_id is not null then
    for v_point in
      select id, contact_type, normalized_value, source_url, source_title, source_snippet,
             verification_status, verified_at, verified_by, last_seen_at
      from public.nextway_contact_points
      where prospect_identity_id = new.id and owner_profile_id = new.owner_user_id and lead_id is null
      for update
    loop
      select id into v_existing_id
      from public.nextway_contact_points
      where owner_profile_id = new.owner_user_id and lead_id = v_lead_id
        and contact_type = v_point.contact_type and normalized_value = v_point.normalized_value
        and id <> v_point.id and (prospect_identity_id is null or prospect_identity_id = new.id)
      limit 1 for update;
      if v_existing_id is not null then
        delete from public.nextway_contact_points where id = v_point.id;
        update public.nextway_contact_points existing
        set prospect_identity_id = new.id,
            source_url = coalesce(existing.source_url, v_point.source_url),
            source_title = coalesce(existing.source_title, v_point.source_title),
            source_snippet = coalesce(existing.source_snippet, v_point.source_snippet),
            verification_status = case
              when existing.verification_status in ('verified','rejected') then existing.verification_status
              else v_point.verification_status end,
            verified_at = coalesce(existing.verified_at, v_point.verified_at),
            verified_by = coalesce(existing.verified_by, v_point.verified_by),
            last_seen_at = greatest(existing.last_seen_at, v_point.last_seen_at),
            updated_at = clock_timestamp()
        where existing.id = v_existing_id;
      else
        if exists (
          select 1 from public.nextway_contact_points conflict
          where conflict.owner_profile_id = new.owner_user_id and conflict.lead_id = v_lead_id
            and conflict.contact_type = v_point.contact_type
            and conflict.normalized_value = v_point.normalized_value
            and conflict.id <> v_point.id
        ) then
          continue;
        end if;
        update public.nextway_contact_points
        set lead_id = v_lead_id, updated_at = clock_timestamp()
        where id = v_point.id;
      end if;
    end loop;
  end if;
  return new;
end;
$$;

alter function public.nextway_link_acquired_contact_points() owner to postgres;
revoke all on function public.nextway_link_acquired_contact_points() from public, anon, authenticated;
drop trigger if exists nextway_link_acquired_contact_points on public.nextway_prospect_identity_archive;
create trigger nextway_link_acquired_contact_points
  after insert or update on public.nextway_prospect_identity_archive
  for each row execute function public.nextway_link_acquired_contact_points();

comment on table public.nextway_contact_points is
  'NEXTWAY single provenance-aware registry for professional contact points from public prospect research and CRM Leads. Automatically discovered values remain unverified until manually reviewed.';

commit;
