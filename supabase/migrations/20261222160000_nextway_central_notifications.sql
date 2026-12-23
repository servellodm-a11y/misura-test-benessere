create table if not exists public.nextway_notifications (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  area text not null check (area in ('evidence','setter','admin','lead','personal_branding')),
  event_type text not null check (char_length(event_type) between 1 and 80),
  title text not null check (char_length(title) between 1 and 180),
  body text not null default '' check (char_length(body) <= 500),
  target_url text not null check (target_url ~ '^/'),
  source_table text not null check (source_table in ('nextway_lead_public_evidence','nextway_setter_messages','nextway_lead_conversion_requests')),
  source_id uuid not null,
  event_key text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint nextway_notifications_owner_event_unique unique (owner_profile_id,event_key)
);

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
    p_target_url,p_source_table,p_source_id,p_source_table||':'||p_source_id::text||':'||p_event_type
  ) on conflict (owner_profile_id,event_key) do nothing;
end;
$$;
revoke all on function public.nextway_emit_notification(uuid,text,text,text,text,text,text,uuid) from public, anon, authenticated;

create or replace function public.nextway_notify_new_public_evidence()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.review_status = 'pending' then
    perform public.nextway_emit_notification(
      new.created_by,'evidence','public_evidence_pending','Nuova evidenza da verificare',
      'È stata acquisita una nuova evidenza pubblica. Verifica la fonte e la pertinenza.',
      '/nextway-evidenze.html','nextway_lead_public_evidence',new.id
    );
  end if;
  return new;
end; $$;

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

drop trigger if exists nextway_public_evidence_notification on public.nextway_lead_public_evidence;
create trigger nextway_public_evidence_notification
  after insert on public.nextway_lead_public_evidence
  for each row execute function public.nextway_notify_new_public_evidence();
drop trigger if exists nextway_setter_incoming_notification on public.nextway_setter_messages;
create trigger nextway_setter_incoming_notification
  after insert on public.nextway_setter_messages
  for each row execute function public.nextway_notify_incoming_setter_message();
drop trigger if exists nextway_conversion_request_notification on public.nextway_lead_conversion_requests;
create trigger nextway_conversion_request_notification
  after insert on public.nextway_lead_conversion_requests
  for each row execute function public.nextway_notify_conversion_request();

comment on table public.nextway_notifications is
  'Notifiche personali NEXTWAY, visibili esclusivamente al profilo proprietario. Generate da eventi applicativi reali.';

-- Trigger entrypoints are internal: do not expose SECURITY DEFINER trigger
-- functions through the public Data API as callable RPCs.
revoke all on function public.nextway_notify_new_public_evidence() from public, anon, authenticated;
revoke all on function public.nextway_notify_incoming_setter_message() from public, anon, authenticated;
revoke all on function public.nextway_notify_conversion_request() from public, anon, authenticated;
