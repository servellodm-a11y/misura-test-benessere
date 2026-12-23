-- NEXTWAY AI — schema alignment package for the OFFICIAL Supabase project.
-- PREPARED ONLY. DO NOT EXECUTE until a separate explicit production approval.
-- This is intentionally stored under docs/sql, NOT supabase/migrations:
-- the TEST branch has environment-specific migration history that must not be replayed wholesale.
-- No user/profile data is copied by this script. No notifications are backfilled.
-- All changes are transactional and use idempotent DDL where practical.

begin;

-- 1) Public evidence can enter the review inbox before manual Lead assignment.
alter table public.nextway_lead_public_evidence
  alter column lead_id drop not null;

create index if not exists nextway_lead_public_evidence_unassigned_idx
  on public.nextway_lead_public_evidence (workspace_id, captured_at desc)
  where lead_id is null;

comment on column public.nextway_lead_public_evidence.lead_id is
  'Nullable while public evidence is awaiting human review and manual association to a Lead in the same workspace.';

-- 2) Meta OAuth state and encrypted assets. Server-side access only.
create table if not exists public.nextway_meta_oauth_states (
  state_hash text primary key,
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists nextway_meta_oauth_states_expiry_idx
  on public.nextway_meta_oauth_states (expires_at)
  where consumed_at is null;

create table if not exists public.nextway_meta_connections (
  owner_profile_id uuid primary key references public.profiles(id) on delete cascade,
  meta_user_id text not null,
  display_name text,
  access_token_ciphertext text not null,
  access_token_iv text not null,
  token_expires_at timestamptz,
  granted_scopes text[] not null default '{}'::text[],
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.nextway_meta_assets (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  asset_type text not null check (asset_type in ('facebook_page','instagram_professional')),
  external_id text not null,
  name text not null,
  username text,
  parent_page_id text,
  page_tasks text[] not null default '{}'::text[],
  access_token_ciphertext text not null,
  access_token_iv text not null,
  discovered_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_profile_id, asset_type, external_id)
);
create index if not exists nextway_meta_assets_owner_idx
  on public.nextway_meta_assets (owner_profile_id, asset_type, name);

alter table public.nextway_meta_oauth_states enable row level security;
alter table public.nextway_meta_connections enable row level security;
alter table public.nextway_meta_assets enable row level security;
revoke all on public.nextway_meta_oauth_states from public, anon, authenticated;
revoke all on public.nextway_meta_connections from public, anon, authenticated;
revoke all on public.nextway_meta_assets from public, anon, authenticated;
grant all on public.nextway_meta_oauth_states to service_role;
grant all on public.nextway_meta_connections to service_role;
grant all on public.nextway_meta_assets to service_role;

comment on table public.nextway_meta_oauth_states is
  'One-time hashed Meta OAuth state; server-only access.';
comment on table public.nextway_meta_connections is
  'Meta user token encrypted with AES-GCM; server-only access. Tokens are never exposed to the browser.';
comment on table public.nextway_meta_assets is
  'Encrypted Page access tokens for Pages managed by the owner and linked Instagram Professional assets; server-only access.';

-- 3) Professional profile and Personal Branding fields.
alter table public.nextway_personal_branding_settings
  add column if not exists full_name text not null default '',
  add column if not exists professional_role text not null default '',
  add column if not exists professional_bio text not null default '',
  add column if not exists professional_city text not null default '',
  add column if not exists professional_website text not null default '',
  add column if not exists professional_email text not null default '',
  add column if not exists professional_phone text not null default '',
  add column if not exists professional_whatsapp text not null default '';

alter table public.nextway_personal_profile
  add column if not exists professional_city text not null default '',
  add column if not exists professional_phone text not null default '',
  add column if not exists professional_whatsapp text not null default '';

comment on column public.nextway_personal_branding_settings.full_name is
  'Nome e cognome per il profilo professionale personale.';
comment on column public.nextway_personal_branding_settings.professional_role is
  'Ruolo o qualifica professionale.';
comment on column public.nextway_personal_branding_settings.professional_bio is
  'Presentazione professionale personale, distinta dalle bio dei social.';
comment on column public.nextway_personal_branding_settings.professional_city is
  'Città e provincia professionale, senza indirizzo privato.';
comment on column public.nextway_personal_branding_settings.professional_website is
  'Sito web professionale.';
comment on column public.nextway_personal_branding_settings.professional_email is
  'Email professionale di contatto.';
comment on column public.nextway_personal_branding_settings.professional_phone is
  'Telefono professionale di contatto.';
comment on column public.nextway_personal_branding_settings.professional_whatsapp is
  'Numero WhatsApp professionale di contatto.';
comment on column public.nextway_personal_profile.professional_city is
  'Città e provincia professionale; non contiene indirizzi privati.';
comment on column public.nextway_personal_profile.professional_phone is
  'Recapito telefonico professionale privato del profilo NEXTWAY.';
comment on column public.nextway_personal_profile.professional_whatsapp is
  'Recapito WhatsApp professionale privato; nessun invio automatico abilitato.';

-- 4) Central notification stream. No historical notification backfill.
create table if not exists public.nextway_notifications (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  area text not null check (area in ('evidence','setter','admin','lead','personal_branding')),
  event_type text not null check (char_length(event_type) between 1 and 80),
  title text not null check (char_length(title) between 1 and 180),
  body text not null default '' check (char_length(body) <= 500),
  target_url text not null check (target_url ~ '^/'),
  source_table text not null constraint nextway_notifications_source_table_check
    check (source_table in (
      'nextway_lead_public_evidence',
      'nextway_setter_messages',
      'nextway_lead_conversion_requests',
      'nextway_lead_activities',
      'nextway_personal_branding_posts'
    )),
  source_id uuid not null,
  event_key text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint nextway_notifications_owner_event_unique unique (owner_profile_id,event_key)
);

-- Normalize the source-table constraint even if an earlier partial version exists.
alter table public.nextway_notifications
  drop constraint if exists nextway_notifications_source_table_check;
alter table public.nextway_notifications
  add constraint nextway_notifications_source_table_check
  check (source_table in (
    'nextway_lead_public_evidence',
    'nextway_setter_messages',
    'nextway_lead_conversion_requests',
    'nextway_lead_activities',
    'nextway_personal_branding_posts'
  ));

create index if not exists nextway_notifications_owner_unread_idx
  on public.nextway_notifications(owner_profile_id,created_at desc)
  where read_at is null;
create index if not exists nextway_notifications_owner_created_idx
  on public.nextway_notifications(owner_profile_id,created_at desc);

alter table public.nextway_notifications enable row level security;
drop policy if exists nextway_notifications_select_own on public.nextway_notifications;
create policy nextway_notifications_select_own on public.nextway_notifications
  for select to authenticated using (owner_profile_id = (select auth.uid()));
drop policy if exists nextway_notifications_update_own on public.nextway_notifications;
create policy nextway_notifications_update_own on public.nextway_notifications
  for update to authenticated using (owner_profile_id = (select auth.uid()))
  with check (owner_profile_id = (select auth.uid()));
revoke all on public.nextway_notifications from anon, authenticated;
grant select on public.nextway_notifications to authenticated;
grant update (read_at) on public.nextway_notifications to authenticated;

create or replace function public.nextway_emit_notification(
  p_owner_profile_id uuid,
  p_area text,
  p_event_type text,
  p_title text,
  p_body text,
  p_target_url text,
  p_source_table text,
  p_source_id uuid
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_owner_profile_id is null or p_source_id is null then return; end if;
  insert into public.nextway_notifications(
    owner_profile_id,area,event_type,title,body,target_url,source_table,source_id,event_key
  ) values (
    p_owner_profile_id,p_area,p_event_type,left(p_title,180),left(coalesce(p_body,''),500),
    p_target_url,p_source_table,p_source_id,
    p_source_table||':'||p_source_id::text||':'||p_event_type
  )
  on conflict (owner_profile_id,event_key) do update
    set area = excluded.area,
        title = excluded.title,
        body = excluded.body,
        target_url = excluded.target_url,
        source_table = excluded.source_table,
        source_id = excluded.source_id,
        created_at = now(),
        read_at = null;
end;
$$;
revoke all on function public.nextway_emit_notification(uuid,text,text,text,text,text,text,uuid)
  from public, anon, authenticated;

-- Existing real events: incoming Setter messages and pending conversion requests.
create or replace function public.nextway_notify_incoming_setter_message()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.direction = 'incoming' then
    perform public.nextway_emit_notification(
      new.owner_profile_id,'setter','setter_incoming_message','Nuovo messaggio da consultare',
      'È arrivato un nuovo messaggio in una conversazione AI Setter.',
      '/nextway-ai.html#nw-setter','nextway_setter_messages',new.id
    );
  end if;
  return new;
end; $$;

create or replace function public.nextway_notify_conversion_request()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'pending' then
    perform public.nextway_emit_notification(
      new.owner_profile_id,'admin','lead_conversion_pending','Richiesta di conversione da esaminare',
      'Una richiesta di conversione Lead è in attesa di verifica amministrativa.',
      '/nextway-ai.html','nextway_lead_conversion_requests',new.id
    );
  end if;
  return new;
end; $$;

-- CRM tasks with an actual due date.
create or replace function public.nextway_notify_lead_task()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.activity_type = 'task'
     and new.next_action_at is not null
     and new.next_action_status = 'open' then
    perform public.nextway_emit_notification(
      new.owner_profile_id,'lead','lead_task_due','Nuova attività da seguire',
      'Hai un’attività CRM programmata. Apri Gestione Lead per consultare i dettagli.',
      '/nextway-ai.html','nextway_lead_activities',new.id
    );
  end if;
  return new;
end; $$;

-- Editorial reminders only. This trigger does not publish content.
create or replace function public.nextway_notify_scheduled_branding_post()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  should_notify boolean := false;
begin
  if tg_op = 'INSERT' then
    should_notify := (new.status = 'scheduled' and new.scheduled_at is not null);
  elsif tg_op = 'UPDATE' then
    should_notify := (
      new.status = 'scheduled'
      and new.scheduled_at is not null
      and (old.status is distinct from new.status or old.scheduled_at is distinct from new.scheduled_at)
    );
  end if;

  if should_notify then
    perform public.nextway_emit_notification(
      new.owner_profile_id,'personal_branding','branding_post_scheduled',
      'Contenuto inserito nel calendario',
      'Un contenuto è stato programmato nel calendario editoriale. Nessuna pubblicazione automatica è stata avviata.',
      '/area-personal-branding/','nextway_personal_branding_posts',new.id
    );
  end if;
  return new;
end; $$;

-- Evidence review inbox: one trigger only, avoiding the superseded duplicate trigger.
create or replace function public.nextway_notify_pending_evidence()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.review_status = 'pending' and new.created_by is not null then
    perform public.nextway_emit_notification(
      new.created_by,'evidence','evidence_pending_review','Nuova evidenza da verificare',
      'Un contenuto pubblico è stato aggiunto alla coda di revisione. Verifica la fonte prima di associarlo a un Lead.',
      '/nextway-evidenze.html','nextway_lead_public_evidence',new.id
    );
  end if;
  return new;
end; $$;

-- Internal SECURITY DEFINER trigger functions are not callable as public RPCs.
revoke all on function public.nextway_notify_incoming_setter_message() from public, anon, authenticated;
revoke all on function public.nextway_notify_conversion_request() from public, anon, authenticated;
revoke all on function public.nextway_notify_lead_task() from public, anon, authenticated;
revoke all on function public.nextway_notify_scheduled_branding_post() from public, anon, authenticated;
revoke all on function public.nextway_notify_pending_evidence() from public, anon, authenticated;

drop trigger if exists nextway_setter_incoming_notification on public.nextway_setter_messages;
create trigger nextway_setter_incoming_notification
  after insert on public.nextway_setter_messages
  for each row execute function public.nextway_notify_incoming_setter_message();

drop trigger if exists nextway_conversion_request_notification on public.nextway_lead_conversion_requests;
create trigger nextway_conversion_request_notification
  after insert on public.nextway_lead_conversion_requests
  for each row execute function public.nextway_notify_conversion_request();

drop trigger if exists nextway_lead_task_notification on public.nextway_lead_activities;
create trigger nextway_lead_task_notification
  after insert or update of next_action_at, next_action_status
  on public.nextway_lead_activities
  for each row execute function public.nextway_notify_lead_task();

drop trigger if exists nextway_branding_post_notification on public.nextway_personal_branding_posts;
create trigger nextway_branding_post_notification
  after insert or update of status, scheduled_at
  on public.nextway_personal_branding_posts
  for each row execute function public.nextway_notify_scheduled_branding_post();

drop trigger if exists nextway_public_evidence_notification on public.nextway_lead_public_evidence;
drop trigger if exists nextway_pending_evidence_notification on public.nextway_lead_public_evidence;
drop function if exists public.nextway_notify_new_public_evidence();
create trigger nextway_pending_evidence_notification
  after insert on public.nextway_lead_public_evidence
  for each row execute function public.nextway_notify_pending_evidence();

comment on table public.nextway_notifications is
  'Notifiche personali NEXTWAY, visibili esclusivamente al profilo proprietario. Generate da eventi applicativi reali.';

commit;
